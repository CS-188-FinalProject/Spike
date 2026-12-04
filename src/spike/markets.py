from flask import Flask
from flask_restful import Api, Resource


from .db import get_db

def market_json(m) -> dict:
    return {
        "id": m.market_id,
        "category": m.category,
        "title": m.title,
        "detail": m.detail,
        "closes": m.closes,
        "prob": m.prob,
        "volume": m.volume,
    }

class MarketList(Resource):
    def get(self):
        return [market_json(m) for m in get_db().list_markets()], 200

class MarketDetail(Resource):
    def get(self, market_id):
        market = get_db().get_market(market_id)
        if market is None:
            return {"message": "Market not found"}, 404
        return market_json(market), 200

def setup_markets(app: Flask) -> None:
    api = Api(app)
    api.add_resource(MarketList, "/api/markets")
    api.add_resource(MarketDetail, "/api/markets/<string:market_id>")