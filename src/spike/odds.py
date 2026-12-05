"""
Claude made a large portion of this code. We read over and looked to understand what the tool created. Using claude here was useful because
the process of configuring an external API was a new process to us and we could learn from the optimal way to do it via claude. By using it,
we were able to better figure out how to connect extgernal serviecs in the future and to work around free token limits.
"""

import os
from datetime import datetime, timedelta, timezone

import requests

ODDS_URL = "https://api.the-odds-api.com/v4/sports/{sport}/odds"
# The free plan allows about 500 requests a month, so cache for hours, not minutes.
STALE_AFTER = timedelta(hours=2)

def fetch_events(sport: str) -> list[dict]:
    """Ask The Odds API for upcoming games in one sport (head-to-head odds)."""
    response = requests.get(
        ODDS_URL.format(sport=sport),
        params={
            "apiKey": os.environ["ODDS_API_KEY"],
            "regions": "us",
            "markets": "h2h",
            "oddsFormat": "decimal",
        },
        timeout=10,
    )
    response.raise_for_status()
    return response.json()


def win_probability(event: dict, team: str) -> float | None:
    """Average win probability for `team` across bookmakers, vig removed.

    Decimal odds invert to implied probabilities (1 / odds), but a bookmaker's
    two sides add up to more than 1 (their margin, the "vig"). Dividing each
    by the total normalizes them to a true 0-1 probability.
    """
    probs = []
    for book in event["bookmakers"]:
        h2h = next((m for m in book["markets"] if m["key"] == "h2h"), None)
        if h2h is None:
            continue
        implied = {o["name"]: 1 / o["price"] for o in h2h["outcomes"]}
        if team in implied:
            probs.append(implied[team] / sum(implied.values()))
    return sum(probs) / len(probs) if probs else None


def refresh_market_odds(db, market) -> None:
    """Update the market's probability from live odds if the cache is stale.

    Never raises: if the API is down or the game isn't listed, the last saved
    probability keeps being served.
    """
    if not market.odds_team:
        return

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if market.odds_updated_at and now - market.odds_updated_at < STALE_AFTER:
        return

    try:
        events = fetch_events(market.odds_sport)
    except (requests.RequestException, KeyError):
        return

    games = sorted(
        (e for e in events if market.odds_team in (e["home_team"], e["away_team"])),
        key=lambda e: e["commence_time"],
    )
    if not games:
        return

    prob = win_probability(games[0], market.odds_team)
    if prob is not None:
        db.save_odds_prob(market.market_id, min(max(round(prob * 100), 1), 99))