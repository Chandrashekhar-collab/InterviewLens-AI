"""Lightweight, zero-dependency in-memory sliding-window rate limiter."""

from collections import defaultdict, deque
import threading
import time
from typing import Deque, Dict
from fastapi import Request

from app.config import settings
from app.core.exceptions import AppException


class RateLimitExceededException(AppException):
    """HTTP 429 Too Many Requests exception."""

    def __init__(self, message: str = "Too many requests. Please try again later."):
        super().__init__(status_code=429, message=message, code="RATE_LIMIT_EXCEEDED")


class InMemoryRateLimiter:
    """Thread-safe sliding-window rate limiter keyed by client IP and route bucket."""

    def __init__(self) -> None:
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        """Record a request timestamp and raise RateLimitExceededException if limit exceeded."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            # Periodically prune expired keys to keep memory bounded
            if len(self._hits) > 1000:
                stale_keys = [k for k, q in self._hits.items() if not q or q[-1] <= cutoff]
                for stale_key in stale_keys:
                    del self._hits[stale_key]

            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                raise RateLimitExceededException()
            bucket.append(now)

    def reset(self) -> None:
        """Clear all tracked request timestamps (useful in tests)."""
        with self._lock:
            self._hits.clear()


auth_rate_limiter = InMemoryRateLimiter()


def enforce_auth_rate_limit(request: Request) -> None:
    """FastAPI dependency enforcing configurable rate limiting on authentication endpoints."""
    if not settings.RATE_LIMIT_ENABLED:
        return
    client_host = request.client.host if request.client else "unknown"
    key = f"auth:{client_host}:{request.url.path}"
    auth_rate_limiter.check(
        key=key,
        max_requests=settings.AUTH_RATE_LIMIT_MAX_REQUESTS,
        window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
    )
