"""SSM Automation. Age from creation, even after missed backup nights."""

from datetime import datetime, timedelta, timezone


def expire(s3, bucket, key, now):
    cutoff = now - timedelta(days=14)
    pages = s3.get_paginator("list_object_versions").paginate(Bucket=bucket, Prefix=key)
    versions = [
        v for page in pages for v in page.get("Versions", []) if v["Key"] == key
    ]
    if not any(v["IsLatest"] and v["VersionId"] != "null" for v in versions):
        raise RuntimeError(
            "No current versioned Directus backup. Retaining all versions."
        )
    expired = 0
    for version in versions:
        if not version["IsLatest"] and version["LastModified"] <= cutoff:
            s3.delete_object(Bucket=bucket, Key=key, VersionId=version["VersionId"])
            expired += 1
    return {"expired": expired, "retained": len(versions) - expired}


def handler(events, context):
    import boto3

    return expire(
        boto3.client("s3"), events["bucket"], events["key"], datetime.now(timezone.utc)
    )
