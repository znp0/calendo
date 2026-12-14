# 03 — Networking

## Objectives and prerequisites

Complete guide 02. You will use its toy image, the common shell, curl on the host, and Python inside containers. Diagnose each layer separately instead of treating every failed HTTP request as the same problem.

## Concepts

DNS maps a name to an address. TCP connects to an address and port. HTTP exchanges requests and responses over that connection; HTTPS adds TLS, including certificate identity and trust. A reverse proxy receives a client request and forwards it to another service.

`localhost` identifies the loopback interface of the current network namespace. Inside the API container it identifies the API container, not PostgreSQL or the Linux host. Containers on a user-defined Docker network can resolve one another by network aliases. Service-to-service traffic uses the destination's container port. Host port publishing is a different path. See [Compose networking](https://docs.docker.com/compose/how-tos/networking/).

Calendo publishes only Caddy. Caddy and the API share `backend`; the API and PostgreSQL share `database`. Caddy routes `/api/*` directly to the API and other paths to web. A page can also trigger server-side API requests through the web service. Docker networks constrain reachability; they do not authenticate users or enforce booking permissions.

```mermaid
flowchart LR
  browser[Browser] -->|HTTPS| caddy[Caddy]
  caddy -->|HTTP /api/*| api[API :3001]
  caddy -->|HTTP other paths| web[Web :3000]
  web -->|HTTP server-side calls| api
  api -->|PostgreSQL :5432| postgres[(PostgreSQL)]
```

| Symptom | First hypothesis | Evidence to collect |
| --- | --- | --- |
| Name cannot be resolved | DNS or missing network membership | Resolve the name in the caller's container. |
| Connection refused | Address reachable, no listener at that port | Check listener, process, and chosen port. |
| Connection times out | Unreachable route, filtering, or stalled service | Bound the request duration and inspect both ends. |
| HTTP 502 | Proxy received the request but upstream failed | Proxy logs plus upstream readiness. |
| TLS certificate error | Identity, expiry, or CA trust mismatch | Inspect certificate and requested hostname. |

## Exercise 3.1 — Follow a connection

```bash
docker network create calendo-learning-network
docker run -d --name calendo-learning-network-web \
  --network calendo-learning-network --network-alias toy \
  -p 127.0.0.1:18083:8080 calendo-learning-toy:v1
curl --retry 5 --retry-all-errors --retry-delay 1 --fail http://127.0.0.1:18083/
docker run --rm --network calendo-learning-network python:3.13-alpine \
  python -c 'import socket,urllib.request; print(socket.gethostbyname("toy")); print(urllib.request.urlopen("http://toy:8080", timeout=3).read().decode())'
docker network inspect calendo-learning-network
```

Expect the same release response through two paths, using host port 18083 and container port 8080. The resolved address is dynamic; do not copy it into configuration. Draw which machine or namespace performs each lookup. Success: identify why a container does not need host port 18083 to call `toy`.

## Exercise 3.2 — Break one layer at a time

Run each command separately and record its error and nonzero exit. The Python traceback is intentional. Then change only the incorrect part and retry.

```bash
docker run --rm --network calendo-learning-network python:3.13-alpine \
  python -c 'import urllib.request; urllib.request.urlopen("http://missing-toy:8080", timeout=3)'
docker run --rm --network calendo-learning-network python:3.13-alpine \
  python -c 'import urllib.request; urllib.request.urlopen("http://toy:9999", timeout=3)'
docker run --rm --network calendo-learning-network python:3.13-alpine \
  python -c 'import urllib.request; urllib.request.urlopen("http://127.0.0.1:8080", timeout=3)'
```

The first fails before a connection can be made; the others normally produce connection-refused errors. A refused connection is different from a timeout. Do not manufacture a host firewall rule just to obtain a timeout. Explain what additional evidence you would seek if a request instead stalled. Success: distinguish name resolution, destination port, and loopback mistakes.

## Exercise 3.3 — Diagnose missing network membership

```bash
docker network create calendo-learning-other
docker run -d --name calendo-learning-client \
  --network calendo-learning-other python:3.13-alpine sleep 3600
docker exec calendo-learning-client python -c \
  'import urllib.request; print(urllib.request.urlopen("http://toy:8080", timeout=3).status)'
docker inspect --format '{{json .NetworkSettings.Networks}}' calendo-learning-client
docker inspect --format '{{json .NetworkSettings.Networks}}' calendo-learning-network-web
docker network connect calendo-learning-network calendo-learning-client
docker exec calendo-learning-client python -c \
  'import urllib.request; print(urllib.request.urlopen("http://toy:8080", timeout=3).status)'
```

Expect failure followed by status 200 after attaching the client to the correct network. Independently explain which shared networks permit Caddy → API and API → PostgreSQL in Calendo, and why publishing PostgreSQL is unnecessary. Success: fix connectivity using evidence about the caller and destination rather than exposing another host port.

## Cleanup

```bash
docker stop calendo-learning-client calendo-learning-network-web
docker rm calendo-learning-client calendo-learning-network-web
docker network rm calendo-learning-network calendo-learning-other
```

## Explain before continuing

1. Which port belongs in `DATABASE_URL`: the container port or a host-published port?
2. What does a 502 prove about the client-to-proxy connection?
3. Can a successful TCP connection prove that a database query will work?
4. Why can the browser fail TLS verification while a proxy health check passes?

Hints and explanations: [3.1–3.3](solutions.md#networking-31-33).

## References

- [Compose networking](https://docs.docker.com/compose/how-tos/networking/).
- [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/).
- [curl manual](https://curl.se/docs/manpage.html), especially timeouts, `--resolve`, and `--cacert`.
