from __future__ import annotations

import os
import shutil
from dataclasses import dataclass

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from litellm._logging import verbose_proxy_logger

LITELLM_ASSET_PREFIX = "/litellm-asset-prefix"


@dataclass(frozen=True, slots=True)
class AdminUiMounted:
    ui_path: str


@dataclass(frozen=True, slots=True)
class AdminUiDisabled:
    pass


@dataclass(frozen=True, slots=True)
class AdminUiBundleMissing:
    ui_path: str


AdminUiMount = AdminUiMounted | AdminUiDisabled | AdminUiBundleMissing


def _dir_has_content(path: str) -> bool:
    try:
        return os.path.isdir(path) and any(os.scandir(path))
    except FileNotFoundError:
        return False


def _validate_ui_directory(ui_path: str) -> bool:
    """
    Verify UI directory has minimum required structure.

    Checks for:
    - Directory exists
    - Has index.html (main entry point)
    - Has _next directory (Next.js assets)

    Returns True if UI directory appears valid and servable.
    """
    if not os.path.isdir(ui_path):
        return False

    # Must have main index.html
    if not os.path.exists(os.path.join(ui_path, "index.html")):
        return False

    # Must have _next directory with Next.js assets
    next_dir = os.path.join(ui_path, "_next")
    if not os.path.isdir(next_dir):
        return False

    return True


def _is_ui_pre_restructured(ui_dir: str) -> bool:
    """
    Detect if UI directory is already pre-restructured and ready to serve.

    Returns True if:
    1. Marker file .litellm_ui_ready exists (created by Dockerfile), OR
    2. Restructuring pattern detected (subdirectories with index.html inside)

    This allows skipping copy/restructure operations on read-only filesystems.
    """
    if not os.path.isdir(ui_dir):
        return False

    # Primary signal: marker file created by Dockerfile
    marker_file = os.path.join(ui_dir, ".litellm_ui_ready")
    if os.path.exists(marker_file):
        verbose_proxy_logger.debug(f"Found UI ready marker: {marker_file}")
        return True

    # Fallback signal: Detect restructuring pattern
    # After restructuring, routes exist as directories with index.html inside
    # (e.g., login/index.html instead of login.html)
    # Check for main index.html first (basic UI structure requirement)
    if not os.path.exists(os.path.join(ui_dir, "index.html")):
        return False

    # Look for ANY subdirectory with index.html (proves restructuring happened)
    # Ignore directories starting with _ (Next.js internals like _next)
    try:
        for entry in os.scandir(ui_dir):
            if entry.is_dir() and not entry.name.startswith("_"):
                index_path = os.path.join(entry.path, "index.html")
                if os.path.exists(index_path):
                    # Found at least one restructured route - this proves the pattern
                    verbose_proxy_logger.debug(f"Detected restructured UI via pattern: found {entry.name}/index.html")
                    return True
    except (PermissionError, OSError) as e:
        verbose_proxy_logger.debug(f"Could not scan {ui_dir} for restructuring detection: {e}")
        return False

    # No restructured routes found
    return False


def _try_populate_ui_directory(source_path: str, target_path: str) -> tuple[bool, str]:
    """
    Attempt to populate target UI directory from source.

    Returns: (success: bool, error_message: str)
    """
    try:
        os.makedirs(target_path, exist_ok=True)
        if not _dir_has_content(target_path) and _dir_has_content(source_path):
            shutil.copytree(
                source_path,
                target_path,
                dirs_exist_ok=True,
            )
            verbose_proxy_logger.info(f"Successfully populated UI at {target_path}")
            return True, ""
        else:
            return False, "Source or target directory state invalid"
    except (PermissionError, OSError) as e:
        return False, str(e)


def _restructure_ui_html_files(ui_root: str) -> None:
    """Ensure each exported HTML route is available as <route>/index.html."""

    for current_root, _, files in os.walk(ui_root):
        rel_root = os.path.relpath(current_root, ui_root)
        first_segment = "" if rel_root == "." else rel_root.split(os.sep)[0]

        # Ignore Next.js asset directories
        if first_segment in {"_next", "litellm-asset-prefix"}:
            continue

        for filename in files:
            if not filename.endswith(".html") or filename == "index.html":
                continue

            file_path = os.path.join(current_root, filename)
            target_dir = os.path.splitext(file_path)[0]
            target_path = os.path.join(target_dir, "index.html")

            os.makedirs(target_dir, exist_ok=True)
            try:
                os.replace(file_path, target_path)
            except FileNotFoundError:
                # Another process may have already moved this file.
                continue


