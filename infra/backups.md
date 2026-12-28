# Recover Directus from a nightly backup

Use an operator account in Montréal. Never attach the live disk to the rehearsal server. The archive contains accounts and visitor data. Keep it on encrypted storage in `ca-central-1` and keep private data out of logs, tickets and screenshots.

## Operator terminal

```bash
cd /Users/gilles/Documents/dev/perso/detour
```

```bash
export AWS_PROFILE=detour AWS_REGION=ca-central-1
```

```bash
aws sts get-caller-identity
```

Continue only for account `004356954647`. If the check fails or differs, run `aws login --region ca-central-1`, select that IAM user's console session and repeat the identity check. On a fresh checkout without `infra/.terraform/`, follow [First apply](README.md#first-apply) to obtain the existing state bucket and run `terraform -chdir=infra init -backend-config="bucket=<state_bucket>"` first.

## Roll out and check the first night

1. Run `terraform -chdir=infra plan -out=backups.tfplan`. Expect the data volume tag to change in place and new backup resources. Stop for any deletion, server replacement or unrelated changes. Keep both the volume declaration and its lifecycle rule. Removing either can bypass Terraform's protection. A plan-only check with `terraform -chdir=infra plan -replace=aws_ebs_volume.cms_data` must fail with `Instance cannot be destroyed`. Never apply a replacement plan.
2. Apply the reviewed plan with `terraform -chdir=infra apply backups.tfplan`. Check the bucket's versioning and all four public access blocks. Allow 15 minutes for first-time versioning to propagate before writing. If provisioning just before 07:00 UTC, schedule the rollout earlier or after that run.
3. In Systems Manager → State Manager, select the association for `Detour-BackupDirectus` and choose **Apply association now** for an initial copy. Check execution history for Success, a version ID and counts. A failed capture makes three attempts 30 seconds apart. Check disk space, the database and missing uploads before rerunning. Leave prior versions untouched. If no version exists, record that recovery is unavailable.
4. Check `Detour-ExpireDirectusBackups` after capture. Its independent execution should succeed with a current version. Check its Automation step output. If there is no current version it must fail without deleting anything. A failure here can extend retention. A backup failure can also leave one copy older than 14 days by design.
5. After a full daily cycle, confirm scheduled capture at 07:00 UTC and expiry at 08:00 UTC. Check the data volume's completed EBS snapshots separately in EC2. Expect a snapshot within 24 hours and none older than 14 days after expiry processing. DLM starts its daily schedule at 05:00 UTC. A successful archive does not establish snapshot health.

The host needs room on its encrypted root filesystem under `/var/tmp` for the database copy and one uncompressed archive. The preflight check reserves an estimated 512 MiB for the running host. The single PutObject request limits each archive to 5 GiB. Review size and available space as the catalogue grows. SSM marks the job failed on timeout (40 minutes). Inspect leftover staging directories if a process was killed.

## Rehearse on a new instance

Use a real successful nightly version. Rehearse once after setup and annually thereafter. Compare against the selected night even if production has since changed.

1. In the operator terminal, list available versions. Match the version ID to the successful SSM run and note the capture time and totals. A missing or null version is not a recovery point.

   ```bash
   bucket=$(terraform -chdir=infra output -raw backups_bucket)
   aws s3api list-object-versions --bucket "$bucket" --prefix directus.tar \
     --query 'Versions[].[LastModified,VersionId,Size,IsLatest]' --output table
   ```

2. Launch a disposable Amazon Linux 2023 ARM instance in Montréal, with Docker-capable capacity, IMDSv2 required, an encrypted root disk with delete-on-termination enabled, no inbound rules and no SSH key. Allow outbound HTTPS for setup and Session Manager. Restrict session access to the operator. Give the temporary instance role only Session Manager connectivity and `s3:GetObjectVersion` on `arn:aws:s3:::<bucket>/directus.tar` restricted by `s3:VersionId` to the chosen version. Do not reuse the production role or pass production environment variables. Arrange termination even if the session drops.
3. Open a Session Manager shell on the **temporary** instance. Become root with `sudo -i`. Use `umask 077` and `cd /root`. Copy [restore.py](cms/restore.py) into `/root/restore.py` using a quoted here-document. Set `bucket` and `version` to the selected values. Use the Directus image version from the corresponding [Compose file](../cms/compose.yaml). Run each step only after the preceding one succeeds. If the first download is denied, confirm the exact version and allow time for the role policy to propagate before retrying. Keep access limited to that version.

   ```bash
   dnf install -y docker socat sqlite
   systemctl start docker
   docker pull directus/directus:12.4.1
   aws s3api get-object --region ca-central-1 --bucket "$bucket" --key directus.tar \
     --version-id "$version" --checksum-mode ENABLED directus.tar
   python3 restore.py directus.tar rehearsal
   ```

4. Compare the printed counts with the capture report. Before starting Directus, note several place IDs, their photos and several setting values from this copy in the private session. Use the original archive as the baseline if production has changed. Do not include visitor records or credentials. Keep the container completely offline. A loopback relay enters its network namespace for each local connection.

   ```bash
   cd /root/rehearsal
   sqlite3 -readonly database/data.db 'SELECT place,file FROM places_photos ORDER BY place LIMIT 10; SELECT name,enabled FROM feature_flags; SELECT project_name FROM directus_settings;'
   chown -R 1000:1000 database uploads
   docker run -d --name rehearsal --network none \
     -e SECRET="$(openssl rand -hex 32)" -e TELEMETRY=false \
     -e DB_CLIENT=sqlite3 -e DB_FILENAME=/directus/database/data.db \
     -v "$PWD/database:/directus/database" -v "$PWD/uploads:/directus/uploads" \
     directus/directus:12.4.1
   # Wait for the API, which can start later than the container.
   timeout 120 sh -c 'until docker exec rehearsal node -e "fetch(\"http://127.0.0.1:8055/server/ping\").then(r=>process.exit(r.ok?0:1))" 2>/dev/null; do sleep 2; done' || exit 1
   pid=$(docker inspect -f '{{.State.Pid}}' rehearsal)
   test "$pid" -gt 1 || exit 1
   printf '#!/bin/sh\nexec nsenter -t %s -n socat STDIO TCP4:127.0.0.1:8055\n' "$pid" > /root/relay
   chmod 700 /root/relay
   socat TCP-LISTEN:8055,bind=127.0.0.1,reuseaddr,fork \
     EXEC:/root/relay
   ```

5. Leave that relay running. In the operator terminal, set `instance` to the temporary instance ID. Use the Session Manager plugin from [the setup guide](README.md#set-up-directus).

   ```bash
   aws ssm start-session --target "$instance" --document-name AWS-StartPortForwardingSession \
     --parameters '{"portNumber":["8055"],"localPortNumber":["18055"]}'
   ```

6. In a private browser window open `http://127.0.0.1:18055/admin` and sign in with a restored operator account. Check the unfiltered totals, open several places, inspect their actual photos and compare several settings against step 4. No email, publishing or other external request can leave the offline container. A missing image, wrong setting, count mismatch or failed startup fails the rehearsal. Sampling can miss corruption elsewhere.
7. **On success, failure or interruption**, record the date, version ID, totals, sample checks, outcome and discrepancies without private content. Close the private window and tunnel, immediately terminate the temporary instance, confirm its root disk is gone, and remove its temporary profile, role and security group. Confirm the original S3 version remains and production still responds. Record cleanup. Only a successful rehearsal completes the restore check.
