"""Telemetry aggregation engines for frontend computer-vision observations."""

from app.engines.telemetry.gesture_analyzer import GestureObservationAggregator
from app.engines.telemetry.head_orientation import HeadOrientationAggregator

__all__ = ["HeadOrientationAggregator", "GestureObservationAggregator"]
