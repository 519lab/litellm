"""Pin password/token helper behavior.

Symbols pinned here:
  - ``hash_token``
  - ``hash_password``
  - ``verify_password``
  - ``migrate_passwords_to_scrypt_async``
  - ``_hash_token_if_needed``
  - ``wrap_legacy_sha256_hash``
"""

from __future__ import annotations

import hashlib
from types import SimpleNamespace
from typing import List
from unittest.mock import AsyncMock, MagicMock

import pytest

from litellm.proxy.utils import (
    _hash_token_if_needed,
    hash_password,
    hash_token,
    migrate_passwords_to_scrypt_async,
    verify_password,
    wrap_legacy_sha256_hash,
)


def test_hash_token_returns_sha256_hex_of_input() -> None:
    token = "sk-abcDEF12345"
    result = hash_token(token)
    expected = hashlib.sha256(token.encode()).hexdigest()
    actual = {
        "len": len(result),
        "hex": all(c in "0123456789abcdef" for c in result),
        "hash": result,
        "matches_sha256": result == expected,
    }
    assert actual == {
        "len": 64,
        "hex": True,
        "hash": expected,
        "matches_sha256": True,
    }


def test_hash_token_empty_string_still_hashes() -> None:
    result = hash_token("")
    assert result == hashlib.sha256(b"").hexdigest()


def test_hash_token_raises_for_non_string() -> None:
    with pytest.raises(AttributeError):
        hash_token(None)  # type: ignore[arg-type]


def test_hash_password_uses_scrypt_prefix() -> None:
    h = hash_password("hunter2")
    fields = {
        "prefix": h[:7],
        "min_length": len(h) > 60,
        "verifies_self": verify_password("hunter2", h),
        "rejects_other": verify_password("hunter3", h),
    }
    assert fields == {
        "prefix": "scrypt:",
        "min_length": True,
        "verifies_self": True,
        "rejects_other": False,
    }


def test_hash_password_returns_distinct_hashes_per_call() -> None:
    a = hash_password("same-password")
    b = hash_password("same-password")
    assert a != b
    assert verify_password("same-password", a)
    assert verify_password("same-password", b)


def test_hash_password_error_for_non_string_raises() -> None:
    with pytest.raises(AttributeError):
        hash_password(None)  # type: ignore[arg-type]


def test_verify_password_sha256_legacy_path() -> None:
    plaintext = "legacy-pass"
    sha = hashlib.sha256(plaintext.encode()).hexdigest()
    wrapped = wrap_legacy_sha256_hash(sha)
    matrix = {
        "bare_sha256": verify_password(plaintext, sha),
        "correct": verify_password(plaintext, wrapped),
        "wrong": verify_password("other", wrapped),
        "non_hex_short": verify_password(plaintext, "not-hex"),
        "empty_stored": verify_password(plaintext, ""),
    }
    assert matrix == {
        "bare_sha256": False,
        "correct": True,
        "wrong": False,
        "non_hex_short": False,
        "empty_stored": False,
    }


def test_verify_password_scrypt_malformed_returns_false() -> None:
    assert verify_password("anything", "scrypt:not-base64") is False


def test_verify_password_unknown_format_returns_false() -> None:
    assert verify_password("x", "plaintext-not-supported") is False


def test_hash_token_if_needed_handles_sk_prefix() -> None:
    plain = "sk-secret-xyz"
    already_hashed = hashlib.sha256(plain.encode()).hexdigest()
    not_a_secret = "token-without-sk-prefix"
    actual = {
        "sk_input_is_hashed": _hash_token_if_needed(plain) == already_hashed,
        "non_sk_passthrough": _hash_token_if_needed(not_a_secret) == not_a_secret,
        "double_hash_stable": _hash_token_if_needed(already_hashed) == already_hashed,
    }
    assert actual == {
        "sk_input_is_hashed": True,
        "non_sk_passthrough": True,
        "double_hash_stable": True,
    }


