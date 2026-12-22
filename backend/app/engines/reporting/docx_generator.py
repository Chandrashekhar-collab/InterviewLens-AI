"""Pure-Python editable Microsoft Word (.docx) OpenXML report generator."""

import io
from typing import Any, Dict, List, Tuple
from xml.sax.saxutils import escape
import zipfile


class DocxReportGenerator:
    """Generates editable .docx documents with headings, tables, and bulleted feedback."""

    CONTENT_TYPES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>"""

    RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"""

    DOCUMENT_RELS_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>"""

    STYLES_XML = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:pPr><w:spacing w:after="100" w:line="260" w:lineRule="auto"/></w:pPr>
    <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/><w:color w:val="1F2937"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="0" w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="1E3A8A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="220" w:after="100"/><w:keepNext/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="1E3A8A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr><w:spacing w:before="140" w:after="60"/><w:keepNext/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="334155"/></w:rPr>
  </w:style>
</w:styles>"""

    @staticmethod
    def _p(text: str, style: str = "Normal", bold: bool = False) -> str:
        rpr = "<w:rPr><w:b/></w:rPr>" if bold else ""
        return (
            f'<w:p><w:pPr><w:pStyle w:val="{escape(style)}"/></w:pPr>'
            f'<w:r>{rpr}<w:t xml:space="preserve">{escape(text)}</w:t></w:r></w:p>'
        )

    @classmethod
    def _table(cls, rows: List[Tuple[str, str]]) -> str:
        tr_xml: List[str] = []
        for idx, (k, v) in enumerate(rows):
            fill = "F3F4F6" if idx % 2 == 0 else "FFFFFF"
            tr_xml.append(
                f"<w:tr>"
                f'<w:tc><w:tcPr><w:tcW w:w="3200" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="{fill}"/></w:tcPr>'
                f"{cls._p(str(k), bold=True)}</w:tc>"
                f'<w:tc><w:tcPr><w:tcW w:w="6000" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="{fill}"/></w:tcPr>'
                f"{cls._p(str(v))}</w:tc>"
                f"</w:tr>"
            )
        return (
            "<w:tbl>"
            "<w:tblPr>"
            '<w:tblW w:w="9200" w:type="dxa"/>'
            "<w:tblBorders>"
            '<w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            '<w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            '<w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>'
            '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
            '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>'
            "</w:tblBorders>"
            "</w:tblPr>"
            + "".join(tr_xml)
            + "</w:tbl>"
        )

    @classmethod
    def _bullets(cls, heading: str, items: List[str]) -> List[str]:
        if not items:
            return []
        parts = [cls._p(heading, style="Heading2")]
        for item in items:
            parts.append(cls._p(f"\u2022 {item}"))
        return parts

    @classmethod
    def generate(cls, doc: Dict[str, Any]) -> bytes:
        """Build an editable .docx archive from normalized report sections."""
        body: List[str] = [
            cls._p(doc["report_title"], style="Title"),
            cls._p(f"Generated: {doc['generated_at']}"),
            cls._p("A. Candidate Information", style="Heading1"),
            cls._table(doc["candidate_info"]),
            cls._p("B. Performance Summary", style="Heading1"),
            cls._table(doc["performance_summary"]),
        ]

        if doc.get("speech_analysis"):
            body.append(cls._p("C. Speech Analysis", style="Heading1"))
            body.append(cls._table(doc["speech_analysis"]))

        if doc.get("behavioral_analysis"):
            body.append(cls._p("D. Behavioral Analysis", style="Heading1"))
            body.append(cls._table(doc["behavioral_analysis"]))

        fb = doc.get("personalized_feedback") or {}
        if any(fb.values()):
            body.append(cls._p("E. Personalized Feedback", style="Heading1"))
            body.extend(cls._bullets("Strengths", fb.get("strengths") or []))
            body.extend(cls._bullets("Weaknesses", fb.get("weaknesses") or []))
            body.extend(cls._bullets("Missing Concepts", fb.get("missing_concepts") or []))
            body.extend(cls._bullets("Study Recommendations", fb.get("study_recommendations") or []))
            body.extend(cls._bullets("Seven-Day Learning Roadmap", fb.get("learning_roadmap") or []))
            body.extend(cls._bullets("Improvement Suggestions", fb.get("improvement_suggestions") or []))

        fs = doc.get("final_summary") or {}
        body.append(cls._p("F. Final Summary", style="Heading1"))
        body.extend(cls._bullets("Overall Evaluation", fs.get("overall_evaluation") or []))
        body.extend(cls._bullets("Areas Requiring Improvement", fs.get("areas_requiring_improvement") or []))
        body.extend(cls._bullets("Recommendations for Future Sessions", fs.get("future_recommendations") or []))

        document_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            "<w:body>"
            + "".join(body)
            + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>'
            "</w:body></w:document>"
        )

        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("[Content_Types].xml", cls.CONTENT_TYPES_XML)
            zf.writestr("_rels/.rels", cls.RELS_XML)
            zf.writestr("word/_rels/document.xml.rels", cls.DOCUMENT_RELS_XML)
            zf.writestr("word/styles.xml", cls.STYLES_XML)
            zf.writestr("word/document.xml", document_xml)
        return buf.getvalue()