def _select_ui_path(packaged_ui_path: str) -> str:
    # Use a writable runtime UI directory whenever possible.
    # This prevents mutating the packaged UI directory (e.g. site-packages or the repo checkout)
    # and ensures extensionless routes like /ui/login work via <route>/index.html.
    is_non_root = os.getenv("LITELLM_NON_ROOT", "").lower() == "true"

    # Determine runtime UI path
    # Priority: LITELLM_UI_PATH env var > default path based on is_non_root
    if is_non_root:
        default_runtime_ui_path = "/var/lib/litellm/ui"
    else:
        default_runtime_ui_path = packaged_ui_path

    runtime_ui_path = os.getenv("LITELLM_UI_PATH", default_runtime_ui_path)

    # Decision tree for UI path selection:
    # 1. If runtime path == packaged path: use packaged UI directly
    # 2. If runtime UI exists and is pre-restructured: use it
    # 3. If runtime UI exists but not restructured: use it (will restructure later)
    # 4. If runtime UI missing: try to populate from packaged UI
    #    4a. If population succeeds: use runtime UI
    #    4b. If population fails: fall back to packaged UI

    should_use_runtime_path = runtime_ui_path != packaged_ui_path

    if should_use_runtime_path:
        is_pre_restructured = _is_ui_pre_restructured(runtime_ui_path)
        has_content = _dir_has_content(runtime_ui_path)

        # Case 2: Runtime UI exists and is ready
        if has_content and is_pre_restructured:
            verbose_proxy_logger.info(f"Using pre-restructured UI at {runtime_ui_path}")
            ui_path = runtime_ui_path

        # Case 3: Runtime UI exists but needs restructuring
        elif has_content and not is_pre_restructured:
            verbose_proxy_logger.warning(
                f"UI at {runtime_ui_path} has content but is not properly restructured. "
                f"Will attempt to restructure in place."
            )
            ui_path = runtime_ui_path

        # Case 4: Runtime UI missing - try to populate
        else:
            verbose_proxy_logger.info(f"UI not found at {runtime_ui_path}. Attempting to populate from packaged UI.")

            success, error = _try_populate_ui_directory(packaged_ui_path, runtime_ui_path)

            if success:
                # Case 4a: Population succeeded
                ui_path = runtime_ui_path
            else:
                # Case 4b: Population failed - fall back to packaged UI
                verbose_proxy_logger.warning(
                    f"Failed to populate UI at {runtime_ui_path}: {error}. "
                    f"Falling back to packaged UI at {packaged_ui_path}. "
                    f"For read-only deployments, pre-build UI in Dockerfile "
                    f"or set LITELLM_UI_PATH to a writable emptyDir volume."
                )
                ui_path = packaged_ui_path
    else:
        # Case 1: Using packaged UI directly (local development)
        verbose_proxy_logger.info(f"Using packaged UI directory: {packaged_ui_path}")
        ui_path = packaged_ui_path
    return ui_path


def _apply_server_root_path(ui_path: str, server_root_path: str | None) -> None:
    if server_root_path and server_root_path != "/":
        # Check if UI path is writable
        is_writable = os.access(ui_path, os.W_OK)

        if not is_writable:
            verbose_proxy_logger.warning(
                f"Cannot apply server_root_path replacements to UI at {ui_path}: "
                f"path is not writable. Ensure server_root_path is '/' or pre-process "
                f"UI files in Dockerfile with custom server_root_path."
            )
        else:
            # Iterate through files in the UI directory
            for root, dirs, files in os.walk(ui_path):
                for filename in files:
                    file_path = os.path.join(root, filename)
                    # Skip binary files and files that don't need path replacement
                    if filename.endswith(
                        (
                            ".png",
                            ".jpg",
                            ".jpeg",
                            ".gif",
                            ".ico",
                            ".woff",
                            ".woff2",
                            ".ttf",
                            ".eot",
                        )
                    ):
                        continue
                    try:
                        with open(file_path, "r", encoding="utf-8") as f:
                            content = f.read()

                        # Replace the asset prefix with the server root path
                        modified_content = content.replace(
                            LITELLM_ASSET_PREFIX,
                            f"{server_root_path}",
                        )

                        # Replace the /.well-known/litellm-ui-config with the server root path
                        modified_content = modified_content.replace(
                            "/litellm/.well-known/litellm-ui-config",
                            f"{server_root_path}/.well-known/litellm-ui-config",
                        )

                        with open(file_path, "w", encoding="utf-8") as f:
                            f.write(modified_content)
                    except (UnicodeDecodeError, PermissionError, OSError):
                        # Skip binary files or files we can't write to
                        continue


def _restructure_if_needed(ui_path: str) -> None:
    # Handle HTML file restructuring
    # Only restructure if:
    # 1. UI is not already pre-restructured
    # 2. Filesystem is writable
    try:
        is_pre_restructured = _is_ui_pre_restructured(ui_path)
        is_writable = os.access(ui_path, os.W_OK)

        if is_pre_restructured:
            verbose_proxy_logger.info(f"Skipping UI restructuring: {ui_path} is already pre-restructured")
        elif not is_writable:
            verbose_proxy_logger.warning(
                f"Cannot restructure UI at {ui_path}: path is not writable. "
                f"UI may not work correctly for extensionless routes. "
                f"Pre-build and restructure UI in Dockerfile for read-only deployments."
            )
        else:
            _restructure_ui_html_files(ui_path)
            verbose_proxy_logger.info(f"Restructured UI directory: {ui_path}")
    except PermissionError as e:
        verbose_proxy_logger.exception(f"Permission error while restructuring UI directory {ui_path}: {e}")
    except Exception as e:
        verbose_proxy_logger.exception(f"Error while restructuring UI directory {ui_path}: {e}")


def mount_admin_ui(app: FastAPI, packaged_ui_path: str, server_root_path: str | None, disabled: bool) -> AdminUiMount:
    if disabled:
        verbose_proxy_logger.info("DISABLE_ADMIN_UI is set; the Admin UI is not mounted at /ui")
        return AdminUiDisabled()

    ui_path = _select_ui_path(packaged_ui_path)
    if not _validate_ui_directory(ui_path):
        verbose_proxy_logger.error(
            f"Admin UI bundle at {ui_path} is missing or incomplete; /ui is not mounted. "
            f"Set DISABLE_ADMIN_UI=true when running without the UI."
        )
        return AdminUiBundleMissing(ui_path=ui_path)

    _apply_server_root_path(ui_path, server_root_path)
    app.mount("/_next", StaticFiles(directory=os.path.join(ui_path, "_next")), name="next_static")
    app.mount(
        f"{LITELLM_ASSET_PREFIX}/_next",
        StaticFiles(directory=os.path.join(ui_path, "_next")),
        name="next_static",
    )
    app.mount("/ui", StaticFiles(directory=ui_path, html=True), name="ui")
    _restructure_if_needed(ui_path)
    return AdminUiMounted(ui_path=ui_path)
