"""JSON for the proxy's request and response bodies.

Parsing is strict on purpose: the body is untrusted and authorization reads it, so NaN, invalid
UTF-8, byte order marks and lone surrogates are refused, which the json module would accept.
"""

import json
from typing import Any

from fastapi.responses import JSONResponse
from pydantic_core import from_json, to_json


def json_loads(data: str | bytes) -> Any:  # any-ok: untyped JSON, validated by the caller
    try:
        # No key cache: it outlives the request, so one request's keys must not reach another's.
        return from_json(data, allow_inf_nan=False, cache_strings=False)
    except ValueError as e:
        error = json.JSONDecodeError(str(e), "", 0)
        error.args = (str(e),)  # str(e) already names the line and column
        raise error from None


def json_dumps(value: object) -> bytes:
    return to_json(value, inf_nan_mode="null")


class PydanticJSONResponse(JSONResponse):
    """JSONResponse fails on NaN; this writes null."""

    def render(self, content: object) -> bytes:
        return json_dumps(content)
