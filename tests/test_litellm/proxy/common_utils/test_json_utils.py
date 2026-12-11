import json
import tomllib
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from litellm.proxy.common_utils.json_utils import PydanticJSONResponse, json_dumps, json_loads

REPO_ROOT = Path(__file__).parents[4]


@pytest.mark.parametrize("data", [b'{"a": ["\xc3\xa9", 1, 2.5, null, true]}', '{"a": ["é", 1, 2.5, null, true]}'])
def test_json_loads_accepts_bytes_and_str(data):
    assert json_loads(data) == {"a": ["é", 1, 2.5, None, True]}


@pytest.mark.parametrize(
    "data",
    [
        pytest.param(b'{"a": NaN}', id="nan"),
        pytest.param(b'{"a": "\xff"}', id="invalid-utf8"),
        pytest.param(b'\xef\xbb\xbf{"a": 1}', id="byte-order-mark"),
        pytest.param('{"a": 1}'.encode("utf-16"), id="utf16"),
        pytest.param(b'{"a": "\\ud83d"}', id="lone-surrogate"),
        pytest.param(b"[" * 100_000, id="deep-nesting"),
        pytest.param(b"9" * 5000, id="huge-integer"),
        pytest.param(b'{"a": 1}x', id="trailing-data"),
        pytest.param(b"", id="empty"),
    ],
)
def test_json_loads_refuses_malformed_input_as_a_decode_error(data):
    with pytest.raises(json.JSONDecodeError):
        json_loads(data)


def test_json_loads_error_names_the_position_once():
    with pytest.raises(json.JSONDecodeError) as exc_info:
        json_loads(b'{"a": }')
    assert str(exc_info.value) == "expected value at line 1 column 7"


def test_json_dumps_is_compact_utf8_with_null_for_nan():
    assert json_dumps({"a": ["é", float("nan")]}) == '{"a":["é",null]}'.encode()


def test_pydantic_json_response_writes_null_for_nan():
    app = FastAPI()
    app.get("/", response_class=PydanticJSONResponse)(lambda: {"score": float("nan")})
    response = TestClient(app).get("/")
    assert response.headers["content-type"] == "application/json"
    assert response.content == b'{"score":null}'


def test_orjson_is_in_no_shipped_dependency():
    """orjson has unpatched vulnerabilities reachable from request bodies (CVE-2026-111182, CVE-2026-120506)."""
    packages = {}
    for package in tomllib.loads((REPO_ROOT / "uv.lock").read_text())["package"]:
        extras = package.get("optional-dependencies", {}).values()
        names = {d["name"] for group in (package.get("dependencies", []), *extras) for d in group}
        packages[package["name"]] = packages.get(package["name"], set()) | names

    shipped, queue = set(), ["litellm"]
    while queue:
        name = queue.pop()
        if name not in shipped:
            shipped.add(name)
            queue.extend(packages[name])

    assert "fastapi" in shipped
    assert "orjson" not in shipped
