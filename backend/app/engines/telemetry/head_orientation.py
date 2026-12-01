"""Pure-Python aggregation for frontend-submitted head-orientation measurements."""

from typing import Any, Dict, List, Optional


class HeadOrientationAggregator:
    """Aggregates structured head-orientation samples without fabricating missing data."""

    FACING_YAW_THRESHOLD_DEG = 15.0
    FACING_PITCH_THRESHOLD_DEG = 15.0

    LIMITATION_NOTE = (
        "Head orientation is an approximate geometric measurement (yaw, pitch, roll) "
        "derived from frontend face landmarks; it does not prove eye contact, attention, "
        "confidence, or honesty."
    )

    @classmethod
    def aggregate(cls, samples: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Aggregate head-pose samples into objective session metrics."""
        total_samples = len(samples)
        if total_samples == 0:
            return {
                "total_samples": 0,
                "valid_samples": 0,
                "measurement_coverage": 0.0,
                "avg_yaw_deg": None,
                "avg_pitch_deg": None,
                "avg_roll_deg": None,
                "facing_camera_ratio": None,
                "direction_changes": 0,
                "tracking_interruptions": 0,
                "avg_confidence": None,
                "recorded_start_ms": None,
                "recorded_end_ms": None,
                "limitation_note": cls.LIMITATION_NOTE,
            }

        ordered = sorted(samples, key=lambda s: s["timestamp_ms"])
        recorded_start_ms = ordered[0]["timestamp_ms"]
        recorded_end_ms = ordered[-1]["timestamp_ms"]

        yaws: List[float] = []
        pitches: List[float] = []
        rolls: List[float] = []
        confidences: List[float] = []
        facing_flags: List[bool] = []

        tracking_interruptions = 0
        prev_detected: Optional[bool] = None

        for sample in ordered:
            detected = bool(sample.get("face_detected", False))
            if prev_detected is True and not detected:
                tracking_interruptions += 1
            prev_detected = detected

            if not detected:
                continue

            yaw = sample.get("yaw_deg")
            pitch = sample.get("pitch_deg")
            roll = sample.get("roll_deg")
            conf = sample.get("confidence")

            if yaw is None or pitch is None or roll is None:
                continue

            yaws.append(float(yaw))
            pitches.append(float(pitch))
            rolls.append(float(roll))
            if conf is not None:
                confidences.append(float(conf))

            is_facing = (
                abs(float(yaw)) <= cls.FACING_YAW_THRESHOLD_DEG
                and abs(float(pitch)) <= cls.FACING_PITCH_THRESHOLD_DEG
            )
            facing_flags.append(is_facing)

        valid_samples = len(facing_flags)
        measurement_coverage = round(valid_samples / total_samples, 4)

        if valid_samples == 0:
            return {
                "total_samples": total_samples,
                "valid_samples": 0,
                "measurement_coverage": 0.0,
                "avg_yaw_deg": None,
                "avg_pitch_deg": None,
                "avg_roll_deg": None,
                "facing_camera_ratio": None,
                "direction_changes": 0,
                "tracking_interruptions": tracking_interruptions,
                "avg_confidence": None,
                "recorded_start_ms": recorded_start_ms,
                "recorded_end_ms": recorded_end_ms,
                "limitation_note": cls.LIMITATION_NOTE,
            }

        direction_changes = sum(
            1 for i in range(1, valid_samples) if facing_flags[i] != facing_flags[i - 1]
        )
        facing_camera_ratio = round(sum(1 for f in facing_flags if f) / valid_samples, 4)

        return {
            "total_samples": total_samples,
            "valid_samples": valid_samples,
            "measurement_coverage": measurement_coverage,
            "avg_yaw_deg": round(sum(yaws) / valid_samples, 2),
            "avg_pitch_deg": round(sum(pitches) / valid_samples, 2),
            "avg_roll_deg": round(sum(rolls) / valid_samples, 2),
            "facing_camera_ratio": facing_camera_ratio,
            "direction_changes": direction_changes,
            "tracking_interruptions": tracking_interruptions,
            "avg_confidence": round(sum(confidences) / len(confidences), 4) if confidences else None,
            "recorded_start_ms": recorded_start_ms,
            "recorded_end_ms": recorded_end_ms,
            "limitation_note": cls.LIMITATION_NOTE,
        }
