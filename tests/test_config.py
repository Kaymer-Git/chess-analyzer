from pathlib import Path

import pytest

from chess_analyzer.config import AppConfig, load_config, parse_config
from chess_analyzer.errors import ConfigError


def test_shipped_config_matches_defaults():
    assert load_config(Path(__file__).parents[1] / "config.toml") == AppConfig()


def test_partial_config_keeps_other_defaults():
    config = parse_config({"engine": {"depth": 8}})
    assert config.engine.depth == 8
    assert config.classification == AppConfig().classification


@pytest.mark.parametrize(
    "data",
    [
        {"engin": {}},
        {"engine": {"dept": 8}},
        {"engine": {"depth": 0}},
        {"engine": {"workers": 0}},
        {"engine": {"depth": "deep"}},
        {"engine": 5},
        {"classification": {"mistake": 300}},
        {"classification": {"method": "vibes"}},
        {"win_probability": {"blunder": 7}},
        {"win_probability": {"mistake": "10"}},
        {"evaluation": {"win_curve": 0}},
        {"mate_penalties": {"enabled": "yes"}},
        {"insights": {"endgame_pieces": 10}},
        {"online": {"default_games": 500}},
        {"practice": {"include_inaccuracies": 1}},
        {"mate_penalties": {"mistake_from": 1000}},
    ],
)
def test_rejects_bad_settings(data):
    with pytest.raises(ConfigError):
        parse_config(data)
