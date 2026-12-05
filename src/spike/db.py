"""
The database methods pertaining to odds and portfolio were created by claude in this file. The rest was either copied over from the azure web app or extended upon by 
a human. By using AI, we were able to troubleshoot smart database methods and configure a good database fore the application. 
"""

import os
import mssql_python
from flask import Flask, g
from ._constants import CONNECTION_STRING_VARIABLE

# These are the fields of the market data, what we recieve from the third party endpoint odds-api. 
MARKET_COLS = ("market_id, category, title, detail, closes, prob, volume, ""odds_sport, odds_team, odds_updated_at")

def get_connection_string() -> str:
    """
    Helper Method: Retrieve the connection string from the environment.
    """
    connection_string = os.environ.get(CONNECTION_STRING_VARIABLE)
    if not connection_string:
        raise RuntimeError(
            f"{CONNECTION_STRING_VARIABLE} is not set. Locally, check that your .secret.env "
            "file is in the project root (next to pyproject.toml). On Azure, check the web "
            "app's environment variables."
        )
    if "driver=" in connection_string.lower():
        raise RuntimeError(
            f"Delete the 'Driver={{ODBC Driver 18 for SQL Server}};' part of "
            f"{CONNECTION_STRING_VARIABLE}. mssql-python includes its own driver."
        )
    
    return os.environ[CONNECTION_STRING_VARIABLE]

class Database:
    """
    Primary Database Class. Built upon from the azure web app project, this will handle all database operations. 
    """
    def __init__(self, connection: mssql_python.Connection):
        self.connection = connection

    def close(self) -> None:
        self.connection.close()

    def username_exists(self, username: str) -> bool:
        with self.connection.cursor() as cursor:
            cursor.execute("SELECT 1 FROM Users WHERE username = ?", (username,))
            return cursor.fetchone() is not None

    def add_user(self, username: str, hashed_password: str, display_name: str) -> bool:
        with self.connection.cursor() as cursor:
            try:
                cursor.execute(
                    "INSERT INTO Users (username, password, display_name) VALUES (?, ?, ?)",
                    (username, hashed_password, display_name),
                )
            except mssql_python.IntegrityError:
                self.connection.rollback()
                return False
        self.connection.commit()
        return True

    def get_login_info(self, username: str):
        with self.connection.cursor() as cursor:
            cursor.execute("""SELECT userid, password, display_name FROM Users WHERE username = ?""", (username,),)
            return cursor.fetchone()
        return None

    def update_last_login(self, username: str):
        if self.username_exists(username):
            with self.connection.cursor() as cursor:
                cursor.execute("UPDATE Users SET last_login_time = GETDATE() WHERE username = ?", (username,),)
                self.connection.commit()
                return True
        else:
            return False

    def get_user_profile(self, userid: int):
        with self.connection.cursor() as cursor:
            cursor.execute(
               """SELECT userid, username, display_name, last_login_time 
                   FROM Users WHERE userid = ?""",
                (userid,),
            )
            return cursor.fetchone()

    def list_markets(self):
        with self.connection.cursor() as cursor:
            cursor.execute(f"SELECT {MARKET_COLS} FROM Markets")
            return cursor.fetchall()

    def get_market(self, market_id: str):
        with self.connection.cursor() as cursor:
            cursor.execute(
                f"SELECT {MARKET_COLS} FROM Markets WHERE market_id = ?",
                (market_id,),
            )
            return cursor.fetchone()

    def buy(self, userid: int, market_id: str, side: str, amount: int) -> tuple[bool, str]:
        """
        This handles all buy operations in the markets table given a market ID. 
        """
        market = self.get_market(market_id)
        if market is None:
            return False, "Market not found"

        # This math determines the prices and shares from the odds data. 
        yes_price = market.prob / 100
        price = yes_price if side == "YES" else 1 - yes_price
        shares = amount / price

        cursor = self.connection.cursor()
        try:
            cursor.execute(
                "UPDATE Users SET balance = balance - ? WHERE userid = ? AND balance >= ?",
                (amount, userid, amount),
            )
            if cursor.rowcount == 0:
                self.connection.rollback()
                return False, "Not enough credits"

            cursor.execute(
                "UPDATE Markets SET volume = volume + ? WHERE market_id = ?",
                (amount, market_id),
            )

            cursor.execute(
                "UPDATE Positions SET amount = amount + ?, shares = shares + ? "
                "WHERE userid = ? AND market_id = ? AND side = ?",
                (amount, shares, userid, market_id, side),
            )
            if cursor.rowcount == 0:
                cursor.execute(
                    "INSERT INTO Positions (userid, market_id, side, amount, shares) "
                    "VALUES (?, ?, ?, ?, ?)",
                    (userid, market_id, side, amount, shares),
                )

            self.connection.commit()
            return True, "Trade placed"
        except Exception:
            self.connection.rollback()
            raise
        finally:
            cursor.close()

    def get_portfolio(self, userid: int):
        """
        Return (balance, positions) for one user.
        """
        with self.connection.cursor() as cursor:
            cursor.execute("SELECT balance FROM Users WHERE userid = ?", (userid,))
            balance = cursor.fetchone().balance

            # Claude helped generate this SQL. It used a primary key and join statements to get the users full balance and portfolio.
            cursor.execute(
                """SELECT p.market_id, m.title, p.side, p.amount, p.shares
                   FROM Positions p JOIN Markets m ON m.market_id = p.market_id
                   WHERE p.userid = ?""",
                (userid,),
            )
            return balance, cursor.fetchall()

    def save_odds_prob(self, market_id: str, prob: int) -> None:
        """
        THIRD PARTY INTEGRATION: Store a fresh probability and the time it was fetched from odds-api. 
        """
        with self.connection.cursor() as cursor:
            cursor.execute(
                "UPDATE Markets SET prob = ?, odds_updated_at = SYSUTCDATETIME() "
                "WHERE market_id = ?",
                (prob, market_id),
            )
        self.connection.commit()

def get_db() -> Database:
    if "db" not in g:
        g.db = Database(mssql_python.connect(get_connection_string()))
    return g.db

def close_db(exception: BaseException | None = None) -> None:
    db = g.pop("db", None)
    if db is not None:
        db.close()

def setup_for_app(app: Flask) -> None:
    app.teardown_appcontext(close_db)
