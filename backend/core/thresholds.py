"""Documented, configurable thresholds for SAKSHAM deterministic analytics.

IMPORTANT: These are exhibition operational decision-support heuristics.
They are NOT clinically validated medical or psychiatric thresholds.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class AnalyticsThresholds:
    # Observation windows (days)
    recent_window_days: int = 14
    baseline_window_days: int = 60

    # Data sufficiency minimums (never infer normality below these counts)
    min_recent_duty_records: int = 3
    min_baseline_duty_records: int = 5
    min_wellness_checkins_for_trend: int = 2
    min_completeness_for_case_creation: int = 60
    min_completeness_for_high_confidence: int = 80

    # Freshness thresholds (hours)
    max_duty_staleness_hours: int = 72
    max_wellness_staleness_hours: int = 168

    # Operational load heuristics (non-clinical)
    elevated_duty_hours_7d: float = 56.0
    elevated_night_duty_count_14d: int = 5
    insufficient_avg_rest_hours: float = 6.0
    high_training_duty_ratio: float = 0.5  # >=50% High-load shifts in recent window

    # Voluntary wellness change heuristics (1–5 scale, non-diagnostic)
    fatigue_warning_avg: float = 3.5
    sleep_quality_warning_avg: float = 2.5
    recovery_satisfaction_warning_avg: float = 2.5
    trajectory_delta_threshold: float = 0.5

    # Baseline drift heuristics
    duty_hours_baseline_delta_pct: float = 20.0
    rest_hours_baseline_drop_hrs: float = 1.0


DEFAULT_THRESHOLDS = AnalyticsThresholds()
