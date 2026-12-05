"""
This file was minimally used by AI with human written code. AI helped to suggest the currentuser resrouce which was then enacted upon. It taught us about how to
manage sessions for a user profile.
"""

from flask import Flask, make_response, request, session
from flask_bcrypt import generate_password_hash, check_password_hash
from flask_restful import Api, Resource

from ._constants import (
    BAD_LOGIN_MESSAGE,
    MAX_USERNAME_LENGTH,
    MIN_PASSWORD_LENGTH,
    PASSWORD_PATTERN,
    USERNAME_PATTERN,
)
from .db import get_db


#---------------------------------------------#
# Helper Methods
#---------------------------------------------#

def get_json_body() -> dict:
    """
    Recieve json data and exclusively parse the body.
    """
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}

def find_missing_field(data: dict, fields: tuple[str, ...]) -> str | None:
    """
    Finds the first required field that is missing.
    """
    for field in fields:
        if not isinstance(data.get(field), str):
            return field
    return None

def validate_username(username: str) -> tuple[bool, str]:
    """
    Validate a usersname on registration.
    """
    if not USERNAME_PATTERN.fullmatch(username):
        return False, f"Username must be alphanumeric and at most {MAX_USERNAME_LENGTH} characters long"
    return True, ""

def validate_password(password: str) -> tuple[bool, str]:
    """
    Validate a password by character length on registration.
    """
    if not PASSWORD_PATTERN.fullmatch(password):
        return False, f"Password must be at least {MIN_PASSWORD_LENGTH} characters with no spaces"
    return True, ""

#---------------------------------------------#
# Authentication / User Resources
#---------------------------------------------#

class Register(Resource):
    """
    Taken from the azure web app excercise, this allows a user to register a profile for the application.
    """

    def post(self):
        data = get_json_body()

        missing_field = find_missing_field(data, ("username", "password", "displayName"))
        if missing_field is not None:
            return {"message": f"Missing required field: {missing_field}"}, 400

        username = data["username"]
        password = data["password"]
        display_name = data["displayName"].strip()

        is_valid, message = validate_username(username)
        if not is_valid:
            return {"message": message}, 400

        is_valid, message = validate_password(password)
        if not is_valid:
            return {"message": message}, 400

        if not display_name:
            return {"message": "Display name cannot be empty"}, 400

        db = get_db()
        if db.username_exists(username):
            return {"message": "Username already exists"}, 400

        hashed_password = generate_password_hash(password).decode("utf-8")

        if not db.add_user(username, hashed_password, display_name):
            return {"message": "Username already exists"}, 400

        return {"message": "User created successfully", "displayName": display_name}, 201

class Login(Resource):
    """
    Taken from the azure web app excercise, this allows a user to login a profile for the application.
    """
    def post(self):
        data = get_json_body()

        missing_field = find_missing_field(data, ("username", "password"))
        if missing_field is not None:
            return {"message": f"Missing required field: {missing_field}"}, 400

        username = data["username"]
        password = data["password"]

        db = get_db()
        user = db.get_login_info(username)

        if not user or not check_password_hash(user.password, password):
            return {"message": BAD_LOGIN_MESSAGE}, 401

        db.update_last_login(username)
        session["userid"] = user.userid

        message = f"Welcome back {user.display_name}."

        response = make_response({"message": message, "displayName": user.display_name}, 200)
        return response

class CurrentUser(Resource):
    """
    This class hold the JSON information for any given user. This is userid, username, displayname, and lastLogin time from the database.
    """
    def get(self):
        userid = session.get("userid")
        if not userid:
            return {"message": "Not logged in"}, 401

        user = get_db().get_user_profile(userid)
        if not user:
            session.clear()
            return {"message": "User not found"}, 404

        return {
            "userid": user.userid,
            "username": user.username,
            "displayName": user.display_name,
            "lastLogin": str(user.last_login_time) if user.last_login_time else None,
        }, 200

class Logout(Resource):
    """
    This logs a use out of their session.
    """
    def post(self):
        session.clear()
        return {"message": "Logged out"}, 200

def setup_auth(app: Flask) -> None:
    api = Api(app)
    api.add_resource(Register, "/register")
    api.add_resource(Login, "/login")
    api.add_resource(CurrentUser, "/me")
    api.add_resource(Logout, "/logout")