#!/usr/bin/env python3
"""Build the Chinese telegraph code table from Unicode Unihan.

Source: Unihan_OtherMappings.txt, property kMainlandTelegraph
Input:  Unihan.zip (downloaded by default, or --source local file)
Output: telegraph-code.json + NOTICE.txt in the target directory
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import sys
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

SOURCE_URL = "https://www.unicode.org/Public/UCD/latest/ucd/Unihan.zip"
LICENSE_URL = "https://www.unicode.org/license.txt"
KNOWN = {
    "中": "0022",
    "国": "0948",
    "岭": "1545",
    "南": "0589",
    "师": "1597",
    "范": "5400",
    "电": "7193",
    "码": "4316",
    "你": "0132",
    "好": "1170",
}
CODE_RE = re.compile(r"^\d{4}$")


def load_zip(source: str | None) -> tuple[bytes, str]:
    if source:
        data = Path(source).read_bytes()
        origin = str(Path(source).resolve())
    else:
        req = urllib.request.Request(SOURCE_URL, headers={"User-Agent": "luostratus.cn-build/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = resp.read()
        origin = SOURCE_URL
    return data, origin


def parse_entries(zip_bytes: bytes) -> list[tuple[str, str]]:
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
        raw = archive.read("Unihan_OtherMappings.txt").decode("utf-8")
    entries: list[tuple[str, str]] = []
    for line in raw.splitlines():
        parts = line.split("\t")
        if len(parts) < 3 or parts[1] != "kMainlandTelegraph":
            continue
        code = parts[2].strip()
        if not CODE_RE.fullmatch(code):
            raise ValueError(f"unexpected telegraph code {code!r}")
        cp = int(parts[0][2:], 16)
        entries.append((code, chr(cp)))
    entries.sort(key=lambda item: int(item[0]))
    codes = [code for code, _ in entries]
    chars = [ch for _, ch in entries]
    if len(entries) != 7078:
        raise ValueError(f"expected 7078 entries, got {len(entries)}")
    if len(set(codes)) != len(codes):
        raise ValueError("duplicate telegraph codes")
    if len(set(chars)) != len(chars):
        raise ValueError("duplicate characters")
    for ch, code in KNOWN.items():
        if (code, ch) not in entries:
            raise ValueError(f"known sample missing: {ch} -> {code}")
    return entries


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", help="local Unihan.zip path (default: download latest)")
    parser.add_argument("--out", default="static/tools/chinese-telegraph-code")
    args = parser.parse_args()

    zip_bytes, origin = load_zip(args.source)
    entries = parse_entries(zip_bytes)
    digest = hashlib.sha256(zip_bytes).hexdigest()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    payload = {
        "meta": {
            "source": "Unicode Unihan kMainlandTelegraph",
            "sourceUrl": origin,
            "license": "Unicode License V3",
            "licenseUrl": LICENSE_URL,
            "count": len(entries),
            "sha256": digest,
            "generated": date.today().isoformat(),
        },
        "entries": [[code, ch] for code, ch in entries],
    }
    json_path = out / "telegraph-code.json"
    json_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    notice = (
        "Chinese telegraph code data\n"
        "==============================\n"
        "Source: Unicode Unihan, property kMainlandTelegraph\n"
        f"Source archive: {origin}\n"
        f"Source SHA-256: {digest}\n"
        f"Entries: {len(entries)}\n"
        f"License: Unicode License V3 ({LICENSE_URL})\n"
        f"Generated: {date.today().isoformat()}\n\n"
        "The mapping is derived from the Unicode Character Database. "
        "See the Unicode Terms of Use for redistribution terms.\n"
    )
    (out / "NOTICE.txt").write_text(notice, encoding="utf-8")
    print(f"wrote {json_path} ({len(entries)} entries, sha256={digest[:16]}…)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
