"""Shared utility functions for the game engine."""

from __future__ import annotations


def clamp(value: float, minimum: float, maximum: float) -> float:
    """Clamp *value* between *minimum* and *maximum* (inclusive)."""
    return max(minimum, min(value, maximum))
