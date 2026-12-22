import hashlib
import os
import secrets
import time
from collections import defaultdict, deque
from threading import Lock

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete

from app.db import ROLES, Session, database
from app.models import Household, Login, User

router = APIRouter()
attempts = defaultdict(deque)
guard = Lock()
cookie = "enersense_session"


class GoogleCredential(BaseModel):
    credential: str = Field(min_length=30, max_length=8192)


def google_profile(credential):
    client_id = os.getenv("GOOGLE_CLIENT_ID")
    if not client_id:
        raise HTTPException(503, "Google sign-in is not configured. Set GOOGLE_CLIENT_ID and restart the API.")
    try:
        response = httpx.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": credential},
            timeout=8,
        )
        response.raise_for_status()
        info = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(401, "Google could not verify this sign-in. Please try again.") from None
    if info.get("aud") != client_id or info.get("email_verified") != "true":
        raise HTTPException(401, "Google account verification failed.")
    subject, email = info.get("sub"), info.get("email", "").strip().lower()
    if not subject or not email:
        raise HTTPException(401, "Google did not return a verified email.")
    return subject, email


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


@router.post("/auth/google")
def google_login(body: GoogleCredential, response: Response, request: Request, db=Depends(database)):
    now = time.time()
    with guard:
        queue = attempts[request.client.host]
        while queue and queue[0] < now - 60:
            queue.popleft()
        if len(queue) >= 10:
            raise HTTPException(429, "Try again in one minute")
        queue.append(now)
    subject, email = google_profile(body.credential)
    user = db.query(User).filter((User.google_sub == subject) | (User.name.ilike(email))).first()
    if user:
        if user.google_sub and user.google_sub != subject:
            raise HTTPException(409, "This email is linked to another Google account.")
        user.google_sub = subject
        db.commit()
    else:
        role = os.getenv("GOOGLE_NEW_USER_ROLE", "Consumer")
        if role not in ROLES:
            raise HTTPException(503, "Google account role is not configured correctly.")
        user = User(name=email, role=role, household=None, password=None, google_sub=subject)
        db.add(user)
        db.commit()
    token = secrets.token_urlsafe(32)
    db.execute(delete(Login).where(Login.expires <= now))
    db.add(Login(token=digest(token), user=user.name, expires=now + 28800))
    db.commit()
    response.set_cookie(cookie, token, max_age=28800, httponly=True, samesite="lax",
        secure=os.getenv("SECURE_COOKIE", "0" if request.url.scheme == "http" else "1") == "1")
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

    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("role", choices=ROLES)
    parser.add_argument("--household")
    args = parser.parse_args()
    with Session() as db:
        password = secrets.token_urlsafe(32)
        user = User(name=args.name, role=args.role, household=args.household, password=None)
        if args.role == "Consumer" and not args.household:
            parser.error("Consumer accounts require --household ID")
        if args.household and not db.get(Household, args.household):
            parser.error("Unknown household ID")
        db.add(user)
        db.commit()
        print(f"Provisioned {user.role} account {user.name}. Link it by signing in with its verified Google email.")
