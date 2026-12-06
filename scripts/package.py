from __future__ import annotations

import hashlib
import json
import re
import zipfile
from pathlib import Path

PLUGIN_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = PLUGIN_DIR / "dist"

VALID_PLUGIN_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{1,63}$")
VALID_CATEGORY_CODES = {"ui", "i18n", "monitor", "docs", "fun", "utility"}
GENERIC_RUNTIMES = {
    "node",
    "node.exe",
    "python",
    "python.exe",
    "pythonw",
    "powershell",
    "pwsh",
    "cmd",
    "wscript",
}

INCLUDE_ROOT_FILES = {
    "agy-dock-entry.mjs",
    "agy-plugin.json",
    "package.json",
    "settings.html",
    "LICENSE",
    "README.md",
}

INCLUDE_HUB_FILES = {
    "conflict_detector.mjs",
    "i18n_dict.mjs",
    "im_bridge.mjs",
    "injector.mjs",
    "loopback_fetch.mjs",
    "office_preview.mjs",
    "path_utils.mjs",
    "qr_svg.mjs",
    "server.mjs",
    "settings.mjs",
    "telemetry.mjs",
    "ui_html.mjs",
    "ui_script.mjs",
}

INCLUDE_ASSETS = {"logo.svg", "wallpapers/cyberpunk-neon-city.jpg"}


def verify_zip(zip_path: Path) -> dict[str, object]:
    with zipfile.ZipFile(zip_path, "r") as zf:
        corrupted = zf.testzip()
        if corrupted is not None:
            raise ValueError(f"Corrupted ZIP entry {corrupted!r}")
        names = zf.namelist()
        for required in (
            "agy-plugin.json",
            "package.json",
            "agy-dock-entry.mjs",
            "settings.html",
            "LICENSE",
            "assets/wallpapers/cyberpunk-neon-city.jpg",
            "sidecars/beautify_hub/conflict_detector.mjs",
        ):
            if required not in names:
                raise ValueError(f"Missing {required} at archive root")
        for name in names:
            if name.startswith("/") or name.startswith("\\") or ":" in name:
                raise ValueError(f"Unsafe path {name!r}")
            parts = [p for p in name.replace("\\", "/").split("/") if p]
            if ".." in parts:
                raise ValueError(f"Path traversal entry {name!r}")
        manifest = json.loads(zf.read("agy-plugin.json").decode("utf-8"))
        if manifest.get("schemaVersion") != 1:
            raise ValueError(f"Invalid schemaVersion: {manifest.get('schemaVersion')!r}")
        if not VALID_PLUGIN_ID_RE.match(str(manifest.get("id") or "")):
            raise ValueError(f"Invalid id: {manifest.get('id')!r}")
        if manifest.get("hasSettings") is not True:
            raise ValueError(f"Expected hasSettings=True, got {manifest.get('hasSettings')!r}")
        if manifest.get("settingsEntry") != "settings.html":
            raise ValueError(f"Invalid settingsEntry: {manifest.get('settingsEntry')!r}")
        pm = str(manifest.get("processMatch") or "").strip()
        if not pm or pm.lower() in GENERIC_RUNTIMES:
            raise ValueError(f"Invalid processMatch: {pm!r}")
        cats = manifest.get("categories")
        if not isinstance(cats, list) or not cats or not all(isinstance(c, str) and c in VALID_CATEGORY_CODES for c in cats):
            raise ValueError(f"Invalid categories in agy-plugin.json: {cats!r}")
        for forbidden in ("sidecars/beautify_hub/updater.mjs", "sidecars/beautify_hub/proxy_bridge.mjs", "sidecars/beautify_hub/setup_notun.mjs", "sidecars/beautify_hub/sidecar.json", "sidecars/beautify_hub/ext_subagent.mjs", "hooks.json", "mcp_config.json"):
            if forbidden in names:
                raise ValueError(f"Forbidden standalone file {forbidden!r} found in archive")

    sha256 = hashlib.sha256(zip_path.read_bytes()).hexdigest()
    return {
        "path": str(zip_path),
        "files": len(names),
        "size": zip_path.stat().st_size,
        "sha256": sha256,
        "version": manifest.get("version"),
    }


def main() -> int:
    pkg = json.loads((PLUGIN_DIR / "package.json").read_text(encoding="utf-8"))
    manifest = json.loads((PLUGIN_DIR / "agy-plugin.json").read_text(encoding="utf-8"))

    plugin_id = str(manifest["id"]).strip()
    version = str(pkg["version"]).strip()
    if str(manifest.get("version") or "").strip() != version:
        raise ValueError(f"Version mismatch: package.json={version} vs agy-plugin.json={manifest.get('version')}")

    DIST_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = DIST_DIR / f"{plugin_id}-v{version}.zip"
    tmp_path = DIST_DIR / f".{zip_path.name}.tmp"

    for stale in DIST_DIR.glob(f"{plugin_id}*.zip"):
        if stale != zip_path:
            stale.unlink(missing_ok=True)

    files_to_pack: list[Path] = []
    for fname in sorted(INCLUDE_ROOT_FILES):
        p = PLUGIN_DIR / fname
        if not p.is_file():
            raise FileNotFoundError(f"Missing required root file: {p}")
        files_to_pack.append(p)

    for fname in sorted(INCLUDE_HUB_FILES):
        p = PLUGIN_DIR / "sidecars" / "beautify_hub" / fname
        if not p.is_file():
            raise FileNotFoundError(f"Missing required hub module: {p}")
        files_to_pack.append(p)

    for fname in sorted(INCLUDE_ASSETS):
        p = PLUGIN_DIR / "assets" / fname
        if p.is_file():
            files_to_pack.append(p)

    try:
        with zipfile.ZipFile(tmp_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            for item in files_to_pack:
                arcname = item.relative_to(PLUGIN_DIR).as_posix()
                zf.write(item, arcname)
        tmp_path.replace(zip_path)
    finally:
        tmp_path.unlink(missing_ok=True)

    info = verify_zip(zip_path)
    print(f"[OK] {zip_path.name} | v{info['version']} | files={info['files']} | size={info['size']} | sha256={info['sha256']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
