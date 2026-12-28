"""Run on the CMS host via SSM. Only a complete archive reaches S3."""

import base64
import datetime
import hashlib
import json
import os
import shutil
import sqlite3
import stat
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path

ROOT = Path("/var/lib/directus")


def fingerprint(path):
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode):
        raise ValueError("unexpected upload type")
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns, info.st_ctime_ns


def capture(root, work):
    uploads = root / "uploads"
    # Bound the DB snapshot with file observations. Even a same-name,
    # same-size replacement during capture invalidates the affected pair.
    before = {p.name: fingerprint(p) for p in uploads.iterdir()}
    database = work / "data.db"
    source = sqlite3.connect(
        (root / "database/data.db").as_uri() + "?mode=ro", uri=True
    )
    copy = sqlite3.connect(database)
    try:
        # Staging shares the root disk with Docker and the SSM agent.
        pages = source.execute("PRAGMA page_count").fetchone()[0]
        size = source.execute("PRAGMA page_size").fetchone()[0]
        estimate = 2 * pages * size + sum(info[2] + 4096 for info in before.values())
        if shutil.disk_usage(work).free < estimate + 512 * 1024**2:
            raise ValueError("insufficient staging space")
        source.backup(copy)
        if copy.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise ValueError("database integrity check failed")
        if copy.execute("PRAGMA foreign_key_check").fetchone():
            raise ValueError("broken database reference")
        files = copy.execute(
            "SELECT storage, filename_disk, filesize FROM directus_files"
        ).fetchall()
        counts = {
            table: copy.execute("SELECT count(*) FROM " + table).fetchone()[0]
            for table in (
                "places",
                "directus_files",
                "directus_settings",
                "feature_flags",
            )
        }
    finally:
        copy.close()
        source.close()

    for storage, name, size in files:
        if storage != "local" or name not in before or before[name][2] != int(size):
            raise ValueError("missing or inconsistent upload")

    manifest = dict(
        counts,
        captured=datetime.datetime.now(datetime.timezone.utc).isoformat(),
        upload_files=len(before),
    )
    (work / "manifest.json").write_text(json.dumps(manifest))
    archive = work / "directus.tar"
    with tarfile.open(archive, "w", dereference=True) as tar:
        tar.add(database, "database/data.db")
        tar.add(work / "manifest.json", "manifest.json")
        for name, original in before.items():
            path = uploads / name
            if fingerprint(path) != original:
                raise ValueError("upload changed before copying")
            with open(
                path, "rb", opener=lambda p, flags: os.open(p, flags | os.O_NOFOLLOW)
            ) as f:
                tar.addfile(tar.gettarinfo(fileobj=f, arcname="uploads/" + name), f)
            if fingerprint(path) != original:
                raise ValueError("upload changed during copying")
    return archive, manifest


def upload(archive, bucket, key):
    digest = hashlib.sha256()
    with archive.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    response = subprocess.check_output(
        [
            "aws",
            "s3api",
            "put-object",
            "--region",
            "ca-central-1",
            "--bucket",
            bucket,
            "--key",
            key,
            "--body",
            str(archive),
            "--checksum-sha256",
            base64.b64encode(digest.digest()).decode(),
            "--output",
            "json",
        ],
        timeout=600,
    )
    version = json.loads(response).get("VersionId")
    if not version or version == "null":
        raise ValueError("bucket versioning unavailable")
    return version


def run(bucket, key):
    for attempt in range(1, 4):
        try:
            with tempfile.TemporaryDirectory(
                prefix="directus-", dir="/var/tmp"
            ) as directory:
                archive, manifest = capture(ROOT, Path(directory))
                version = upload(archive, bucket, key)
                print(json.dumps(dict(manifest, version=version)))
                return
        except (
            OSError,
            sqlite3.Error,
            ValueError,
            TypeError,
            subprocess.SubprocessError,
        ) as error:
            print(
                "Backup attempt",
                attempt,
                "failed:",
                str(error) if type(error) is ValueError else type(error).__name__,
                file=sys.stderr,
            )
            if attempt < 3:
                time.sleep(30)
    sys.exit(
        "No verified backup produced. Check S3 version history for prior recovery points."
    )


if __name__ == "__main__":
    run(*sys.argv[1:])
