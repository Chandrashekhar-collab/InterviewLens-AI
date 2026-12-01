"""Optional, zero-cost-safe AI provider abstraction with graceful deterministic fallback."""

from typing import Any, Dict, Optional
import httpx

from app.config import settings
from app.core.logging import logger


class AIProviderClient:
    """Configurable optional AI provider client that never blocks local deterministic fallback."""

    @classmethod
    def get_status(cls) -> Dict[str, Any]:
        """Report current AI provider configuration and availability without making network calls."""
        provider = (settings.AI_PROVIDER or "none").strip().lower()
        if provider == "none":
            return {
                "provider": "none",
                "available": False,
                "mode": "deterministic-heuristic",
                "reason": "External AI provider disabled (AI_PROVIDER=none); using local heuristic engine.",
            }
        if provider == "openai_compatible":
            configured = bool(
                settings.AI_API_BASE_URL.strip()
                and settings.AI_API_KEY.strip()
                and settings.AI_MODEL_NAME.strip()
            )
            return {
                "provider": "openai_compatible",
                "available": configured,
                "mode": "openai-compatible" if configured else "deterministic-heuristic",
                "reason": (
                    "Configured for optional OpenAI-compatible refinement."
                    if configured
                    else "AI_API_BASE_URL, AI_API_KEY, or AI_MODEL_NAME is missing; falling back to local heuristic."
                ),
            }
        return {
            "provider": provider,
            "available": False,
            "mode": "deterministic-heuristic",
            "reason": f"Unsupported AI_PROVIDER '{provider}'; falling back to local heuristic.",
        }

    @classmethod
    def try_augment_feedback(
        cls,
        question_text: str,
        answer_text: str,
        heuristic_feedback: Dict[str, Any],
    ) -> Optional[Dict[str, Any]]:
        """Optionally request semantic feedback refinement when an external provider is configured.

        Returns None on disabled provider, timeout, rate limit (429), or any network/parse error
        so callers always fall back cleanly to deterministic heuristic feedback.
        """
        status = cls.get_status()
        if not status["available"] or status["provider"] != "openai_compatible":
            return None

        url = settings.AI_API_BASE_URL.rstrip("/") + "/chat/completions"
        headers = {
            "Authorization": f"Bearer {settings.AI_API_KEY}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": settings.AI_MODEL_NAME,
            "temperature": 0.2,
            "messages": [
                {
                    "role": "system",
                    "content": "You are a concise technical interview coach. Provide one improved_answer_outline item and one follow_up_question in JSON.",
                },
                {
                    "role": "user",
                    "content": f"Question: {question_text}\nAnswer: {answer_text}\nHeuristic summary: {heuristic_feedback.get('summary', '')}",
                },
            ],
        }
        try:
            with httpx.Client(timeout=settings.AI_TIMEOUT_SECONDS) as client:
                resp = client.post(url, headers=headers, json=payload)
                if resp.status_code == 429:
                    logger.warning("External AI provider returned 429 rate limit; using heuristic fallback.")
                    return None
                resp.raise_for_status()
                data = resp.json()
                content = data["choices"][0]["message"]["content"]
                if content and isinstance(content, str):
                    return {"ai_note": content.strip()}
        except (httpx.TimeoutException, httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
            logger.warning(f"External AI provider unavailable ({exc}); using deterministic heuristic fallback.")
        return None
