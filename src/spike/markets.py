"""
Claude made a large portion of this code. We read over and looked to understand what the tool created. Using claude here was useful here, I was able to properly categorize
the data and see how to create meaningful endpoints. By using claude, we were able to work through complex data and set up great endpoints.
"""

from flask import Flask, session
from flask_restful import Api, Resource

from .auth import get_json_body
from .db import get_db
from .odds import refresh_market_odds


def get_fresh_market(db, market_id):
    """Fetch a market, refreshing its odds first if it's odds-driven."""
    market = db.get_market(market_id)
    if market is not None and market.odds_team:
        refresh_market_odds(db, market)
        market = db.get_market(market_id)
    return market


def market_json(m) -> dict:
    return {
        "id": m.market_id,
        "category": m.category,
        "title": m.title,
        "detail": m.detail,
        "closes": m.closes,
        "prob": m.prob,
        "volume": m.volume,
        "source": "odds" if m.odds_team else "demo",
    }



class MarketList(Resource):
    def get(self):
        db = get_db()
        markets = [get_fresh_market(db, m.market_id) for m in db.list_markets()]
        return [market_json(m) for m in markets], 200


class MarketDetail(Resource):
    def get(self, market_id):
        market = get_fresh_market(get_db(), market_id)
        if market is None:
            return {"message": "Market not found"}, 404
        return market_json(market), 200

class Buy(Resource):
    def post(self, market_id):
        userid = session.get("userid")
        if not userid:
            return {"message": "Log in to trade"}, 401

        data = get_json_body()
        side, amount = data.get("side"), data.get("amount")
        if side not in ("YES", "NO"):
            return {"message": "Side must be YES or NO"}, 400
        if not isinstance(amount, int) or isinstance(amount, bool) or amount < 1:
            return {"message": "Amount must be a whole number of at least 1"}, 400

        get_fresh_market(get_db(), market_id)
        ok, message = get_db().buy(userid, market_id, side, amount)
        return {"message": message}, (200 if ok else 400)

class Portfolio(Resource):
    def get(self):
        userid = session.get("userid")
        if not userid:
            return {"message": "Not logged in"}, 401

        balance, positions = get_db().get_portfolio(userid)
        return {
            "balance": balance,
            "positions": [
                {
                    "id": p.market_id,
                    "title": p.title,
                    "side": p.side,
                    "amount": p.amount,
                    "shares": round(p.shares, 2),
                }
                for p in positions
            ],
        }, 200

def setup_markets(app: Flask) -> None:
    api = Api(app)
    api.add_resource(MarketList, "/api/markets", endpoint="api_market_list")
    api.add_resource(MarketDetail, "/api/markets/<string:market_id>", endpoint="api_market_detail")
    api.add_resource(Buy, "/api/markets/<string:market_id>/buy", endpoint="api_market_buy")
    api.add_resource(Portfolio, "/api/portfolio", endpoint="api_portfolio")