# 02 — Docker fundamentals

## Objectives and prerequisites

Complete guide 01 and keep the [common shell](README.md#set-up-your-lab-shell) loaded. Learn what a container isolates, what an image stores, why build caching works, and where data lives.

## Concepts

An image is a filesystem and metadata used to create containers. A container is a running or stopped instance with its own writable layer and isolated process and networking views. Containers share the host kernel; a VM has its own kernel. Stopping a container preserves its writable layer, while removing and replacing the container discards that layer.

A volume is storage with a lifecycle separate from the container. A bind mount exposes a chosen host path inside a container. Neither a volume nor a restart policy is a backup. A tag is a movable image name; an image ID or registry digest identifies particular content.

A build reads a Dockerfile and files from its build context. `COPY` changes invalidate affected steps and their descendants. `.dockerignore` excludes files before the context is sent, which reduces accidental inclusion and wasted work. Multi-stage builds copy selected outputs between stages so runtime images can omit build tools. See [Docker's build explanation](https://docs.docker.com/build/building/multi-stage/).

Calendo's stages are `base`, `dependencies`, `build`, `migrate`, `api`, and `web`. The migration image includes Prisma tooling; the API runs compiled JavaScript; the web image uses Next.js standalone output. The runtime stages switch to the `node` user. `EXPOSE 3001` documents a port; it does not publish that port on the host.

```mermaid
flowchart LR
  base --> dependencies
  dependencies --> build
  dependencies --> migrate
  build --> api
  build --> web
```

## Exercise 2.1 — Build and inspect a small image

Create this complete toy application outside the repository. It uses Python's standard library so you can focus on the container lifecycle rather than dependency installation.

```bash
mkdir -p "$LAB_ROOT/image"
cat > "$LAB_ROOT/image/server.py" <<'PY'
from http.server import BaseHTTPRequestHandler, HTTPServer

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"learning release v1\n")

HTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
PY
cat > "$LAB_ROOT/image/Dockerfile" <<'DOCKERFILE'
FROM python:3.13-alpine
WORKDIR /app
COPY server.py .
USER 10001:10001
EXPOSE 8080
CMD ["python", "server.py"]
DOCKERFILE
docker build --progress=plain -t calendo-learning-toy:v1 "$LAB_ROOT/image"
docker run -d --name calendo-learning-toy \
  -p 127.0.0.1:18082:8080 calendo-learning-toy:v1
curl --retry 5 --retry-all-errors --retry-delay 1 --fail http://127.0.0.1:18082/
docker logs calendo-learning-toy
docker inspect --format '{{.Config.User}} {{.State.Status}}' calendo-learning-toy
```

Expect `learning release v1`, an HTTP request log, and user `10001:10001` with status `running`. Why does the application bind `0.0.0.0` inside the container while the published host address is `127.0.0.1`? Success: explain each Dockerfile instruction and the two port numbers.

## Exercise 2.2 — Observe caching and read Calendo's stages

```bash
docker build --progress=plain -t calendo-learning-toy:v1 "$LAB_ROOT/image"
printf '\n# A learning-only source change.\n' >> "$LAB_ROOT/image/server.py"
docker build --progress=plain -t calendo-learning-toy:v1 "$LAB_ROOT/image"
cd "$CALENDO_REPO"
cat Dockerfile
cat .dockerignore
```

Compare the two build logs. The unchanged build can reuse cached steps; changing `server.py` invalidates `COPY` and subsequent dependent steps. Rebuilding the tag does not update the already running container. Predict how to recreate it, then verify your prediction using its image ID and `docker image inspect`.

Make a table of each Calendo stage, its parent, tools, output, user, and startup command. Explain why the `build` stage copies package manifests before application source. Note that the current dependency stage also copies the API Prisma directory: changing those files can invalidate installation too. Success: reason from the actual Dockerfile rather than assuming every project follows the same layout.

## Exercise 2.3 — Prove persistence

```bash
docker volume create calendo-learning-notes
docker run --name calendo-learning-writer \
  -v calendo-learning-notes:/data python:3.13-alpine \
  sh -c 'printf "volume survives\n" > /data/note; printf "layer only\n" > /tmp/note'
docker start -a calendo-learning-writer
docker cp calendo-learning-writer:/tmp/note "$LAB_ROOT/layer-note.txt"
docker rm calendo-learning-writer
docker run --rm -v calendo-learning-notes:/data python:3.13-alpine \
  sh -c 'cat /data/note; test ! -e /tmp/note'
printf 'exit=%s\n' "$?"
```

Predict both files' lifetimes before running the commands. Restarting the original writer reruns its command; it does not create a new container. The replacement container sees the volume note and lacks the old writable-layer note. Success: show retained volume data and a zero exit from the missing-layer assertion, then explain why deleting a database container need not delete its data.

## Cleanup

```bash
docker stop calendo-learning-toy
docker rm calendo-learning-toy
docker volume rm calendo-learning-notes
```

Keep the toy image and source: guides 03 and 06 reuse them. Never replace these scoped commands with a global prune.

## Explain before continuing

1. Does a new build alter containers already running an older image?
2. Why is a named volume insufficient protection against accidental SQL deletion?
3. Which Calendo targets need build tooling, and which only need runtime files?
4. Why are credentials excluded from the build context?

Hints and explanations: [2.1–2.3](solutions.md#docker-21-23).

## References

- [Docker build context](https://docs.docker.com/build/concepts/context/).
- [Docker volumes](https://docs.docker.com/engine/storage/volumes/).
- [Multi-stage builds](https://docs.docker.com/build/building/multi-stage/).
