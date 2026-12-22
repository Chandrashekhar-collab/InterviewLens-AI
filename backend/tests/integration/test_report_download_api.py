"""Integration tests for PDF and DOCX report download endpoints."""

import io
import uuid
import zipfile
from lxml import etree
from pypdf import PdfReader
import pytest
from httpx import AsyncClient


async def _register_and_login(client: AsyncClient, email: str, full_name: str) -> str:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password12345!", "full_name": full_name},
    )
    assert reg.status_code == 201
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Password12345!"},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


@pytest.mark.asyncio
async def test_interview_and_presentation_report_downloads(client: AsyncClient) -> None:
    token_a = await _register_and_login(
        client, f"dl_owner_{uuid.uuid4().hex[:8]}@example.com", "Download Owner"
    )
    token_b = await _register_and_login(
        client, f"dl_other_{uuid.uuid4().hex[:8]}@example.com", "Other Candidate"
    )
    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Unauthenticated -> 401/403
    unauth = await client.get(f"/api/v1/reports/{uuid.uuid4()}/download?format=pdf")
    assert unauth.status_code in (401, 403)

    # Missing report -> 404
    not_found = await client.get(f"/api/v1/reports/{uuid.uuid4()}/download?format=pdf", headers=headers_a)
    assert not_found.status_code == 404

    # Create & complete an interview
    int_res = await client.post(
        "/api/v1/interviews",
        json={
            "title": "DBMS Export Interview",
            "target_role": "backend_engineer",
            "subject": "dbms",
            "interview_type": "technical",
            "difficulty_level": "beginner",
            "total_questions": 1,
        },
        headers=headers_a,
    )
    assert int_res.status_code == 201
    interview_id = int_res.json()["id"]

    # Draft interview cannot be downloaded -> 400
    draft_dl = await client.get(
        f"/api/v1/reports/{interview_id}/download?format=pdf",
        headers=headers_a,
    )
    assert draft_dl.status_code == 400

    start_res = await client.post(f"/api/v1/interviews/{interview_id}/start", headers=headers_a)
    assert start_res.status_code == 200
    iq_id = start_res.json()["interview_question_id"]

    ev_res = await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": interview_id,
            "interview_question_id": iq_id,
            "answer_text": "ACID stands for Atomicity, Consistency, Isolation, and Durability in database transactions.",
        },
        headers=headers_a,
    )
    assert ev_res.status_code == 201
    assert (await client.post(f"/api/v1/interviews/{interview_id}/complete", headers=headers_a)).status_code == 200

    # Download interview PDF
    pdf_res = await client.get(
        f"/api/v1/reports/{interview_id}/download?format=pdf",
        headers=headers_a,
    )
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert ".pdf" in pdf_res.headers["content-disposition"]
    reader = PdfReader(io.BytesIO(pdf_res.content))
    pdf_text = "\n".join((p.extract_text() or "") for p in reader.pages)
    assert "Download Owner" in pdf_text
    assert "dbms" in pdf_text.lower()

    # Download interview DOCX
    docx_res = await client.get(
        f"/api/v1/reports/{interview_id}/download?format=docx",
        headers=headers_a,
    )
    assert docx_res.status_code == 200
    assert "wordprocessingml.document" in docx_res.headers["content-type"]
    assert ".docx" in docx_res.headers["content-disposition"]
    with zipfile.ZipFile(io.BytesIO(docx_res.content), "r") as zf:
        root = etree.fromstring(zf.read("word/document.xml"))
        docx_text = "".join(root.itertext())
        assert "Download Owner" in docx_text

    # Unsupported format -> 400
    bad_fmt = await client.get(
        f"/api/v1/reports/{interview_id}/download?format=txt",
        headers=headers_a,
    )
    assert bad_fmt.status_code == 400

    # Ownership check -> 403
    forbidden = await client.get(
        f"/api/v1/reports/{interview_id}/download?format=pdf",
        headers=headers_b,
    )
    assert forbidden.status_code == 403

    # Create & complete a presentation
    pres_res = await client.post(
        "/api/v1/presentations",
        json={
            "title": "Cloud Capstone Pitch",
            "topic": "Serverless Observability",
            "target_audience": "panel",
            "target_duration_seconds": 180,
            "slide_outline": ["Overview", "Metrics"],
        },
        headers=headers_a,
    )
    assert pres_res.status_code == 201
    pres_id = pres_res.json()["id"]
    assert (await client.post(f"/api/v1/presentations/{pres_id}/start", headers=headers_a)).status_code == 200
    assert (await client.post(f"/api/v1/presentations/{pres_id}/complete", headers=headers_a)).status_code == 200

    pres_pdf = await client.get(f"/api/v1/reports/{pres_id}/download?format=pdf", headers=headers_a)
    assert pres_pdf.status_code == 200
    assert "presentation" in pres_pdf.headers["content-disposition"]
    pres_docx = await client.get(f"/api/v1/reports/{pres_id}/download?format=docx", headers=headers_a)
    assert pres_docx.status_code == 200
    assert "presentation" in pres_docx.headers["content-disposition"]
