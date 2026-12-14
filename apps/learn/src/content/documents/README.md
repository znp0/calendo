# Learn DevOps with Calendo

Learn to explain, deploy, automate, diagnose, and recover a real application. These guides assume you can run terminal commands but want to understand why they work. Use your existing Linux machine; you do not need another VM for the required exercises.

## Route through the workbook

Allow five to seven hours per module, roughly one module each week. Take longer when an exercise exposes a gap. Complete the three exercises in order, then explain the result without looking at the guide. Record predictions and evidence in [the workbook](workbook.md); consult [solutions](solutions.md) after trying the problem.

| Progress | Guide | Outcome |
| --- | --- | --- |
| [ ] | [01 — Linux foundations](01-linux-foundations.md) | Find the process, permission, port, or resource behind a symptom. |
| [ ] | [02 — Docker fundamentals](02-docker-fundamentals.md) | Explain builds, containers, and persistent data. |
| [ ] | [03 — Networking](03-networking.md) | Trace requests and diagnose broken connections. |
| [ ] | [04 — Compose and deployment](04-compose-and-deployment.md) | Start an isolated HTTPS Calendo installation. |
| [ ] | [05 — Continuous integration](05-continuous-integration.md) | Explain release gates and rehearse container checks. |
| [ ] | [06 — Continuous delivery](06-continuous-delivery.md) | Publish, deploy, and roll back an identified release. |
| [ ] | [07 — Backup and recovery](07-backup-and-recovery.md) | Restore data and measure recovery. |
| [ ] | [08 — Operations and DevOps](08-operations-and-devops.md) | Diagnose outages and improve the delivery process. |
| [ ] | [Capstone](capstone.md) | Complete a release and recovery rehearsal independently. |

## Requirements and boundaries

The lab examples are written and tested for Bash. Keep Zsh as your normal shell if you prefer; run `bash` to open a temporary lab session and `exit` when finished to return to Zsh. This gives the examples consistent shell behavior: exercise 6.2 uses Bash's `${service^^}` uppercase expansion, which does not work in Zsh. Docker, Compose, and pnpm do not require Bash, and most individual commands work in either shell. You do not need to change your login shell.

You need Bash, Git, Docker Engine with a working daemon, Docker Compose supporting `!override` (2.24.4 or newer), Node and pnpm matching the repository, curl, OpenSSL, Python 3, and the usual Linux utilities (`ps`, `ss`, `df`, `free`, `timeout`, `flock`). Check availability before installing anything. Docker builds can consume several GB and require internet access for uncached images and packages.

```bash
bash
cd /home/zen/Projects/calendo
command -v git docker node pnpm curl openssl python3 ps ss df free timeout flock
docker version
docker compose version
node --version
pnpm --version
cat .node-version
df -h /tmp
docker system df
```

Run commands from the repository root unless a guide says otherwise. Docker access is equivalent to administering the host; use your existing installation rather than changing socket permissions. A denied Docker socket requires fixing your installation or using your normal approved administrative access.

All generated lab files live in `/tmp/calendo-learning/`, which may disappear after reboot. All Calendo lab containers belong to project `calendo-learning`, with separate named volumes. Miniature labs use names beginning with `calendo-learning-`. Never substitute a development or production database URL. The lab publishes services on loopback only. Avoid global Docker prune commands. No lab requires paid services or changes to the host firewall.

## Set up your lab shell

Run this once from the repository root. If the directory already contains your learning work, inspect it first and reuse it instead of overwriting files you want to keep.

```bash
export CALENDO_REPO="$(pwd -P)"
export LAB_ROOT=/tmp/calendo-learning
mkdir -p "$LAB_ROOT"
chmod 700 "$LAB_ROOT"
printf 'export CALENDO_REPO=%q\n' "$CALENDO_REPO" > "$LAB_ROOT/env.sh"
cat >> "$LAB_ROOT/env.sh" <<'SH'
export LAB_ROOT=/tmp/calendo-learning
lcompose() {
  docker compose --project-name calendo-learning \
    --env-file "$LAB_ROOT/production.env" \
    --project-directory "$CALENDO_REPO" \
    -f "$CALENDO_REPO/compose.production.yaml" \
    -f "$LAB_ROOT/compose.learning.yaml" "$@"
}
labcurl() {
  curl --fail --silent --show-error --max-time 10 \
    --cacert "$LAB_ROOT/root.crt" \
    --resolve localhost:18443:127.0.0.1 "$@"
}
labdigest() {
  docker image inspect --format '{{json .RepoDigests}}' "$1" |
    python3 -c '
import json
import sys

prefix = sys.argv[1].rsplit(":", 1)[0] + "@sha256:"
matches = [ref for ref in json.load(sys.stdin) if ref.startswith(prefix)]
if len(matches) != 1:
    raise SystemExit("Expected exactly one digest for the requested repository")
print(matches[0])
' "$1"
}
SH
source "$LAB_ROOT/env.sh"
```

In every new Bash terminal, run `source /tmp/calendo-learning/env.sh`. The `lcompose` function becomes usable after guide 04 creates its configuration. It always names the lab project explicitly. The `labcurl` helper verifies the lab's certificate with its copied CA; it does not disable TLS verification or install a system CA. Guide 06 uses `labdigest` with a tagged registry reference to select that repository's digest, since an image can have several repository digests.

## What you will study in this repository

The [Dockerfile](../../Dockerfile) packages the applications and migration tooling. [Production Compose](../../compose.production.yaml) defines PostgreSQL, a one-shot migration job, API, web, and Caddy. The [Caddy configuration](../../deploy/Caddyfile) routes `/api/*` to NestJS and other requests to Next.js. The [existing CI workflow](../../.github/workflows/ci.yml) already runs formatting, lint, types, tests, builds, API contract checks, and browser tests.

These documents are learning material. They do not implement release tasks 6.3 or 6.4, change the workflow, or mark either task complete. Future application implementation still follows the project plan's task boundaries. Keep learning documents local: the project's instructions prohibit committing `docs/`.

## Learning loop

1. Predict the behavior and write down a reason.
2. Run the smallest experiment that can test your prediction.
3. Save the command, exit status, and relevant output, with credentials removed.
4. Change one variable and observe what changes.
5. Explain the mechanism and how you would distinguish it from another failure.

## Verification record

The authoring checks and limitations are recorded at the end of [the workbook](workbook.md). An exercise being documented is different from that exercise having been executed successfully on your machine. Mark your own progress using observed results.

## General references

- [Docker documentation](https://docs.docker.com/): use each guide's focused links alongside the exercises.
- [GitHub Actions concepts](https://docs.github.com/en/actions/get-started/understand-github-actions): distinguish jobs, runners, steps, and events.
- [Linux manual pages](https://man7.org/linux/man-pages/): look up command behavior and system concepts.
