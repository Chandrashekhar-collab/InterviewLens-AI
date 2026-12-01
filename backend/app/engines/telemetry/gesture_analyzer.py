"""Pure-Python aggregation for frontend-submitted hand-gesture observations."""

from typing import Any, Dict, List, Optional


class GestureObservationAggregator:
    """Aggregates structured hand-gesture telemetry without subjective personality labels."""

    LIMITATION_NOTE = (
        "Gesture observations measure hand visibility, movement counts, and recognized "
        "gesture labels from frontend tracking; they do not classify confidence, nervousness, "
        "or professionalism."
    )

    @classmethod
    def aggregate(cls, samples: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Aggregate hand-gesture samples into objective session metrics."""
        total_samples = len(samples)
        if total_samples == 0:
            return {
                "total_samples": 0,
                "valid_samples": 0,
                "tracking_coverage": 0.0,
                "avg_visible_hands": None,
                "hand_visibility_ratio": 0.0,
                "recognized_gestures_breakdown": {},
                "total_gesture_events": 0,
                "movement_observations_count": 0,
                "tracking_interruptions": 0,
                "avg_confidence": None,
                "recorded_start_ms": None,
                "recorded_end_ms": None,
                "limitation_note": cls.LIMITATION_NOTE,
            }

        ordered = sorted(samples, key=lambda s: s["timestamp_ms"])
        recorded_start_ms = ordered[0]["timestamp_ms"]
        recorded_end_ms = ordered[-1]["timestamp_ms"]

        visible_counts: List[int] = []
        confidences: List[float] = []
        gesture_breakdown: Dict[str, int] = {}
        total_gesture_events = 0
        movement_observations_count = 0
        tracking_interruptions = 0
        prev_visible: Optional[bool] = None

        for sample in ordered:
            hands = int(sample.get("visible_hands_count", 0))
            is_visible = hands > 0
            if prev_visible is True and not is_visible:
                tracking_interruptions += 1
            prev_visible = is_visible

            if is_visible:
                visible_counts.append(hands)
                conf = sample.get("confidence")
                if conf is not None:
                    confidences.append(float(conf))

                gesture = (sample.get("recognized_gesture") or "").strip()
                if gesture and gesture.lower() != "none":
                    gesture_breakdown[gesture] = gesture_breakdown.get(gesture, 0) + 1
                    total_gesture_events += 1

                if sample.get("movement_detected"):
                    movement_observations_count += 1

        valid_samples = len(visible_counts)
        hand_visibility_ratio = round(valid_samples / total_samples, 4)

        return {
            "total_samples": total_samples,
            "valid_samples": valid_samples,
            "tracking_coverage": hand_visibility_ratio,
            "avg_visible_hands": round(sum(visible_counts) / valid_samples, 2) if valid_samples > 0 else None,
            "hand_visibility_ratio": hand_visibility_ratio,
            "recognized_gestures_breakdown": gesture_breakdown,
            "total_gesture_events": total_gesture_events,
            "movement_observations_count": movement_observations_count,
            "tracking_interruptions": tracking_interruptions,
            "avg_confidence": round(sum(confidences) / len(confidences), 4) if confidences else None,
            "recorded_start_ms": recorded_start_ms,
            "recorded_end_ms": recorded_end_ms,
            "limitation_note": cls.LIMITATION_NOTE,
        }
