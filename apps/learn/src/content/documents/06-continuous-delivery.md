# 06 — Continuous delivery

## Objectives and prerequisites

Complete guides 02 and 04–05. Keep the toy source and image, Calendo lab images, common shell, and synthetic database. Learn to deliver an identified artifact rather than rebuilding unknown source on the destination machine. Use a local registry; no hosted account is required.

## Concepts

Continuous delivery keeps a tested release ready to deploy, with a deliberate promotion step. Continuous deployment automatically promotes passing changes. CI produces evidence; a deployment process chooses an artifact, supplies environment configuration, applies compatible migrations, starts services, and verifies behavior.

A registry stores images for distribution. A commit-SHA tag links a build to source, but the tag can still be overwritten unless policy prevents it. A digest identifies image content. Build once, test that artifact, and promote the same artifact. Record the source revision, image digests, migration version, configuration version, and time for each release.

Application rollback and database rollback are different operations. An older binary may no longer understand a changed schema. Prefer compatible, staged schema changes: add a new structure, deploy compatible code, migrate data, and only later remove the old structure. A single-server Compose update can interrupt requests; it does not promise zero downtime.

## Exercise 6.1 — Publish to a local registry

Check port 15000 is free. This registry listens on host loopback only, uses disposable local storage, and has no authentication. This is a learning configuration; a remotely accessible registry needs appropriate TLS and authentication. Docker normally permits HTTP registries on loopback; do not add insecure remote registries to your daemon configuration for this lab.

```bash
docker volume create calendo-learning-registry-data
docker run -d --name calendo-learning-registry \
  -p 127.0.0.1:15000:5000 \
  -v calendo-learning-registry-data:/var/lib/registry registry:3
curl --retry 5 --retry-all-errors --retry-delay 1 --fail http://127.0.0.1:15000/v2/
docker tag calendo-learning-toy:v1 localhost:15000/learning/toy:v1
docker push localhost:15000/learning/toy:v1
docker image inspect --format '{{json .RepoDigests}}' localhost:15000/learning/toy:v1
```

Expect a successful push and a repository digest. Copy the exact digest into your workbook; a digest is not a secret. Record a manifest for the current Calendo build:

```bash
git -C "$CALENDO_REPO" rev-parse HEAD > "$LAB_ROOT/release-source.txt"
git -C "$CALENDO_REPO" status --short >> "$LAB_ROOT/release-source.txt"
for service in api web migrate; do
  docker tag "calendo-learning-$service:v1" "localhost:15000/learning/$service:v1"
  docker push "localhost:15000/learning/$service:v1"
done
```

The source record includes uncommitted state because a HEAD hash alone does not describe a dirty working tree. Do not claim this lab build is a reproducible clean release when local changes were included. Success: explain source revision, tag, image ID, and repository digest as separate identifiers.

## Exercise 6.2 — Deploy a specific artifact

Use Docker's recorded digest to select the pushed images. Store the chosen image variables for subsequent shell sessions. An image can have multiple repository digests; the common `labdigest` helper selects the one matching the requested registry repository instead of relying on array order.

```bash
: > "$LAB_ROOT/release-v1.sh"
for service in api web migrate; do
  LAB_REF="$(labdigest "localhost:15000/learning/$service:v1")"
  case "$LAB_REF" in
    localhost:15000/learning/*@sha256:*) ;;
    *) printf 'Unexpected registry reference: %s\n' "$LAB_REF" >&2; break ;;
  esac
  printf 'export LAB_%s_IMAGE=%q\n' "${service^^}" "$LAB_REF" >> "$LAB_ROOT/release-v1.sh"
done
unset LAB_REF
cat "$LAB_ROOT/release-v1.sh"
source "$LAB_ROOT/release-v1.sh"
```

Confirm the file contains all three image variables. Then deploy while holding a local lock. The lock prevents two local lab commands using this lock from overlapping; it does not coordinate arbitrary remote jobs. A real hosted pipeline needs an environment-specific concurrency policy too.

```bash
(
  flock -n 9 || exit 75
  lcompose pull api web migrate
  lcompose up -d --wait --wait-timeout 180 --no-build
  labcurl https://localhost:18443/api/v1/health/ready
  labcurl -b "$LAB_ROOT/cookies.txt" https://localhost:18443/api/v1/auth/me
) 9> "$LAB_ROOT/deploy.lock"
lcompose images
```

Expect a healthy stack using the recorded images, and the same identity. Reauthenticate if the session expired. `--no-build` prevents an accidental rebuild during promotion. A readiness check alone does not establish all booking behavior; also list bookings and check your synthetic record. Success: show the deployed image identity and retained data without modifying the source tree.

## Exercise 6.3 — Roll back a release

Use the miniature service to make rollback visible without inventing a Calendo feature change. Give its source a second response, build a new image, and publish it:

```bash
python3 - <<'PY'
from pathlib import Path
import os

path = Path(os.environ["LAB_ROOT"]) / "image/server.py"
path.write_text(path.read_text().replace("learning release v1", "learning release v2"))
PY
docker build -t localhost:15000/learning/toy:v2 "$LAB_ROOT/image"
docker push localhost:15000/learning/toy:v2
LAB_TOY_V1="$(labdigest localhost:15000/learning/toy:v1)"
LAB_TOY_V2="$(labdigest localhost:15000/learning/toy:v2)"
docker run -d --name calendo-learning-release -p 127.0.0.1:18085:8080 "$LAB_TOY_V2"
curl --retry 5 --retry-all-errors --retry-delay 1 --fail http://127.0.0.1:18085/
docker stop calendo-learning-release
docker rm calendo-learning-release
docker run -d --name calendo-learning-release -p 127.0.0.1:18085:8080 "$LAB_TOY_V1"
curl --retry 5 --retry-all-errors --retry-delay 1 --fail http://127.0.0.1:18085/
```

Expect v2 followed by v1. Record the interruption between container replacements. Independently write a Calendo rollback decision: what would you do if a release only added a nullable column? What if it removed a column needed by the previous binary? What evidence and backup would you need before proceeding? Do not run a database restore as an automatic rollback: it could discard writes made after the backup.

Success: show that selecting an old image restores old behavior, then explain why this stateless exercise does not establish database rollback safety. Hosted pipeline extension: sketch `checks → build/publish → manual promotion → migrate → deploy → smoke checks → record release`, using least-privilege registry credentials and serialized environment updates. Keep hosted account setup optional.

## Cleanup

```bash
docker stop calendo-learning-release calendo-learning-registry
docker rm calendo-learning-release calendo-learning-registry
docker volume rm calendo-learning-registry-data
unset LAB_TOY_V1 LAB_TOY_V2 LAB_API_IMAGE LAB_WEB_IMAGE LAB_MIGRATE_IMAGE
```

Existing Calendo containers retain their image content after the registry stops. Resume later exercises using the local default images with `lcompose up -d --wait --wait-timeout 180 --no-build`; do not source `release-v1.sh` unless the registry is running again with those artifacts available. Keep release records as evidence. The toy source now says v2; guide 02's v1 response assumptions apply before this modification.

## Explain before continuing

1. What makes deploying a digest different from deploying `latest`?
2. Why should a production host pull a tested image rather than compile fresh source?
3. What does a deployment lock protect, and what does it leave unprotected?
4. When is rolling back the application insufficient or unsafe?

Hints and explanations: [6.1–6.3](solutions.md#delivery-61-63).

## References

- [Run a Distribution registry](https://distribution.github.io/distribution/about/deploying/).
- [Pull images by digest](https://docs.docker.com/reference/cli/docker/image/pull/).
- [GitHub deployment environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).
