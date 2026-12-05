# Claude Created this Test File.


from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
import requests

from spike import odds


def make_event(home, away, home_price, away_price, commence="2026-12-05T19:30:00Z", books=1):
    """Build an Odds API style event with identical odds at `books` bookmakers."""
    book = {
        "markets": [{
            "key": "h2h",
            "outcomes": [
                {"name": home, "price": home_price},
                {"name": away, "price": away_price},
            ],
        }]
    }
    return {"home_team": home, "away_team": away, "commence_time": commence,
            "bookmakers": [book] * books}


class FakeDB:
    """Records save_odds_prob calls instead of touching SQL Server."""
    def __init__(self):
        self.saved = []

    def save_odds_prob(self, market_id, prob):
        self.saved.append((market_id, prob))


def make_market(odds_team="Drake Bulldogs", updated_at=None):
    return SimpleNamespace(market_id="basketball", odds_sport="basketball_ncaab",
                           odds_team=odds_team, odds_updated_at=updated_at)


def utc_now_naive():
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ---- win_probability ----

def test_win_probability_removes_the_vig():
    # 1/1.6 + 1/2.4 = 1.0417, so raw 0.625 normalizes to exactly 0.6
    event = make_event("Drake Bulldogs", "Other", 1.6, 2.4)
    assert odds.win_probability(event, "Drake Bulldogs") == pytest.approx(0.6)


def test_win_probability_sides_sum_to_one():
    event = make_event("A", "B", 1.9, 1.9)
    total = odds.win_probability(event, "A") + odds.win_probability(event, "B")
    assert total == pytest.approx(1.0)


def test_win_probability_works_for_away_team():
    event = make_event("Michigan St Spartans", "Drake Bulldogs", 1.1, 8.0)
    assert odds.win_probability(event, "Drake Bulldogs") < 0.15


def test_win_probability_averages_bookmakers():
    event = make_event("A", "B", 2.0, 2.0)
    event["bookmakers"].append(make_event("A", "B", 1.5, 3.0)["bookmakers"][0])
    # book 1 gives 0.5, book 2 gives 0.667 (raw 0.667 / 1.0)
    assert odds.win_probability(event, "A") == pytest.approx((0.5 + 2 / 3) / 2)


def test_win_probability_unknown_team_returns_none():
    event = make_event("A", "B", 1.9, 1.9)
    assert odds.win_probability(event, "Nobody") is None


# ---- refresh_market_odds ----

def test_refresh_skips_markets_without_odds_team(monkeypatch):
    monkeypatch.setattr(odds, "fetch_events", lambda sport: pytest.fail("should not call API"))
    db = FakeDB()
    odds.refresh_market_odds(db, make_market(odds_team=None))
    assert db.saved == []


def test_refresh_skips_when_cache_is_fresh(monkeypatch):
    monkeypatch.setattr(odds, "fetch_events", lambda sport: pytest.fail("should not call API"))
    db = FakeDB()
    fresh = utc_now_naive() - timedelta(minutes=5)
    odds.refresh_market_odds(db, make_market(updated_at=fresh))
    assert db.saved == []


def test_refresh_saves_probability_when_stale(monkeypatch):
    event = make_event("Michigan St Spartans", "Drake Bulldogs", 1.1, 8.0)
    monkeypatch.setattr(odds, "fetch_events", lambda sport: [event])
    db = FakeDB()
    stale = utc_now_naive() - timedelta(hours=5)
    odds.refresh_market_odds(db, make_market(updated_at=stale))
    assert len(db.saved) == 1
    market_id, prob = db.saved[0]
    assert market_id == "basketball"
    assert 1 <= prob <= 99


def test_refresh_picks_the_earliest_game(monkeypatch):
    later = make_event("Drake Bulldogs", "X", 1.2, 4.5, commence="2026-12-20T00:00:00Z")
    sooner = make_event("Y", "Drake Bulldogs", 1.1, 8.0, commence="2026-12-05T19:30:00Z")
    monkeypatch.setattr(odds, "fetch_events", lambda sport: [later, sooner])
    db = FakeDB()
    odds.refresh_market_odds(db, make_market())
    assert db.saved[0][1] < 20   # the underdog game, not the favorite one


def test_refresh_survives_api_failure(monkeypatch):
    def boom(sport):
        raise requests.ConnectionError("network down")
    monkeypatch.setattr(odds, "fetch_events", boom)
    db = FakeDB()
    odds.refresh_market_odds(db, make_market())   # must not raise
    assert db.saved == []


def test_refresh_does_nothing_when_team_not_listed(monkeypatch):
    monkeypatch.setattr(odds, "fetch_events", lambda sport: [make_event("A", "B", 1.9, 1.9)])
    db = FakeDB()
    odds.refresh_market_odds(db, make_market())
    assert db.saved == []


def test_refresh_clamps_extreme_probabilities(monkeypatch):
    event = make_event("Drake Bulldogs", "B", 1.001, 500.0)
    monkeypatch.setattr(odds, "fetch_events", lambda sport: [event])
    db = FakeDB()
    odds.refresh_market_odds(db, make_market())
    assert db.saved[0][1] == 99   # DB constraint allows 1 to 99 only