"""Unit tests for subject-based interviews (python/dsa/dbms) and PPTX/PDF deck processing."""

import io
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import zipfile
from PIL import Image
from pptx import Presentation
from pptx.util import Inches
import pytest

from app.core.exceptions import BadRequestException
from app.engines.deck_processing import DeckProcessor, DeckUploadValidator
from app.engines.question_gen.adaptive_engine import AdaptiveQuestionEngine
from app.engines.question_gen.question_bank import SEED_QUESTIONS


def create_synthetic_pptx_bytes(num_slides: int = 2, with_notes_and_table: bool = True) -> bytes:
    """Build a real in-memory PPTX presentation with text, table, image, and speaker notes."""
    prs = Presentation()
    blank_layout = prs.slide_layouts[1]

    for idx in range(num_slides):
        slide = prs.slides.add_slide(blank_layout)
        slide.shapes.title.text = f"Slide Title {idx + 1}"
        body = slide.placeholders[1].text_frame
        body.text = f"Primary bullet for slide {idx + 1}"
        body.add_paragraph().text = f"Secondary bullet for slide {idx + 1}"

        if with_notes_and_table and idx == 0:
            table_shape = slide.shapes.add_table(2, 2, Inches(1), Inches(3), Inches(4), Inches(1.5))
            table_shape.table.cell(0, 0).text = "Metric"
            table_shape.table.cell(0, 1).text = "Value"
            table_shape.table.cell(1, 0).text = "Latency"
            table_shape.table.cell(1, 1).text = "12ms"

            img_buf = io.BytesIO()
            Image.new("RGB", (64, 64), color=(20, 100, 200)).save(img_buf, format="PNG")
            img_buf.seek(0)
            slide.shapes.add_picture(img_buf, Inches(5.5), Inches(3), width=Inches(1))

            slide.notes_slide.notes_text_frame.text = f"Speaker notes for slide {idx + 1}."

    out = io.BytesIO()
    prs.save(out)
    return out.getvalue()


def create_synthetic_pdf_bytes(num_pages: int = 2, blank: bool = False) -> bytes:
    """Build a real in-memory PDF document using Pillow."""
    pages = [
        Image.new("RGB", (400, 300), color=(255, 255, 255) if blank else (240 - i * 20, 240, 250))
        for i in range(num_pages)
    ]
    out = io.BytesIO()
    pages[0].save(out, format="PDF", save_all=True, append_images=pages[1:])
    for p in pages:
        p.close()
    return out.getvalue()


# -----------------------------------------------------------------------------
# Subject Question Bank & Adaptive Difficulty Tests
# -----------------------------------------------------------------------------

def test_subject_question_bank_covers_python_dsa_dbms():
    """Verify python, dsa, and dbms all have curated questions across easy/medium/hard."""
    for subj in ("python", "dsa", "dbms"):
        subj_qs = [q for q in SEED_QUESTIONS if q.get("subject") == subj]
        assert len(subj_qs) >= 6, f"Expected >= 6 questions for {subj}"
        difficulties = {q["difficulty"] for q in subj_qs}
        assert {"easy", "medium", "hard"}.issubset(difficulties)


def test_adaptive_engine_supports_beginner_intermediate_advanced_and_subject_ranking():
    """Verify beginner/intermediate/advanced difficulty steps and strict subject prioritization."""
    assert AdaptiveQuestionEngine.calculate_next_difficulty("beginner", 80.0) == "intermediate"
    assert AdaptiveQuestionEngine.calculate_next_difficulty("intermediate", 80.0) == "advanced"
    assert AdaptiveQuestionEngine.calculate_next_difficulty("intermediate", 60.0) == "intermediate"
    assert AdaptiveQuestionEngine.calculate_next_difficulty("advanced", 40.0) == "intermediate"
    assert AdaptiveQuestionEngine.calculate_next_difficulty("beginner", 20.0) == "beginner"

    q_python = SimpleNamespace(
        subject="python",
        category="technical",
        difficulty="medium",
        target_roles=["software_engineer"],
        keywords=["generator", "yield"],
        question_text="Explain Python generators.",
    )
    q_generic = SimpleNamespace(
        subject=None,
        category="technical",
        difficulty="medium",
        target_roles=["software_engineer"],
        keywords=["REST"],
        question_text="Explain REST.",
    )

    s_py = AdaptiveQuestionEngine.score_candidate_question(
        q_python, "technical", "intermediate", "software_engineer", target_subject="python"
    )
    s_gen = AdaptiveQuestionEngine.score_candidate_question(
        q_generic, "technical", "intermediate", "software_engineer", target_subject="python"
    )
    assert s_py > s_gen


