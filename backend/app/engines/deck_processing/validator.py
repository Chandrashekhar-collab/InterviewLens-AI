"""Security and structural validation for uploaded PPTX and PDF presentation decks."""

from pathlib import Path
from typing import Tuple
import zipfile
from pypdf import PdfReader

from app.config import settings
from app.core.exceptions import BadRequestException


class DeckUploadValidator:
    """Validates deck extensions, magic bytes, ZIP-bomb bounds, encryption, and slide limits."""

    MAX_ZIP_ENTRIES: int = 1000
    MAX_ZIP_UNCOMPRESSED_BYTES: int = 150 * 1024 * 1024  # 150 MB
    MAX_ZIP_COMPRESSION_RATIO: float = 100.0

    @classmethod
    def validate_extension(cls, filename: str) -> Tuple[str, str]:
        """Validate allowed deck extension and return (ext, normalized_format)."""
        ext = Path(filename or "").suffix.lower()
        if ext not in settings.ALLOWED_DECK_EXTENSIONS:
            allowed = ", ".join(settings.ALLOWED_DECK_EXTENSIONS)
            raise BadRequestException(
                f"Unsupported presentation format '{ext}'. Allowed formats are: {allowed}"
            )
        return ext, ext.lstrip(".")

    @classmethod
    def validate_magic_bytes(cls, ext: str, header: bytes) -> None:
        """Validate file signature bytes regardless of filename or MIME type."""
        if len(header) < 5:
            raise BadRequestException("Presentation file is too small or corrupted")

        if ext == ".pdf":
            if not header.startswith(b"%PDF-"):
                raise BadRequestException("Invalid PDF signature; file content does not match '.pdf'")
        elif ext == ".pptx":
            if not header.startswith(b"PK\x03\x04"):
                raise BadRequestException("Invalid PPTX signature; file content does not match '.pptx'")

    @classmethod
    def validate_pptx_zip_safety(cls, file_path: Path) -> None:
        """Protect against ZIP bombs, malformed archives, and non-PPTX ZIP files."""
        try:
            with zipfile.ZipFile(file_path, "r") as zf:
                infos = zf.infolist()
                if len(infos) > cls.MAX_ZIP_ENTRIES:
                    raise BadRequestException("PPTX archive exceeds maximum allowed internal entry count")

                total_uncompressed = 0
                total_compressed = 0
                names = set()

                for info in infos:
                    names.add(info.filename)
                    # Reject path traversal entries inside ZIP
                    if info.filename.startswith("/") or ".." in Path(info.filename).parts:
                        raise BadRequestException("PPTX archive contains unsafe internal path entries")
                    total_uncompressed += info.file_size
                    total_compressed += info.compress_size
                    if total_uncompressed > cls.MAX_ZIP_UNCOMPRESSED_BYTES:
                        raise BadRequestException("PPTX archive exceeds maximum uncompressed size limit")

                if total_compressed > 0 and (total_uncompressed / total_compressed) > cls.MAX_ZIP_COMPRESSION_RATIO:
                    raise BadRequestException("PPTX archive compression ratio exceeds safe threshold")

                if "[Content_Types].xml" not in names or "ppt/presentation.xml" not in names:
                    raise BadRequestException("Invalid PPTX structure: missing required presentation XML parts")
        except zipfile.BadZipFile as exc:
            raise BadRequestException("Malformed or corrupted PPTX archive") from exc

    @classmethod
    def validate_pdf_safety(cls, file_path: Path) -> int:
        """Verify PDF readability, reject encrypted PDFs, and enforce MAX_DECK_SLIDES."""
        try:
            reader = PdfReader(str(file_path), strict=False)
            if reader.is_encrypted:
                raise BadRequestException("Encrypted or password-protected PDF files are not supported")
            page_count = len(reader.pages)
        except BadRequestException:
            raise
        except Exception as exc:
            raise BadRequestException("Malformed or unreadable PDF document") from exc

        if page_count < 1:
            raise BadRequestException("PDF document contains no pages")
        if page_count > settings.MAX_DECK_SLIDES:
            raise BadRequestException(
                f"PDF page count ({page_count}) exceeds maximum allowed limit of {settings.MAX_DECK_SLIDES} slides"
            )
        return page_count
