#!/usr/bin/env python3
"""Start Keycloak (if needed) and initialize the `projectflow` realm,
confidential OIDC client (`projectflow-web`), `admin`/`employee` realm roles,
default `admin` user (`admin` / `admin`), and ProjectFlow `.env` settings.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = PROJECT_ROOT / ".env"
COMPOSE_PATH = PROJECT_ROOT / "docker-compose.keycloak.yml"

DEFAULT_BASE_URL = "http://localhost:8080"
DEFAULT_REALM = "projectflow"
DEFAULT_CLIENT_ID = "projectflow-web"
DEFAULT_ADMIN_USER = "admin"
DEFAULT_ADMIN_PASS = "admin"


def load_env_file(env_path: Path) -> dict[str, str]:
    """Read key=value pairs from a .env file without modifying process env."""
    values: dict[str, str] = {}
    if not env_path.exists():
        return values
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, raw_val = line.split("=", 1)
        val = raw_val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
            val = val[1:-1]
        values[key.strip()] = val
    return values


def update_env_file(env_path: Path, updates: dict[str, str]) -> None:
    """Update or append quoted environment keys in .env, preserving other lines."""
    lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
    remaining = dict(updates)
    new_lines: list[str] = []

    for line in lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in line:
            key = line.split("=", 1)[0].strip()
            if key in remaining:
                new_lines.append(f'{key}="{remaining.pop(key)}"')
                continue
        new_lines.append(line)

    for key, value in remaining.items():
        new_lines.append(f'{key}="{value}"')

    env_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")


def http_json(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    json_body: object | None = None,
    form_body: dict[str, str] | None = None,
    timeout: float = 10.0,
) -> tuple[int, object | None, str]:
    """Send an HTTP request using urllib and return (status, parsed_json, raw_text)."""
    req_headers = dict(headers or {})
    data: bytes | None = None

    if json_body is not None:
        data = json.dumps(json_body).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/json")
    elif form_body is not None:
        data = urllib.parse.urlencode(form_body).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/x-www-form-urlencoded")

    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            parsed = json.loads(raw) if raw.strip().startswith(("{", "[")) else None
            return resp.status, parsed, raw
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        parsed = json.loads(raw) if raw.strip().startswith(("{", "[")) else None
        return exc.code, parsed, raw
    except urllib.error.URLError as exc:
        return 0, None, str(exc.reason)


def is_keycloak_up(base_url: str) -> bool:
    status, _, _ = http_json(
        "GET",
        f"{base_url}/realms/master/.well-known/openid-configuration",
        timeout=3.0,
    )
    return status == 200


def find_kc_executable() -> str | None:
    """Locate local Keycloak launcher (kc.bat on Windows or kc.sh on POSIX)."""
    kc_home = os.getenv("KEYCLOAK_HOME", "").strip()
    binary_name = "kc.bat" if os.name == "nt" else "kc.sh"
    if kc_home:
        candidate = Path(kc_home) / "bin" / binary_name
        if candidate.exists():
            return str(candidate)
    return shutil.which(binary_name)


def start_keycloak(
    mode: str,
    port: int,
    admin_user: str,
    admin_pass: str,
) -> subprocess.Popen[bytes] | None:
    """Start Keycloak via local binary or Docker Compose and return child process if spawned."""
    kc_bin = find_kc_executable() if mode in ("auto", "local") else None
    docker_bin = shutil.which("docker") if mode in ("auto", "docker") else None

    if kc_bin:
        print(f"Starting local Keycloak via {kc_bin} on port {port}...")
        env = os.environ.copy()
        env["KC_BOOTSTRAP_ADMIN_USERNAME"] = admin_user
        env["KC_BOOTSTRAP_ADMIN_PASSWORD"] = admin_pass
        cmd = [kc_bin, "start-dev", f"--http-port={port}"]
        return subprocess.Popen(cmd, env=env)

    if docker_bin and COMPOSE_PATH.exists():
        print(f"Starting Keycloak via Docker Compose ({COMPOSE_PATH.name})...")
        res = subprocess.run(
            [docker_bin, "compose", "-f", str(COMPOSE_PATH), "up", "-d"],
            cwd=str(PROJECT_ROOT),
            check=False,
        )
        if res.returncode != 0:
            print("Failed to start Keycloak container via Docker Compose.")
            sys.exit(res.returncode)
        return None

    print(
        "Keycloak is not running, and neither a local Keycloak binary (kc.bat / KEYCLOAK_HOME) "
        "nor Docker was found on PATH."
    )
    print("Install Docker Desktop or download Keycloak, or pass --base-url to an already running instance.")
    sys.exit(1)


def wait_for_keycloak(base_url: str, timeout_seconds: int = 90) -> bool:
    print(f"Waiting for Keycloak at {base_url} ...")
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        if is_keycloak_up(base_url):
            print("Keycloak is ready.")
            return True
        time.sleep(2)
    print("Keycloak did not become ready in time.")
    return False


def get_admin_token(base_url: str, username: str, password: str) -> str:
    status, data, raw = http_json(
        "POST",
        f"{base_url}/realms/master/protocol/openid-connect/token",
        form_body={
            "grant_type": "password",
            "client_id": "admin-cli",
            "username": username,
            "password": password,
        },
    )
    if status != 200 or not isinstance(data, dict) or "access_token" not in data:
        print(f"Failed to obtain master admin token (HTTP {status}): {raw}")
        sys.exit(1)
    return str(data["access_token"])


def ensure_realm(base_url: str, headers: dict[str, str], realm: str) -> None:
    status, _, _ = http_json("GET", f"{base_url}/admin/realms/{realm}", headers=headers)
    if status == 200:
        print(f"Realm '{realm}' already exists.")
        return
    if status != 404:
        print(f"Unexpected response checking realm '{realm}': HTTP {status}")
        sys.exit(1)

    print(f"Creating realm '{realm}'...")
    status, _, raw = http_json(
        "POST",
        f"{base_url}/admin/realms",
        headers=headers,
        json_body={
            "realm": realm,
            "enabled": True,
            "displayName": "ProjectFlow",
            "registrationAllowed": False,
            "loginWithEmailAllowed": True,
        },
    )
    if status != 201:
        print(f"Failed to create realm '{realm}' (HTTP {status}): {raw}")
        sys.exit(1)


def ensure_realm_role(
    base_url: str, headers: dict[str, str], realm: str, role_name: str
) -> dict[str, object]:
    encoded_role = urllib.parse.quote(role_name, safe="")
    status, data, _ = http_json(
        "GET",
        f"{base_url}/admin/realms/{realm}/roles/{encoded_role}",
        headers=headers,
    )
    if status == 200 and isinstance(data, dict):
        return data

    print(f"Creating realm role '{role_name}'...")
    status, _, raw = http_json(
        "POST",
        f"{base_url}/admin/realms/{realm}/roles",
        headers=headers,
        json_body={"name": role_name},
    )
    if status not in (201, 204):
        print(f"Failed to create realm role '{role_name}' (HTTP {status}): {raw}")
        sys.exit(1)

    _, data, _ = http_json(
        "GET",
        f"{base_url}/admin/realms/{realm}/roles/{encoded_role}",
        headers=headers,
    )
    if not isinstance(data, dict):
        print(f"Unable to reload realm role '{role_name}'.")
        sys.exit(1)
    return data


def ensure_confidential_client(
    base_url: str,
    headers: dict[str, str],
    realm: str,
    client_id: str,
    app_origins: list[str],
) -> tuple[str, str]:
    """Ensure confidential OIDC client exists and return (client_uuid, client_secret)."""
    redirect_uris: list[str] = []
    post_logout_uris: list[str] = []
    for origin in app_origins:
        clean = origin.rstrip("/")
        redirect_uris.append(f"{clean}/api/auth/callback/keycloak")
        post_logout_uris.append(f"{clean}/login")

    payload = {
        "clientId": client_id,
        "name": "ProjectFlow & IssueFlow",
        "enabled": True,
        "protocol": "openid-connect",
        "publicClient": False,
        "standardFlowEnabled": True,
        "directAccessGrantsEnabled": True,
        "serviceAccountsEnabled": False,
        "redirectUris": redirect_uris,
        "webOrigins": [origin.rstrip("/") for origin in app_origins],
        "attributes": {
            "post.logout.redirect.uris": "##".join(post_logout_uris),
        },
    }

    query = urllib.parse.quote(client_id, safe="")
    status, data, _ = http_json(
        "GET",
        f"{base_url}/admin/realms/{realm}/clients?clientId={query}",
        headers=headers,
    )
    clients = data if isinstance(data, list) else []

    if not clients:
        print(f"Creating confidential OIDC client '{client_id}'...")
        status, _, raw = http_json(
            "POST",
            f"{base_url}/admin/realms/{realm}/clients",
            headers=headers,
            json_body=payload,
        )
        if status != 201:
            print(f"Failed to create client '{client_id}' (HTTP {status}): {raw}")
            sys.exit(1)
        _, data, _ = http_json(
            "GET",
            f"{base_url}/admin/realms/{realm}/clients?clientId={query}",
            headers=headers,
        )
        clients = data if isinstance(data, list) else []
    else:
        print(f"Updating existing OIDC client '{client_id}' redirect URIs...")
        existing_uuid = clients[0]["id"]
        http_json(
            "PUT",
            f"{base_url}/admin/realms/{realm}/clients/{existing_uuid}",
            headers=headers,
            json_body={**clients[0], **payload},
        )

    client_uuid = str(clients[0]["id"])
    sec_status, sec_data, sec_raw = http_json(
        "GET",
        f"{base_url}/admin/realms/{realm}/clients/{client_uuid}/client-secret",
        headers=headers,
    )
    if sec_status != 200 or not isinstance(sec_data, dict) or "value" not in sec_data:
        print(f"Failed to retrieve secret for '{client_id}' (HTTP {sec_status}): {sec_raw}")
        sys.exit(1)

    return client_uuid, str(sec_data["value"])


def ensure_user(
    base_url: str,
    headers: dict[str, str],
    realm: str,
    *,
    username: str,
    password: str,
    email: str,
    role_obj: dict[str, object],
) -> None:
    query = urllib.parse.quote(username, safe="")
    _, data, _ = http_json(
        "GET",
        f"{base_url}/admin/realms/{realm}/users?username={query}&exact=true",
        headers=headers,
    )
    users = data if isinstance(data, list) else []

    if not users:
        print(f"Creating user '{username}' ({email})...")
        status, _, raw = http_json(
            "POST",
            f"{base_url}/admin/realms/{realm}/users",
            headers=headers,
            json_body={
                "username": username,
                "email": email,
                "emailVerified": True,
                "enabled": True,
                "firstName": "ProjectFlow",
                "lastName": "Admin",
            },
        )
        if status != 201:
            print(f"Failed to create user '{username}' (HTTP {status}): {raw}")
            sys.exit(1)
        _, data, _ = http_json(
            "GET",
            f"{base_url}/admin/realms/{realm}/users?username={query}&exact=true",
            headers=headers,
        )
        users = data if isinstance(data, list) else []
    else:
        print(f"User '{username}' already exists.")

    user_id = str(users[0]["id"])

    # Ensure password is set to the requested credential (non-temporary)
    pw_status, _, pw_raw = http_json(
        "PUT",
        f"{base_url}/admin/realms/{realm}/users/{user_id}/reset-password",
        headers=headers,
        json_body={"type": "password", "value": password, "temporary": False},
    )
    if pw_status != 204:
        print(f"Failed to set password for '{username}' (HTTP {pw_status}): {pw_raw}")
        sys.exit(1)

    map_status, _, map_raw = http_json(
        "POST",
        f"{base_url}/admin/realms/{realm}/users/{user_id}/role-mappings/realm",
        headers=headers,
        json_body=[role_obj],
    )
    if map_status not in (200, 204):
        print(f"Failed to assign realm role to '{username}' (HTTP {map_status}): {map_raw}")
        sys.exit(1)
    print(f"Assigned realm role '{role_obj['name']}' to user '{username}'.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Start and initialize Keycloak for ProjectFlow + IssueFlow."
    )
    parser.add_argument(
        "--mode",
        choices=("auto", "docker", "local", "connect-only"),
        default="auto",
        help="How to start Keycloak if it is not already running (default: auto).",
    )
    parser.add_argument("--port", type=int, default=8080, help="Keycloak HTTP port (default: 8080).")
    parser.add_argument("--base-url", default="", help="Override Keycloak base URL.")
    parser.add_argument("--realm", default=DEFAULT_REALM, help="Realm name (default: projectflow).")
    parser.add_argument(
        "--client-id",
        default=DEFAULT_CLIENT_ID,
        help="OIDC client ID (default: projectflow-web).",
    )
    parser.add_argument(
        "--username",
        default=DEFAULT_ADMIN_USER,
        help="Bootstrap & realm admin username (default: admin).",
    )
    parser.add_argument(
        "--password",
        default=DEFAULT_ADMIN_PASS,
        help="Bootstrap & realm admin password (default: admin).",
    )
    parser.add_argument(
        "--email",
        default="",
        help="Email for the realm admin user (defaults to SEED_ADMIN_EMAIL in .env or admin@gmail.com).",
    )
    parser.add_argument(
        "--no-env-update",
        action="store_true",
        help="Do not write AUTH_KEYCLOAK_* variables into .env.",
    )
    parser.add_argument(
        "--detach",
        action="store_true",
        help="Exit immediately after initialization even if a local kc.bat process was started.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    env_values = load_env_file(ENV_PATH)

    base_url = (args.base_url or env_values.get("KEYCLOAK_BASE_URL") or f"http://localhost:{args.port}").rstrip("/")
    admin_email = (args.email or env_values.get("SEED_ADMIN_EMAIL") or "admin@gmail.com").strip().lower()

    origins = ["http://localhost:4000", "http://127.0.0.1:4000"]
    auth_url = env_values.get("AUTH_URL", "").strip().rstrip("/")
    if auth_url and auth_url not in origins:
        origins.append(auth_url)

    spawned_proc: subprocess.Popen[bytes] | None = None
    if not is_keycloak_up(base_url):
        if args.mode == "connect-only":
            print(f"Keycloak is not reachable at {base_url} (--mode=connect-only).")
            sys.exit(1)
        spawned_proc = start_keycloak(args.mode, args.port, args.username, args.password)

    if not wait_for_keycloak(base_url):
        if spawned_proc:
            spawned_proc.terminate()
        sys.exit(1)

    token = get_admin_token(base_url, args.username, args.password)
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}

    ensure_realm(base_url, headers, args.realm)
    admin_role = ensure_realm_role(base_url, headers, args.realm, "admin")
    ensure_realm_role(base_url, headers, args.realm, "employee")

    _, client_secret = ensure_confidential_client(
        base_url, headers, args.realm, args.client_id, origins
    )

    ensure_user(
        base_url,
        headers,
        args.realm,
        username=args.username,
        password=args.password,
        email=admin_email,
        role_obj=admin_role,
    )

    issuer = f"{base_url}/realms/{args.realm}"
    if not args.no_env_update:
        update_env_file(
            ENV_PATH,
            {
                "AUTH_KEYCLOAK_ID": args.client_id,
                "AUTH_KEYCLOAK_SECRET": client_secret,
                "AUTH_KEYCLOAK_ISSUER": issuer,
            },
        )
        print(f"Updated {ENV_PATH} with AUTH_KEYCLOAK_ID, AUTH_KEYCLOAK_SECRET, and AUTH_KEYCLOAK_ISSUER.")

    print("\nKeycloak setup complete!")
    print(f"  Realm:    {args.realm}")
    print(f"  Issuer:   {issuer}")
    print(f"  Client:   {args.client_id}")
    print(f"  User:     {args.username} / {args.password} ({admin_email}, role=admin)")

    if spawned_proc and not args.detach:
        print("\nKeycloak is running in the foreground. Press Ctrl+C to stop it.")
        try:
            spawned_proc.wait()
        except KeyboardInterrupt:
            print("\nStopping Keycloak...")
            spawned_proc.terminate()
            spawned_proc.wait(timeout=10)


if __name__ == "__main__":
    main()
