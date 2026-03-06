from __future__ import annotations


def test_auth_register_login_and_me(client) -> None:
    register_response = client.post(
        "/api/auth/register",
        json={"email": "auth@test.com", "username": "authuser", "password": "secret123"},
    )
    assert register_response.status_code == 200

    register_payload = register_response.json()
    assert register_payload["token"]
    assert register_payload["user"]["email"] == "auth@test.com"
    assert register_payload["user"]["username"] == "authuser"

    login_response = client.post(
        "/api/auth/login",
        json={"username": "authuser", "password": "secret123"},
    )
    assert login_response.status_code == 200

    login_payload = login_response.json()
    assert login_payload["token"]
    assert login_payload["user"]["id"] == register_payload["user"]["id"]

    me_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {login_payload['token']}"},
    )
    assert me_response.status_code == 200
    assert me_response.json()["username"] == "authuser"


def test_authenticated_sessions_are_linked_to_user(client) -> None:
    register_response = client.post(
        "/api/auth/register",
        json={"email": "session@test.com", "username": "sessionuser", "password": "secret123"},
    )
    token = register_response.json()["token"]
    user_id = register_response.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {token}"}

    new_session_response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "teller", "bank_name": "Banco Auth"},
        headers=headers,
    )
    assert new_session_response.status_code == 200

    new_session_payload = new_session_response.json()
    assert new_session_payload["session"]["user_id"] == user_id

    my_sessions_response = client.get("/api/game/my-sessions", headers=headers)
    assert my_sessions_response.status_code == 200

    sessions = my_sessions_response.json()["sessions"]
    assert len(sessions) == 1
    assert sessions[0]["id"] == new_session_payload["session"]["id"]
    assert sessions[0]["user_id"] == user_id
