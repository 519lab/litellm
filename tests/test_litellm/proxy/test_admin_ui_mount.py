import logging
import os
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.testclient import TestClient

from litellm.proxy.admin_ui_mount import (
    AdminUiBundleMissing,
    AdminUiDisabled,
    AdminUiMounted,
    _restructure_ui_html_files,
    mount_admin_ui,
)

REPO_ROOT = Path(__file__).resolve().parents[3]


def _write(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)


def _make_bundle(root: Path) -> Path:
    _write(root / "index.html", '<script src="/litellm-asset-prefix/_next/app.js"></script>')
    _write(root / "login.html", "login page")
    _write(root / "_next" / "app.js", "console.log('app')")
    return root


def _mount_paths(app: FastAPI) -> tuple[str, ...]:
    return tuple(getattr(route, "path", "") for route in app.routes)


@pytest.fixture(autouse=True)
def _packaged_ui_is_runtime_ui(monkeypatch):
    monkeypatch.delenv("LITELLM_NON_ROOT", raising=False)
    monkeypatch.delenv("LITELLM_UI_PATH", raising=False)


def test_disabled_mounts_nothing_and_logs_no_error(tmp_path, caplog):
    app = FastAPI()
    bundle = _make_bundle(tmp_path / "out")

    with caplog.at_level(logging.INFO, logger="LiteLLM Proxy"):
        result = mount_admin_ui(app, packaged_ui_path=str(bundle), server_root_path="/", disabled=True)

    assert result == AdminUiDisabled()
    assert _mount_paths(app) == _mount_paths(FastAPI())
    assert TestClient(app).get("/ui/").status_code == 404
    assert not [r for r in caplog.records if r.levelno >= logging.WARNING]
    assert (bundle / "login.html").exists()


def test_missing_bundle_mounts_nothing_and_logs_one_error(tmp_path, caplog):
    app = FastAPI()
    missing = tmp_path / "out"

    with caplog.at_level(logging.INFO, logger="LiteLLM Proxy"):
        result = mount_admin_ui(app, packaged_ui_path=str(missing), server_root_path="/", disabled=False)

    assert result == AdminUiBundleMissing(ui_path=str(missing))
    assert _mount_paths(app) == _mount_paths(FastAPI())
    errors = [r.getMessage() for r in caplog.records if r.levelno >= logging.ERROR]
    assert len(errors) == 1
    assert str(missing) in errors[0] and "DISABLE_ADMIN_UI" in errors[0]


def test_bundle_without_next_assets_is_missing(tmp_path):
    bundle = tmp_path / "out"
    _write(bundle / "index.html", "index")

    result = mount_admin_ui(FastAPI(), packaged_ui_path=str(bundle), server_root_path="/", disabled=False)

    assert result == AdminUiBundleMissing(ui_path=str(bundle))


def test_valid_bundle_is_mounted_and_restructured(tmp_path):
    app = FastAPI()
    bundle = _make_bundle(tmp_path / "out")

    result = mount_admin_ui(app, packaged_ui_path=str(bundle), server_root_path="/", disabled=False)

    assert result == AdminUiMounted(ui_path=str(bundle))
    client = TestClient(app)
    assert client.get("/ui/").status_code == 200
    assert client.get("/ui/login/").text == "login page"
    assert client.get("/_next/app.js").text == "console.log('app')"
    assert client.get("/litellm-asset-prefix/_next/app.js").text == "console.log('app')"
    assert "/litellm-asset-prefix/_next/app.js" in (bundle / "index.html").read_text()


def test_custom_server_root_path_rewrites_asset_prefix(tmp_path):
    bundle = _make_bundle(tmp_path / "out")

    mount_admin_ui(FastAPI(), packaged_ui_path=str(bundle), server_root_path="/api", disabled=False)

    assert (bundle / "index.html").read_text() == '<script src="/api/_next/app.js"></script>'


def test_runtime_ui_path_is_populated_from_packaged_bundle(tmp_path, monkeypatch):
    bundle = _make_bundle(tmp_path / "out")
    runtime = tmp_path / "runtime"
    monkeypatch.setenv("LITELLM_UI_PATH", str(runtime))
    app = FastAPI()

    result = mount_admin_ui(app, packaged_ui_path=str(bundle), server_root_path="/", disabled=False)

    assert result == AdminUiMounted(ui_path=str(runtime))
    assert (runtime / "login" / "index.html").read_text() == "login page"
    assert (bundle / "login.html").exists()
    assert TestClient(app).get("/ui/login/").text == "login page"


def test_restructure_ui_html_files_handles_nested_routes(tmp_path):
    ui_root = tmp_path / "ui"
    _write(ui_root / "home.html", "home")
    _write(ui_root / "mcp" / "oauth" / "callback.html", "callback")
    _write(ui_root / "existing" / "index.html", "keep")
    _write(ui_root / "_next" / "ignore.html", "asset")
    _write(ui_root / "litellm-asset-prefix" / "ignore.html", "asset")

    _restructure_ui_html_files(str(ui_root))

    assert not (ui_root / "home.html").exists()
    assert (ui_root / "home" / "index.html").read_text() == "home"
    assert not (ui_root / "mcp" / "oauth" / "callback.html").exists()
    assert (ui_root / "mcp" / "oauth" / "callback" / "index.html").read_text() == "callback"
    assert (ui_root / "existing" / "index.html").read_text() == "keep"
    assert (ui_root / "_next" / "ignore.html").read_text() == "asset"
    assert (ui_root / "litellm-asset-prefix" / "ignore.html").read_text() == "asset"


def test_ui_extensionless_route_requires_restructure(tmp_path):
    ui_root = tmp_path / "ui"
    _write(ui_root / "index.html", "index")
    _write(ui_root / "login.html", "login")
    app = FastAPI()
    app.mount("/ui", StaticFiles(directory=str(ui_root), html=True), name="ui")
    client = TestClient(app)

    assert client.get("/ui/login.html").status_code == 200
    assert client.get("/ui/login").status_code == 404

    _restructure_ui_html_files(str(ui_root))

    response = client.get("/ui/login")
    assert response.status_code == 200
    assert "login" in response.text


@pytest.mark.parametrize(("flag", "mounted"), [("true", False), ("false", True)])
def test_proxy_server_honors_disable_admin_ui(flag, mounted):
    probe = "from litellm.proxy.proxy_server import app; print('/ui' in {getattr(r, 'path', '') for r in app.routes})"
    env = {**os.environ, "DISABLE_ADMIN_UI": flag, "LITELLM_LOCAL_MODEL_COST_MAP": "True"}
    env.pop("LITELLM_UI_PATH", None)
    env.pop("LITELLM_NON_ROOT", None)

    completed = subprocess.run(
        [sys.executable, "-c", probe], cwd=REPO_ROOT, env=env, capture_output=True, text=True, timeout=300
    )

    assert completed.returncode == 0, completed.stderr[-2000:]
    assert completed.stdout.strip().splitlines()[-1] == str(mounted)
