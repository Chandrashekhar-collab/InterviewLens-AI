"""Unit tests for PDF and DOCX report document building and generation."""

import io
import uuid
import zipfile
from lxml import etree
from pypdf import PdfReader

from app.engines.reporting import DocxReportGenerator, PdfReportGenerator, ReportDocumentBuilder


def test_pdf_and_docx_generation_from_interview_report() -> None:
    report_dict = {
        "interview": {
            "id": str(uuid.uuid4()),
            "title": "Python Backend Mock",
            "subject": "python",
            "interview_type": "technical",
            "difficulty_level": "intermediate",
            "completed_at": None,
            "created_at": None,
        },
        "overall_interview_score": 82.5,
        "total_questions_evaluated": 2,
        "total_questions_asked": 2,
        "question_reports": [
            {"order_index": 1, "score": 80.0, "answer_evaluation": {"missing_concepts": ["GIL"]}, "speech_analysis": None},
            {"order_index": 2, "score": 85.0, "answer_evaluation": {"missing_concepts": []}, "speech_analysis": None},
        ],
        "head_orientation": None,
        "gesture_observations": None,
        "strengths": ["Strong grasp of decorators"],
        "weaknesses": ["Missed GIL details"],
        "improvement_suggestions": ["Mention thread-safety implications"],
        "recommended_practice_topics": ["GIL"],
        "personalized_feedback": {
            "performance_summary": "Completed 2/2 questions with 82.5/100.",
            "subject_performance": {"python": 82.5},
            "strengths": [{"summary": "Q1 (python): scored 80.0/100"}],
            "weaknesses": [{"reason": "Omitted GIL"}],
            "study_topics": ["GIL"],
            "learning_roadmap": [
                {"day": 1, "focus": "Review GIL", "tasks": ["Read CPython threading notes"]},
            ],
            "communication_feedback": {
                "average_relevance_score": 84.0,
                "average_structure_score": 80.0,
                "suggestions": ["Lead with concise definitions"],
            },
            "interview_readiness": {
                "level": "Advanced",
                "reasoning": "Consistent >=80 scores.",
                "disclaimer": "Not a guaranteed hiring prediction.",
            },
        },
    }

    doc = ReportDocumentBuilder.from_interview_report("Aarav Sharma", report_dict)
    pdf_bytes = PdfReportGenerator.generate(doc)
    assert pdf_bytes.startswith(b"%PDF-1.4")

    reader = PdfReader(io.BytesIO(pdf_bytes))
    assert len(reader.pages) >= 1
    extracted_pdf = "\n".join((p.extract_text() or "") for p in reader.pages)
    assert "Aarav Sharma" in extracted_pdf
    assert "82.5/100" in extracted_pdf
    assert "Page 1 of" in extracted_pdf

    docx_bytes = DocxReportGenerator.generate(doc)
    with zipfile.ZipFile(io.BytesIO(docx_bytes), "r") as zf:
        names = set(zf.namelist())
        assert "[Content_Types].xml" in names
        assert "word/document.xml" in names
        assert "word/styles.xml" in names
        xml_bytes = zf.read("word/document.xml")
        root = etree.fromstring(xml_bytes)
        text_content = "".join(root.itertext())
        assert "Aarav Sharma" in text_content
        assert "82.5/100" in text_content
        assert "Review GIL" in text_content


def test_pdf_and_docx_generation_from_presentation_report() -> None:
    pres_report = {
        "presentation": {
            "id": str(uuid.uuid4()),
            "title": "System Design Pitch",
            "topic": "Distributed Caching",
            "target_audience": "engineering_panel",
            "completed_at": None,
            "created_at": None,
        },
        "overall_presentation_score": 86.0,
        "communication_score": 90.0,
        "speech_fluency_score": 85.0,
        "body_language_score": 82.0,
        "presentation_delivery_score": 83.5,
        "slides_covered_count": 4,
        "total_slides_count": 4,
        "slide_coverage_ratio": 1.0,
        "speech_metrics": {
            "total_speaking_duration_seconds": 60.0,
            "total_words_spoken": 130,
            "speaking_speed_wpm": 130.0,
            "filler_word_count": 2,
            "filler_words_breakdown": {"um": 1, "uh": 0, "like": 1, "you know": 0, "actually": 0, "basically": 0},
            "long_pauses_count": 0,
        },
        "speech_analysis": {"pause_count": 1},
        "behavioral_metrics": {
            "head_movement_count": 1,
            "camera_facing_frequency": 0.9,
            "hand_gesture_count": 3,
            "hand_activity_count": 4,
            "gesture_tracking_status": "available",
            "body_movement_status": "unavailable",
            "posture_status": "unavailable",
        },
        "missing_metrics": ["body_movement", "posture_consistency"],
        "strengths": ["Covered 4/4 planned slides (100%)."],
        "weaknesses": [],
        "recommendations": ["Maintain steady pace."],
    }

    doc = ReportDocumentBuilder.from_presentation_report("Meera Nair", pres_report)
    pdf_bytes = PdfReportGenerator.generate(doc)
    reader = PdfReader(io.BytesIO(pdf_bytes))
    text_pdf = "\n".join((p.extract_text() or "") for p in reader.pages)
    assert "Meera Nair" in text_pdf
    assert "130.0 WPM" in text_pdf

    docx_bytes = DocxReportGenerator.generate(doc)
    with zipfile.ZipFile(io.BytesIO(docx_bytes), "r") as zf:
        root = etree.fromstring(zf.read("word/document.xml"))
        text_docx = "".join(root.itertext())
        assert "Meera Nair" in text_docx
        assert "Unavailable" in text_docx
