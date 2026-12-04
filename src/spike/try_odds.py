

import os
import requests
from dotenv import load_dotenv, find_dotenv

load_dotenv(find_dotenv(".env"))

r = requests.get(
    "https://api.the-odds-api.com/v4/sports/basketball_ncaab/odds",
    params={"apiKey": os.environ["ODDS_API_KEY"], "regions": "us",
            "markets": "h2h", "oddsFormat": "decimal"},
    timeout=10,
)
print(r.status_code, "requests left:", r.headers.get("x-requests-remaining"))
for e in r.json():
    if "Drake" in e["home_team"] + e["away_team"]:
        print(e["home_team"], "vs", e["away_team"], e["commence_time"])