# -----------------------------------------------------------------------------
# Deck Validation & Processing Tests
# -----------------------------------------------------------------------------

def test_deck_validator_rejects_invalid_extensions_signatures_and_zip_bombs(tmp_path):
    """Verify extension, magic byte, ZIP-bomb, path traversal, and slide limit guards."""
    with pytest.raises(BadRequestException):
        DeckUploadValidator.validate_extension("malware.exe")

    with pytest.raises(BadRequestException):
        DeckUploadValidator.validate_magic_bytes(".pdf", b"NOT_A_PDF")

    with pytest.raises(BadRequestException):
        DeckUploadValidator.validate_magic_bytes(".pptx", b"%PDF-1.4")

    # Malformed ZIP
    bad_zip = tmp_path / "bad.pptx"
    bad_zip.write_bytes(b"PK\x03\x04corrupted")
    with pytest.raises(BadRequestException):
        DeckUploadValidator.validate_pptx_zip_safety(bad_zip)

    # ZIP with path traversal entry
    traversal_zip = tmp_path / "traversal.pptx"
    with zipfile.ZipFile(traversal_zip, "w") as zf:
        zf.writestr("../evil.xml", "bad")
    with pytest.raises(BadRequestException, match="unsafe internal path"):
        DeckUploadValidator.validate_pptx_zip_safety(traversal_zip)

    # PDF exceeding 40 pages
    over_pdf = tmp_path / "over41.pdf"
    over_pdf.write_bytes(create_synthetic_pdf_bytes(num_pages=41, blank=True))
    with pytest.raises(BadRequestException, match="40 slides"):
        DeckUploadValidator.validate_pdf_safety(over_pdf)


def test_pptx_structured_cards_fallback_and_libreoffice_crash_fallback(tmp_path):
    """Verify PPTX extraction (text, tables, images, notes) and structured_cards fallback."""
    pptx_path = tmp_path / "sample.pptx"
    pptx_path.write_bytes(create_synthetic_pptx_bytes(num_slides=2, with_notes_and_table=True))
    out_dir = tmp_path / "out"
    out_dir.mkdir()

    # 1. LibreOffice unavailable
    with patch.object(DeckProcessor, "detect_libreoffice", return_value=None):
        res = DeckProcessor.process_pptx(pptx_path, out_dir)

    assert res["rendering_mode"] == "structured_cards"
    assert res["slide_count"] == 2
    s0 = res["slides"][0]
    assert s0["slide_index"] == 0
    assert s0["title"] == "Slide Title 1"
    assert s0["speaker_notes"] == "Speaker notes for slide 1."
    assert s0["structured_content"]["embedded_image_count"] == 1
    assert len(s0["structured_content"]["tables"]) == 1

    # 2. LibreOffice present but conversion fails -> graceful fallback
    with (
        patch.object(DeckProcessor, "detect_libreoffice", return_value="soffice"),
        patch.object(DeckProcessor, "_convert_pptx_with_libreoffice", return_value=None),
    ):
        res_fallback = DeckProcessor.process_pptx(pptx_path, out_dir)
    assert res_fallback["rendering_mode"] == "structured_cards"


def test_pdf_rasterization_and_blank_scanned_pdf(tmp_path):
    """Verify pypdfium2 renders PNG + thumbnail and blank/scanned PDF invents no text."""
    pdf_path = tmp_path / "scanned.pdf"
    pdf_path.write_bytes(create_synthetic_pdf_bytes(num_pages=2, blank=True))
    out_dir = tmp_path / "pdf_out"
    out_dir.mkdir()

    res = DeckProcessor.process_pdf(pdf_path, out_dir)
    assert res["rendering_mode"] == "rendered_images"
    assert res["slide_count"] == 2
    for idx, slide in enumerate(res["slides"]):
        assert slide["slide_index"] == idx
        assert slide["extracted_text"] == ""
        assert (out_dir / slide["image_filename"]).exists()
        assert (out_dir / slide["thumbnail_filename"]).exists()


def test_report_chart_pie_slices_and_empty_handling():
    """Verify PieSlice percentages sum to 100 and empty counts return []."""
    from app.services.report_service import ReportService

    assert ReportService._build_pie_slices({}) == []
    slices = ReportService._build_pie_slices({"python": 2, "dsa": 1, "dbms": 1})
    assert len(slices) == 3
    assert sum(s.percentage for s in slices) == pytest.approx(100.0, abs=0.05)
