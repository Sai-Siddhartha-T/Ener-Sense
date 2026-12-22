import hashlib
import os
import secrets
import time
from collections import defaultdict, deque
from threading import Lock

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import delete

from app.db import ROLES, Session, database
from app.models import Household, Login, User

router = APIRouter()
ph = PasswordHasher()
dummy = ph.hash(secrets.token_urlsafe())
attempts = defaultdict(deque)
guard = Lock()
cookie = "enersense_session"


class Credentials(BaseModel):
    name: str = Field(pattern="^[a-zA-Z0-9_.-]{2,48}$")
    password: SecretStr = Field(min_length=12, max_length=128)


def create(db, credentials, role, household=None):
    if role not in ROLES or (
        role == "Consumer" and (not household or not db.get(Household, household))
    ):
        raise ValueError("Invalid role or household")
    if db.get(User, credentials.name):
        raise ValueError("Username already exists")
    user = User(
        name=credentials.name,
        role=role,
        household=household,
        password=ph.hash(credentials.password.get_secret_value()),
    )
    db.add(user)
    db.commit()
    return user


def profile(user):
    return dict(name=user.name, role=user.role, household=user.household)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def current(request: Request, db=Depends(database)):
    login = db.get(Login, digest(request.cookies.get(cookie, "")))
    if not login or login.expires <= time.time():
        raise HTTPException(401, "Sign in required")
    return db.get(User, login.user)


def allow(*roles):
    def check(user=Depends(current)):
        if user.role not in ("Administrator", *roles):
            raise HTTPException(403, "Permission denied")
        return user

    return check


staff = allow(*ROLES[1:4])
operations = allow("Station Operator", "Maintenance Engineer")
analyst = allow("Energy Analyst")


@router.post("/login")
def login(
    body: Credentials, response: Response, request: Request, db=Depends(database)
):
    now = time.time()
    with guard:
        queue = attempts[request.client.host]
        while queue and queue[0] < now - 60:
            queue.popleft()
        if len(queue) >= 10:
            raise HTTPException(429, "Try again in one minute")
        queue.append(now)
    user = db.get(User, body.name)
    try:
        ph.verify(user.password if user else dummy, body.password.get_secret_value())
    except VerifyMismatchError:
        raise HTTPException(401, "Invalid credentials") from None
    if not user:
        raise HTTPException(401, "Invalid credentials")
    token = secrets.token_urlsafe(32)
    db.execute(delete(Login).where(Login.expires <= now))
    db.add(Login(token=digest(token), user=user.name, expires=now + 28800))
    db.commit()
    response.set_cookie(
        cookie,
        token,
        max_age=28800,
        httponly=True,
        samesite="strict",
        secure=os.getenv("SECURE_COOKIE", "1") == "1",
    )
    return profile(user)


@router.get("/me")
def me(user=Depends(current)):
    return profile(user)


@router.post("/logout")
def logout(request: Request, response: Response, db=Depends(database)):
    db.execute(
        delete(Login).where(Login.token == digest(request.cookies.get(cookie, "")))
    )
    db.commit()
    response.delete_cookie(cookie)
    return {"signed_out": True}


if __name__ == "__main__":
    import argparse
    import getpass

    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("role", choices=ROLES)
    parser.add_argument("--household")
    args = parser.parse_args()
    with Session() as db:
        create(
            db,
            Credentials(name=args.name, password=getpass.getpass()),
            args.role,
            args.household,
        )