def test_hash_token_if_needed_error_on_non_string() -> None:
    with pytest.raises(AttributeError):
        _hash_token_if_needed(None)  # type: ignore[arg-type]


# ---------------------------------------------------------------------------
# migrate_passwords_to_scrypt_async: scrypt and scrypt-wrapped rows are left
# alone, plaintext rows are hashed and legacy sha256 rows are wrapped in place.
# ---------------------------------------------------------------------------


def _make_user(user_id: str, password) -> SimpleNamespace:
    return SimpleNamespace(user_id=user_id, password=password)


@pytest.mark.asyncio
async def test_migrate_passwords_skips_when_no_plaintext() -> None:
    pc = MagicMock()
    pc.db = MagicMock()
    pc.db.litellm_usertable.find_many = AsyncMock(
        return_value=[
            _make_user("a", "scrypt:abc"),
            _make_user("b", "scrypt-sha256:abc"),
        ]
    )
    pc.db.litellm_usertable.update = AsyncMock()

    result = await migrate_passwords_to_scrypt_async(pc)
    outcome = {
        "message": result,
        "updates": pc.db.litellm_usertable.update.await_count,
        "find_called": pc.db.litellm_usertable.find_many.await_count,
        "fetch_filter": pc.db.litellm_usertable.find_many.await_args.kwargs["where"],
    }
    assert outcome == {
        "message": "No passwords to migrate",
        "updates": 0,
        "find_called": 1,
        "fetch_filter": {"password": {"not": None}},
    }


@pytest.mark.asyncio
async def test_migrate_passwords_hashes_plaintext_and_wraps_legacy_sha256_rows() -> None:
    pc = MagicMock()
    pc.db = MagicMock()
    users: List[SimpleNamespace] = [
        _make_user("plaintext-user-1", "plain-1"),
        _make_user("plaintext-user-2", "plain-2"),
        _make_user("scrypt-user", "scrypt:already"),
        _make_user(
            "sha-user",
            hashlib.sha256(b"alreadyhashed").hexdigest(),
        ),
        _make_user("null-pw", None),
    ]
    pc.db.litellm_usertable.find_many = AsyncMock(return_value=users)
    pc.db.litellm_usertable.update = AsyncMock()

    result = await migrate_passwords_to_scrypt_async(pc)

    updated_user_ids = sorted(
        call.kwargs["where"]["user_id"]
        for call in pc.db.litellm_usertable.update.await_args_list
    )
    written = {
        call.kwargs["where"]["user_id"]: call.kwargs["data"]["password"]
        for call in pc.db.litellm_usertable.update.await_args_list
    }
    outcome = {
        "message": result,
        "update_count": pc.db.litellm_usertable.update.await_count,
        "updated_ids": updated_user_ids,
        "plaintext_verifies": verify_password("plain-1", written["plaintext-user-1"]),
        "legacy_prefix": written["sha-user"].split(":", 1)[0],
        "legacy_verifies": verify_password("alreadyhashed", written["sha-user"]),
        "legacy_hex_at_rest": hashlib.sha256(b"alreadyhashed").hexdigest() in written["sha-user"],
    }
    assert outcome == {
        "message": "Migrated 3 passwords to scrypt",
        "update_count": 3,
        "updated_ids": ["plaintext-user-1", "plaintext-user-2", "sha-user"],
        "plaintext_verifies": True,
        "legacy_prefix": "scrypt-sha256",
        "legacy_verifies": True,
        "legacy_hex_at_rest": False,
    }


@pytest.mark.asyncio
async def test_migrate_passwords_raises_on_db_failure() -> None:
    pc = MagicMock()
    pc.db = MagicMock()
    pc.db.litellm_usertable.find_many = AsyncMock(
        side_effect=RuntimeError("db unavailable")
    )
    with pytest.raises(RuntimeError, match="db unavailable"):
        await migrate_passwords_to_scrypt_async(pc)
