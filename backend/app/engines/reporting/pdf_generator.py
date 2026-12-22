"""Pure-Python multi-page PDF report generator with tables, vector bar charts, and page numbers."""

import textwrap
from typing import Any, Dict, List, Tuple
import zlib


def _pdf_escape(text: str) -> str:
    """Escape ASCII-safe text for PDF string literals."""
    ascii_text = text.encode("latin-1", "replace").decode("latin-1")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


class PdfReportGenerator:
    """Generates clean, selectable, multi-page PDF 1.4 reports using built-in Type1 fonts."""

    PAGE_WIDTH = 595.0   # A4 pt
    PAGE_HEIGHT = 842.0  # A4 pt
    MARGIN_X = 48.0
    TOP_Y = 792.0
    BOTTOM_Y = 56.0
    CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN_X

    @classmethod
    def generate(cls, doc: Dict[str, Any]) -> bytes:
        """Render a normalized report dict into PDF bytes."""
        pages_cmds: List[List[str]] = [[]]
        y = cls.TOP_Y

        def new_page() -> float:
            pages_cmds.append([])
            return cls.TOP_Y

        def ensure_space(needed: float, curr_y: float) -> float:
            if curr_y - needed < cls.BOTTOM_Y:
                return new_page()
            return curr_y

        def add_text(
            curr_y: float,
            text: str,
            font: str = "F1",
            size: float = 10.0,
            x: float = cls.MARGIN_X,
            color: Tuple[float, float, float] = (0.12, 0.14, 0.18),
        ) -> None:
            r, g, b = color
            pages_cmds[-1].append(
                f"BT /{font} {size:.1f} Tf {r:.3f} {g:.3f} {b:.3f} rg "
                f"{x:.1f} {curr_y:.1f} Td ({_pdf_escape(text)}) Tj ET"
            )

        def add_rect(
            x: float,
            rect_y: float,
            w: float,
            h: float,
            fill: Tuple[float, float, float],
        ) -> None:
            r, g, b = fill
            pages_cmds[-1].append(f"{r:.3f} {g:.3f} {b:.3f} rg {x:.1f} {rect_y:.1f} {w:.1f} {h:.1f} re f")

        def add_section_heading(curr_y: float, title: str) -> float:
            curr_y = ensure_space(34.0, curr_y)
            curr_y -= 10.0
            add_rect(cls.MARGIN_X, curr_y - 4.0, cls.CONTENT_WIDTH, 18.0, (0.93, 0.95, 0.99))
            add_text(curr_y + 1.0, title, font="F2", size=11.0, x=cls.MARGIN_X + 6.0, color=(0.10, 0.24, 0.55))
            return curr_y - 20.0

        def add_table(curr_y: float, rows: List[Tuple[str, str]]) -> float:
            col1_w = 185.0
            col2_w = cls.CONTENT_WIDTH - col1_w
            for idx, (k, v) in enumerate(rows):
                wrapped_v = textwrap.wrap(str(v), width=58) or [""]
                row_h = max(18.0, 6.0 + len(wrapped_v) * 13.0)
                curr_y = ensure_space(row_h + 4.0, curr_y)
                bg = (0.98, 0.98, 0.99) if idx % 2 == 0 else (1.0, 1.0, 1.0)
                add_rect(cls.MARGIN_X, curr_y - row_h + 12.0, cls.CONTENT_WIDTH, row_h, bg)
                add_text(curr_y, str(k)[:34], font="F2", size=9.5, x=cls.MARGIN_X + 6.0)
                line_y = curr_y
                for ln in wrapped_v:
                    add_text(line_y, ln, font="F1", size=9.5, x=cls.MARGIN_X + col1_w + 6.0)
                    line_y -= 13.0
                curr_y -= row_h
            return curr_y - 4.0

        def add_bullets(curr_y: float, subtitle: str, items: List[str]) -> float:
            if not items:
                return curr_y
            curr_y = ensure_space(28.0, curr_y)
            add_text(curr_y, subtitle, font="F2", size=10.0, color=(0.15, 0.20, 0.30))
            curr_y -= 15.0
            for item in items:
                lines = textwrap.wrap(f"- {item}", width=88) or ["-"]
                curr_y = ensure_space(len(lines) * 13.0 + 4.0, curr_y)
                for ln in lines:
                    add_text(curr_y, ln, font="F1", size=9.5, x=cls.MARGIN_X + 8.0)
                    curr_y -= 13.0
            return curr_y - 4.0

        def add_bar_chart(curr_y: float, title: str, bars: List[Tuple[str, float]]) -> float:
            if not bars:
                return curr_y
            chart_h = 115.0
            curr_y = ensure_space(chart_h + 36.0, curr_y)
            add_text(curr_y, title, font="F2", size=10.0, color=(0.15, 0.20, 0.30))
            curr_y -= 12.0
            base_y = curr_y - 82.0
            add_rect(cls.MARGIN_X, base_y, cls.CONTENT_WIDTH, 1.0, (0.75, 0.78, 0.85))
            count = len(bars)
            slot_w = cls.CONTENT_WIDTH / max(count, 1)
            bar_w = min(44.0, slot_w * 0.55)
            for i, (label, val) in enumerate(bars):
                clamped = max(0.0, min(100.0, val))
                h = (clamped / 100.0) * 70.0
                bx = cls.MARGIN_X + i * slot_w + (slot_w - bar_w) / 2.0
                add_rect(bx, base_y + 1.0, bar_w, h, (0.20, 0.42, 0.82))
                add_text(base_y + h + 4.0, f"{val:.0f}", font="F2", size=8.5, x=bx + 4.0)
                add_text(base_y - 11.0, label[:10], font="F1", size=8.5, x=bx + 2.0)
            return base_y - 20.0

        # Title Banner
        add_rect(cls.MARGIN_X, y - 34.0, cls.CONTENT_WIDTH, 44.0, (0.11, 0.24, 0.52))
        add_text(y - 10.0, doc["report_title"], font="F2", size=14.0, x=cls.MARGIN_X + 12.0, color=(1.0, 1.0, 1.0))
        add_text(
            y - 26.0,
            f"Generated: {doc['generated_at']}",
            font="F1",
            size=9.0,
            x=cls.MARGIN_X + 12.0,
            color=(0.86, 0.91, 0.99),
        )
        y -= 52.0

        # Sections
        y = add_section_heading(y, "A. Candidate Information")
        y = add_table(y, doc["candidate_info"])

        y = add_section_heading(y, "B. Performance Summary")
        y = add_table(y, doc["performance_summary"])

        if doc.get("chart_bars"):
            y = add_bar_chart(y, doc.get("chart_title") or "Performance Chart", doc["chart_bars"])

        if doc.get("speech_analysis"):
            y = add_section_heading(y, "C. Speech Analysis")
            y = add_table(y, doc["speech_analysis"])

        if doc.get("behavioral_analysis"):
            y = add_section_heading(y, "D. Behavioral Analysis")
            y = add_table(y, doc["behavioral_analysis"])

        fb = doc.get("personalized_feedback") or {}
        if any(fb.values()):
            y = add_section_heading(y, "E. Personalized Feedback")
            y = add_bullets(y, "Strengths", fb.get("strengths") or [])
            y = add_bullets(y, "Weaknesses", fb.get("weaknesses") or [])
            y = add_bullets(y, "Missing Concepts", fb.get("missing_concepts") or [])
            y = add_bullets(y, "Study Recommendations", fb.get("study_recommendations") or [])
            y = add_bullets(y, "Seven-Day Learning Roadmap", fb.get("learning_roadmap") or [])
            y = add_bullets(y, "Improvement Suggestions", fb.get("improvement_suggestions") or [])

        fs = doc.get("final_summary") or {}
        y = add_section_heading(y, "F. Final Summary")
        y = add_bullets(y, "Overall Evaluation", fs.get("overall_evaluation") or [])
        y = add_bullets(y, "Areas Requiring Improvement", fs.get("areas_requiring_improvement") or [])
        y = add_bullets(y, "Recommendations for Future Sessions", fs.get("future_recommendations") or [])

        # Add page numbers footer to every page
        total_pages = len(pages_cmds)
        for p_idx, cmds in enumerate(pages_cmds, start=1):
            footer = f"InterviewLens AI Report  |  Generated {doc['generated_at']}  |  Page {p_idx} of {total_pages}"
            cmds.append(
                f"BT /F1 8.5 Tf 0.45 0.48 0.54 rg {cls.MARGIN_X:.1f} 28.0 Td ({_pdf_escape(footer)}) Tj ET"
            )

        return cls._compile_pdf_bytes(pages_cmds)

    @classmethod
    def _compile_pdf_bytes(cls, pages_cmds: List[List[str]]) -> bytes:
        """Assemble valid PDF 1.4 objects and xref table."""
        objects: List[bytes] = []

        # 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
        num_pages = len(pages_cmds)
        page_obj_ids = [5 + i * 2 for i in range(num_pages)]
        kids_str = " ".join(f"{pid} 0 R" for pid in page_obj_ids)

        objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
        objects.append(f"<< /Type /Pages /Kids [{kids_str}] /Count {num_pages} >>".encode("ascii"))
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

        for i, cmds in enumerate(pages_cmds):
            page_id = 5 + i * 2
            content_id = page_id + 1
            stream_data = zlib.compress("\n".join(cmds).encode("latin-1"))
            page_dict = (
                f"<< /Type /Page /Parent 2 0 R "
                f"/MediaBox [0 0 {cls.PAGE_WIDTH:.0f} {cls.PAGE_HEIGHT:.0f}] "
                f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            ).encode("ascii")
            content_obj = (
                f"<< /Length {len(stream_data)} /Filter /FlateDecode >>\nstream\n".encode("ascii")
                + stream_data
                + b"\nendstream"
            )
            objects.append(page_dict)
            objects.append(content_obj)

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: List[int] = [0]
        for obj_id, obj_bytes in enumerate(objects, start=1):
            offsets.append(len(out))
            out.extend(f"{obj_id} 0 obj\n".encode("ascii"))
            out.extend(obj_bytes)
            out.extend(b"\nendobj\n")

        xref_offset = len(out)
        out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("ascii"))

        out.extend(
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n".encode("ascii")
        )
        return bytes(out)
