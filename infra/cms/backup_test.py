import base64
import datetime
import hashlib
import json
import sqlite3
import tarfile
import tempfile
import unittest
from contextlib import nullcontext
from pathlib import Path
from unittest.mock import Mock, patch

import backup
from restore import restore
from retention import expire


class BackupTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        (self.root / "database").mkdir()
        (self.root / "uploads").mkdir()
        self.photo = self.root / "uploads/photo.jpg"
        self.photo.write_bytes(b"fall")
        db = sqlite3.connect(self.root / "database/data.db")
        db.executescript("""
            CREATE TABLE places(id TEXT);
            INSERT INTO places VALUES ('verger');
            CREATE TABLE directus_settings(project_name TEXT);
            INSERT INTO directus_settings VALUES ('Detour');
            CREATE TABLE feature_flags(name TEXT);
            CREATE TABLE directus_files(storage TEXT, filename_disk TEXT, filesize INTEGER);
            INSERT INTO directus_files VALUES ('local', 'photo.jpg', 4);
        """)
        db.close()

    def test_rehearsal_uses_only_the_archive(self):
        archive, baseline = backup.capture(self.root, self.root)
        self.photo.unlink()
        (self.root / "database/data.db").unlink()
        dest = self.root / "new"
        self.assertEqual(restore(archive, dest), baseline)
        self.assertEqual((dest / "uploads/photo.jpg").read_bytes(), b"fall")

    def test_reject_invalid_recovery_points(self):
        _, baseline = backup.capture(self.root, self.root)
        for error, upload, places, content in [
            ("missing or damaged file", "uploads/photo.jpg", 1, b"bad"),
            ("wrong number of files", None, 1, None),
            ("wrong total for places", "uploads/photo.jpg", 2, b"fall"),
            ("unexpected archive member", "../escape.jpg", 1, b"fall"),
        ]:
            with self.subTest(error=error):
                work = self.root / error
                work.mkdir(parents=True)
                manifest = work / "manifest.json"
                manifest.write_text(json.dumps(dict(baseline, places=places)))
                archive = work / "invalid.tar"
                with tarfile.open(archive, "w") as tar:
                    tar.add(self.root / "data.db", "database/data.db")
                    tar.add(manifest, "manifest.json")
                    if upload:
                        self.photo.write_bytes(content)
                        tar.add(self.photo, upload)
                with self.assertRaisesRegex(ValueError, error):
                    restore(archive, work / "restore")
                self.assertFalse((work / "escape.jpg").exists())

    def test_protect_space_for_the_running_cms(self):
        with (
            patch("shutil.disk_usage", return_value=Mock(free=1024)),
            self.assertRaisesRegex(ValueError, "staging space"),
        ):
            backup.capture(self.root, self.root)

    def test_missing_photo_is_rejected(self):
        self.photo.unlink()
        with self.assertRaises(ValueError):
            backup.capture(self.root, self.root)

    def test_same_size_replacement_during_capture(self):
        original = backup.fingerprint

        def replace(path):
            observed = original(path)
            new = self.root / "replacement"
            new.write_bytes(b"snow")
            new.replace(path)
            return observed

        with (
            patch.object(backup, "fingerprint", replace),
            self.assertRaises(ValueError),
        ):
            backup.capture(self.root, self.root)

    def test_upload_supplies_checksum_and_requires_version(self):
        archive, _ = backup.capture(self.root, self.root)
        with patch(
            "subprocess.check_output", return_value=b'{"VersionId":"tuesday"}'
        ) as put:
            self.assertEqual(
                backup.upload(archive, "bucket", "directus.tar"), "tuesday"
            )
            args = put.call_args.args[0]
            checksum = base64.b64encode(
                hashlib.sha256(archive.read_bytes()).digest()
            ).decode()
            self.assertEqual(args[args.index("--checksum-sha256") + 1], checksum)
            put.return_value = b"{}"
            with self.assertRaises(ValueError):
                backup.upload(archive, "bucket", "directus.tar")

    def test_retry_without_publishing_partial_copies(self):
        with (
            patch.object(
                backup, "capture", side_effect=ValueError("test failure")
            ) as capture,
            patch.object(backup, "upload") as upload,
            patch("time.sleep"),
            patch.object(
                backup.tempfile,
                "TemporaryDirectory",
                return_value=nullcontext(self.root),
            ),
            self.assertRaises(SystemExit),
        ):
            backup.run("bucket", "directus.tar")
        self.assertEqual(capture.call_count, 3)
        upload.assert_not_called()


class RetentionTest(unittest.TestCase):
    def expire_versions(self, ages):
        now = datetime.datetime.now(datetime.timezone.utc)
        s3 = Mock()
        versions = [
            {
                "Key": "directus.tar",
                "VersionId": str(age),
                "IsLatest": i == 0,
                "LastModified": now - datetime.timedelta(days=age),
            }
            for i, age in enumerate(ages)
        ]
        s3.get_paginator.return_value.paginate.return_value = [
            {"Versions": versions[:1]},
            {"Versions": versions[1:]},
        ]
        expire(s3, "bucket", "directus.tar", now)
        return [c.kwargs["VersionId"] for c in s3.delete_object.call_args_list]

    def test_outage_then_recovery(self):
        self.assertEqual(self.expire_versions([17, 18]), ["18"])
        self.assertEqual(self.expire_versions([0, 13, 14, 17]), ["14", "17"])

    def test_no_usable_version(self):
        with self.assertRaises(RuntimeError):
            self.expire_versions([])


if __name__ == "__main__":
    unittest.main()
