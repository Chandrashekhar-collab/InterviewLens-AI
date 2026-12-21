"""Two-tier PPTX and bounded PDF slide processing & rendering engine."""

from pathlib import Path
import shutil
import subprocess
import tempfile
from typing import Any, Dict, List, Optional
from PIL import Image
from pptx import Presentation
from pypdf import PdfReader
import pypdfium2 as pdfium

from app.config import settings
from app.core.exceptions import BadRequestException
from app.core.logging import logger


class DeckProcessor:
    """Extracts slide metadata/text and renders PNG images & thumbnails with bounded memory."""

    @classmethod
    def detect_libreoffice(cls) -> Optional[str]:
        """Safely detect LibreOffice executable without installing or invoking shell."""
        for candidate in ("soffice", "libreoffice"):
            found = shutil.which(candidate)
            if found:
                return found

        for win_path in (
            Path("C:/Program Files/LibreOffice/program/soffice.exe"),
            Path("C:/Program Files (x86)/LibreOffice/program/soffice.exe"),
        ):
            if win_path.exists():
                return str(win_path)
        return None

    @classmethod
    def _save_page_png_and_thumb(
        cls,
        pil_image: Image.Image,
        output_dir: Path,
        slide_index: int,
    ) -> Dict[str, Any]:
        """Save full-resolution slide PNG and bounded-width thumbnail PNG."""
        image_filename = f"slide_{slide_index}.png"
        thumb_filename = f"thumb_{slide_index}.png"
        image_path = output_dir / image_filename
        thumb_path = output_dir / thumb_filename

        rgb_img = pil_image.convert("RGB")
        width, height = rgb_img.size
        rgb_img.save(image_path, format="PNG", optimize=True)

        thumb_w = min(settings.DECK_THUMBNAIL_MAX_WIDTH, width)
        thumb_h = max(1, int(height * (thumb_w / max(width, 1))))
        thumb_img = rgb_img.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        try:
            thumb_img.save(thumb_path, format="PNG", optimize=True)
        finally:
            thumb_img.close()
            rgb_img.close()

        return {
            "width": width,
            "height": height,
            "image_filename": image_filename,
            "thumbnail_filename": thumb_filename,
        }

    @classmethod
    def _rasterize_pdf_pages(
        cls,
        pdf_path: Path,
        output_dir: Path,
        extracted_texts: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Render PDF pages to PNG + thumbnails sequentially, releasing handles per page."""
        scale = settings.DECK_RENDER_DPI / 72.0
        slides_data: List[Dict[str, Any]] = []

        pdf_doc = pdfium.PdfDocument(str(pdf_path))
        try:
            page_count = len(pdf_doc)
            if page_count < 1:
                raise BadRequestException("Document contains no renderable slides")
            if page_count > settings.MAX_DECK_SLIDES:
                raise BadRequestException(
                    f"Slide count ({page_count}) exceeds maximum limit of {settings.MAX_DECK_SLIDES}"
                )

            for idx in range(page_count):
                page = pdf_doc[idx]
                bitmap = None
                pil_img = None
                try:
                    bitmap = page.render(scale=scale)
                    pil_img = bitmap.to_pil()
                    asset_info = cls._save_page_png_and_thumb(pil_img, output_dir, idx)
                finally:
                    if pil_img is not None:
                        pil_img.close()
                    if bitmap is not None:
                        bitmap.close()
                    page.close()

                text = extracted_texts[idx] if (extracted_texts and idx < len(extracted_texts)) else ""
                first_line = next((ln.strip() for ln in text.splitlines() if ln.strip()), None)
                slides_data.append({
                    "slide_index": idx,
                    "title": first_line[:300] if first_line else f"Slide {idx + 1}",
                    "extracted_text": text,
                    "speaker_notes": None,
                    "width": asset_info["width"],
                    "height": asset_info["height"],
                    "image_filename": asset_info["image_filename"],
                    "thumbnail_filename": asset_info["thumbnail_filename"],
                    "structured_content": None,
                    "processing_status": "ready",
                })
        finally:
            pdf_doc.close()

        return slides_data

    @classmethod
    def process_pdf(cls, source_path: Path, output_dir: Path) -> Dict[str, Any]:
        """Extract text via pypdf and rasterize pages via pypdfium2."""
        reader = PdfReader(str(source_path), strict=False)
        if reader.is_encrypted:
            raise BadRequestException("Encrypted PDF documents are not supported")

        texts: List[str] = []
        for page in reader.pages:
            try:
                texts.append((page.extract_text() or "").strip())
            except Exception:
                texts.append("")

        slides = cls._rasterize_pdf_pages(source_path, output_dir, extracted_texts=texts)
        return {
            "rendering_mode": "rendered_images",
            "slide_count": len(slides),
            "slides": slides,
        }

    @classmethod
    def _extract_pptx_slides(cls, source_path: Path) -> List[Dict[str, Any]]:
        """Extract ordered slide text, bullets, tables, speaker notes, and image counts from PPTX."""
        try:
            prs = Presentation(str(source_path))
        except Exception as exc:
            raise BadRequestException("Malformed or unreadable PPTX presentation") from exc

        total = len(prs.slides)
        if total < 1:
            raise BadRequestException("PPTX presentation contains no slides")
        if total > settings.MAX_DECK_SLIDES:
            raise BadRequestException(
                f"PPTX slide count ({total}) exceeds maximum allowed limit of {settings.MAX_DECK_SLIDES}"
            )

        slide_w = int(prs.slide_width.pt) if prs.slide_width else None
        slide_h = int(prs.slide_height.pt) if prs.slide_height else None
        extracted: List[Dict[str, Any]] = []

        for idx, slide in enumerate(prs.slides):
            title_text: Optional[str] = None
            if slide.shapes.title and slide.shapes.title.has_text_frame:
                title_text = slide.shapes.title.text_frame.text.strip() or None

            bullets: List[str] = []
            tables: List[List[List[str]]] = []
            embedded_images = 0

            for shape in slide.shapes:
                if shape.has_text_frame:
                    for para in shape.text_frame.paragraphs:
                        line = para.text.strip()
                        if line and line != title_text:
                            bullets.append(line)
                if shape.has_table:
                    rows_data: List[List[str]] = []
                    for row in shape.table.rows:
                        rows_data.append([cell.text.strip() for cell in row.cells])
                    tables.append(rows_data)
                if shape.shape_type == 13:  # PICTURE
                    embedded_images += 1

            speaker_notes: Optional[str] = None
            try:
                if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
                    notes = slide.notes_slide.notes_text_frame.text.strip()
                    speaker_notes = notes or None
            except Exception:
                speaker_notes = None

            text_parts = ([title_text] if title_text else []) + bullets
            extracted_text = "\n".join(text_parts).strip()

            extracted.append({
                "slide_index": idx,
                "title": (title_text[:300] if title_text else f"Slide {idx + 1}"),
                "extracted_text": extracted_text,
                "speaker_notes": speaker_notes,
                "width": slide_w,
                "height": slide_h,
                "image_filename": None,
                "thumbnail_filename": None,
                "structured_content": {
                    "title": title_text,
                    "bullets": bullets,
                    "tables": tables,
                    "embedded_image_count": embedded_images,
                    "fallback_notice": "Rendered as structured cards; visual layout is not pixel-identical to PowerPoint.",
                },
                "processing_status": "ready",
            })

        return extracted

    @classmethod
    def _convert_pptx_with_libreoffice(
        cls,
        soffice_path: str,
        source_path: Path,
        temp_dir: Path,
    ) -> Optional[Path]:
        """Run LibreOffice headless conversion inside an isolated profile and temp directory."""
        profile_dir = temp_dir / "lo_profile"
        profile_dir.mkdir(parents=True, exist_ok=True)
        out_dir = temp_dir / "lo_pdf"
        out_dir.mkdir(parents=True, exist_ok=True)

        profile_uri = profile_dir.resolve().as_uri()
        cmd = [
            soffice_path,
            "--headless",
            "--norestore",
            f"-env:UserInstallation={profile_uri}",
            "--convert-to",
            "pdf",
            "--outdir",
            str(out_dir),
            str(source_path),
        ]
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=settings.LIBREOFFICE_TIMEOUT_SECONDS,
                shell=False,
                check=False,
            )
            if proc.returncode != 0:
                logger.warning(f"LibreOffice conversion failed (rc={proc.returncode}): {proc.stderr[:200]}")
                return None
            pdf_candidates = list(out_dir.glob("*.pdf"))
            return pdf_candidates[0] if pdf_candidates else None
        except (subprocess.TimeoutExpired, OSError) as exc:
            logger.warning(f"LibreOffice conversion error/timeout: {exc}")
            return None

    @classmethod
    def process_pptx(cls, source_path: Path, output_dir: Path) -> Dict[str, Any]:
        """Process PPTX with Tier 1 LibreOffice rendering and Tier 2 structured_cards fallback."""
        structured_slides = cls._extract_pptx_slides(source_path)

        soffice = cls.detect_libreoffice()
        if soffice:
            with tempfile.TemporaryDirectory(prefix="deck_lo_") as tmp:
                pdf_path = cls._convert_pptx_with_libreoffice(soffice, source_path, Path(tmp))
                if pdf_path and pdf_path.exists():
                    try:
                        texts = [s["extracted_text"] or "" for s in structured_slides]
                        rendered_slides = cls._rasterize_pdf_pages(pdf_path, output_dir, extracted_texts=texts)
                        for idx, r_slide in enumerate(rendered_slides):
                            if idx < len(structured_slides):
                                r_slide["speaker_notes"] = structured_slides[idx]["speaker_notes"]
                                r_slide["title"] = structured_slides[idx]["title"]
                        return {
                            "rendering_mode": "rendered_images",
                            "slide_count": len(rendered_slides),
                            "slides": rendered_slides,
                        }
                    except Exception as exc:
                        logger.warning(f"LibreOffice PDF rasterization failed, falling back to structured_cards: {exc}")

        return {
            "rendering_mode": "structured_cards",
            "slide_count": len(structured_slides),
            "slides": structured_slides,
        }
