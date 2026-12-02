from app.config import COOKIE_NAME
from app.models import Driver
from tests.conftest import PASSWORD

NEW_DRIVER = {"full_name": "Asha Patel", "email": "asha@example.com", "phone": "+91 91234 56789", "password": PASSWORD}


def register(client, **overrides):
    return client.post("/api/auth/register", json={**NEW_DRIVER, **overrides})


def test_register_creates_driver_without_exposing_password(client):
    r = register(client)
    assert r.status_code == 201
    body = r.json()
    assert body["driver_code"] == "DRV-000001"
    assert body["email"] == "asha@example.com"
    assert "password" not in str(body).lower()


def test_register_duplicate_email_is_409_case_insensitive(client):
    register(client)
    r = register(client, email="ASHA@example.com")
    assert r.status_code == 409


def test_register_weak_password_returns_field_errors(client):
    r = register(client, password="onlyletters")
    assert r.status_code == 422
    body = r.json()
    assert body["errors"][0]["field"] == "password"
    assert "letter and one number" in body["detail"]


def test_login_sets_httponly_cookie_and_returns_no_token(client):
    register(client)
    r = client.post("/api/auth/login", json={"email": NEW_DRIVER["email"], "password": PASSWORD})
    assert r.status_code == 200
    assert "access_token" not in r.json()
    cookie = r.headers["set-cookie"]
    assert cookie.startswith(f"{COOKIE_NAME}=")
    assert "HttpOnly" in cookie
    assert "samesite=lax" in cookie.lower()
    assert "Max-Age" not in cookie  # no remember me → session cookie


def test_remember_me_makes_a_7_day_cookie(client):
    register(client)
    r = client.post("/api/auth/login", json={"email": NEW_DRIVER["email"], "password": PASSWORD, "remember_me": True})
    assert "Max-Age=604800" in r.headers["set-cookie"]


def test_wrong_password_and_unknown_email_give_the_same_error(client):
    register(client)
    wrong_pw = client.post("/api/auth/login", json={"email": NEW_DRIVER["email"], "password": "Wrongpass1"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD})
    assert wrong_pw.status_code == unknown.status_code == 401
    assert wrong_pw.json() == unknown.json()


def test_blocked_driver_cannot_log_in(client, Session):
    register(client)
    with Session() as db:
        db.query(Driver).update({"status": "blocked"})
        db.commit()
    r = client.post("/api/auth/login", json={"email": NEW_DRIVER["email"], "password": PASSWORD})
    assert r.status_code == 403


def test_me_needs_the_cookie(client, driver):
    assert client.get("/api/auth/me").status_code == 401
    assert driver.get("/api/auth/me").json()["id"] == driver.driver["id"]


def test_bearer_header_is_not_accepted(client):
    r = client.get("/api/auth/me", headers={"Authorization": "Bearer anything"})
    assert r.status_code == 401


def test_logout_clears_the_cookie(driver):
    r = driver.post("/api/auth/logout")
    assert r.status_code == 204
    assert "Max-Age=0" in r.headers["set-cookie"]
    assert driver.get("/api/auth/me").status_code == 401
