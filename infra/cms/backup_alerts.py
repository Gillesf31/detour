"""Daily SSM Automation, independent of the Directus host."""

from datetime import datetime, timezone


def snapshot_ready(ec2, config, deadline):
    pages = ec2.get_paginator("describe_snapshots").paginate(
        OwnerIds=["self"],
        Filters=[
            {"Name": "volume-id", "Values": [config["volume"]]},
            {"Name": "tag:aws:dlm:lifecycle-policy-id", "Values": [config["policy"]]},
        ],
    )
    return any(
        snapshot["State"] == "completed"
        and deadline.replace(hour=5) <= snapshot["StartTime"] <= deadline
        and snapshot["CompletionTime"] <= deadline
        for page in pages
        for snapshot in page.get("Snapshots", [])
    )


def archive_ready(s3, config, deadline):
    pages = s3.get_paginator("list_object_versions").paginate(
        Bucket=config["bucket"], Prefix=config["key"]
    )
    return any(
        version["Key"] == config["key"]
        and version["VersionId"] != "null"
        and version["Size"] > 0
        and deadline.replace(hour=7) <= version["LastModified"] <= deadline
        for page in pages
        for version in page.get("Versions", [])
    )


def check_backups(s3, ec2, sns, config, now):
    deadline = now.replace(hour=9, minute=0, second=0, microsecond=0)
    if now < deadline:
        return {"skipped": "Backups are not due yet"}
    problems = []
    for name, check, client in [
        ("EBS disk snapshot", snapshot_ready, ec2),
        ("S3 database and uploads archive", archive_ready, s3),
    ]:
        try:
            if not check(client, config, deadline):
                problems.append(f"Missing {name}.")
        except Exception as error:
            # A failed AWS query must not suppress the other result.
            problems.append(f"Could not verify {name} ({type(error).__name__}).")
    if problems:
        sns.publish(
            TopicArn=config["topic"],
            Subject="Detour Directus backup alert",
            Message="\n".join(
                [
                    f"Directus backups due {deadline:%Y-%m-%d %H:%M UTC}",
                    *problems,
                    "Check the backup history in ca-central-1.",
                ]
            ),
        )
    return {"problems": problems}


def handler(events, context):
    import boto3

    return check_backups(
        boto3.client("s3"),
        boto3.client("ec2"),
        boto3.client("sns"),
        events,
        datetime.now(timezone.utc),
    )
