"""Unpack one trusted operator-selected S3 version into a new directory."""

import json
import shutil
import sqlite3
import sys
import tarfile
from pathlib import Path


def restore(archive, destination):
    destination.mkdir(mode=0o700)
    (destination / "database").mkdir()
    (destination / "uploads").mkdir()
    with tarfile.open(archive, "r:") as tar:
        for member in tar:
            path = Path(member.name)
            upload = (
                len(path.parts) == 2
                and path.parts[0] == "uploads"
                and path.name != ".."
            )
            if not member.isfile() or not (
                upload or member.name in ("manifest.json", "database/data.db")
            ):
                raise ValueError("unexpected archive member")
            with (destination / path).open("xb") as output:
                shutil.copyfileobj(tar.extractfile(member), output)

    manifest = json.loads((destination / "manifest.json").read_text())
    db = sqlite3.connect(
        (destination / "database/data.db").resolve().as_uri() + "?mode=ro", uri=True
    )
    try:
        if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise ValueError("invalid database")
        for table in ("places", "directus_files", "directus_settings", "feature_flags"):
            if (
                db.execute("SELECT count(*) FROM " + table).fetchone()[0]
                != manifest[table]
            ):
                raise ValueError("wrong total for " + table)
        files = {p.name: p.stat().st_size for p in (destination / "uploads").iterdir()}
        if len(files) != manifest["upload_files"]:
            raise ValueError("wrong number of files")
        for name, size in db.execute(
            "SELECT filename_disk, filesize FROM directus_files"
        ):
            if name not in files or files[name] != int(size):
                raise ValueError("missing or damaged file")
    finally:
        db.close()
    return manifest


if __name__ == "__main__":
    print(json.dumps(restore(Path(sys.argv[1]), Path(sys.argv[2]))))
