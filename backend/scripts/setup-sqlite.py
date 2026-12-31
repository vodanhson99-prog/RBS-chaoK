#!/usr/bin/env python3
"""Fetch and verify the pinned SQLite amalgamation into vendor/sqlite/."""

import hashlib
import pathlib
import shutil
import sys
import tempfile
import urllib.request
import zipfile

URL = "https://www.sqlite.org/2026/sqlite-amalgamation-3550000.zip"
ZIP_SHA256 = "c3408626159420e3096ff78825648787eb92e3e1250ecbae1ea096cfeb1fd782"
SQLITE_C_SHA3_256 = "0ec0baba5c3f7d2a1b50193495f90d4336bf218d7d10ee29af0c7dedf16d3156"
AMALGAMATION = "sqlite-amalgamation-3550000"
FILES = ("sqlite3.c", "sqlite3.h")


def digest(path: pathlib.Path, algorithm: str) -> str:
    h = hashlib.new(algorithm)
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    root = pathlib.Path(__file__).resolve().parent.parent
    dest = root / "vendor" / "sqlite"
    with tempfile.TemporaryDirectory(prefix="sqlite-fetch-") as tmp:
        tmp_path = pathlib.Path(tmp)
        archive = tmp_path / "sqlite.zip"
        source = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
        if source is None:
            urllib.request.urlretrieve(URL, archive)
        else:
            shutil.copyfile(source, archive)
        got_zip = digest(archive, "sha256")
        if got_zip != ZIP_SHA256:
            print(f"SQLite archive SHA-256 mismatch: {got_zip}", file=sys.stderr)
            return 1
        with zipfile.ZipFile(archive) as z:
            for name in FILES:
                member = f"{AMALGAMATION}/{name}"
                with z.open(member) as src, (tmp_path / name).open("wb") as out:
                    shutil.copyfileobj(src, out)
        got_c = digest(tmp_path / "sqlite3.c", "sha3_256")
        if got_c != SQLITE_C_SHA3_256:
            print(f"sqlite3.c SHA3-256 mismatch: {got_c}", file=sys.stderr)
            return 1
        dest.mkdir(parents=True, exist_ok=True)
        for name in FILES:
            shutil.copyfile(tmp_path / name, dest / name)
    print(f"SQLite 3.55.0 ready at {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
