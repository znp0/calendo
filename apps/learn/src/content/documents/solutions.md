# Hints and worked explanations

Try each exercise before reading its explanation. A matching output alone does not prove understanding: explain the mechanism and identify what evidence would distinguish a different cause. Return to [the module index](README.md#route-through-the-workbook).

## Linux 1.1-1.3

**Hint:** begin with the PID and socket, then connect the HTTP result to that process. A shell variable and an inherited environment variable are different things.

**1.1:** `ps` shows process identity; `ss` shows listeners. The Python server listens on host loopback port 18080 and serves the chosen directory. A request in its log connects the incoming HTTP exchange to the process. An initial connection refusal can be a startup race; the bounded curl retry handles it. A missing listener after the retry limit requires checking the log rather than adding more arbitrary delays.

**1.2:** an unexported shell variable is not inherited by a new Python process. Exporting it makes the third invocation succeed. The first two invocations deliberately exit 2. Supplying the file as an argument to Python requires reading it, so executable permission on the script is unnecessary. Executing the script directly is a different operation and also needs an interpreter declaration and executable permission.

**1.3:** the second server fails when binding the same address and port. `ss` identifies the first server as the owner. Disk and memory checks give context but do not explain this error. Changing the second server's port resolves the collision. A live PID alone does not prove that startup succeeded, that a socket is listening, or that dependencies are available.

## Docker 2.1-2.3

**Hint:** ask separately what the image contains, which image the container was created from, and where each file is written.

**2.1:** the application listens on all interfaces inside its container so Docker can forward traffic to it. Host loopback binding limits who can access the published host port. `EXPOSE` describes the application port; `-p` publishes it. User `10001:10001` can read the image's application files without running as root. The response and request log show the application is handling requests.

**2.2:** unchanged build inputs allow cache reuse; changing the copied source invalidates the copy and dependent steps. Reassigning the `v1` tag creates a new image association but does not replace the running container. Compare `docker inspect --format '{{.Image}}' calendo-learning-toy` with `docker image inspect --format '{{.Id}}' calendo-learning-toy:v1`. To replace it, stop and remove only that lab container, then rerun its original creation command. Calendo separates dependency installation from later source copying, then uses the build output for smaller runtime images. Its Prisma files are also dependency-stage inputs, so the actual invalidation boundary is broader than package manifests alone.

**2.3:** the original container's writable layer survives a stop/start cycle and disappears when that container is removed. The named volume survives because it is an independent resource. A new container sees `/data/note` but has no old `/tmp/note`. Deleting a row through SQL changes the retained volume contents; the volume cannot undo that operation. You need a verified backup or another recovery mechanism.

## Networking 3.1-3.3

**Hint:** investigate from the caller's namespace. A correct hostname in the host's shell may be meaningless inside a different network.

**3.1:** the host uses 127.0.0.1:18083, which Docker forwards to port 8080 of the toy container. The client container resolves alias `toy` through Docker's network DNS and connects directly to its port 8080. The host-published port is unnecessary for this second path. Docker-assigned addresses can change on recreation; service names are the intended interface.

**3.2:** `missing-toy` cannot resolve, so the request never reaches TCP connection establishment. `toy:9999` resolves but targets a port without the server. The client container's `127.0.0.1:8080` targets itself, where no server is running. These commonly produce DNS errors and connection refusal respectively. A timeout can involve routing, filtering, packet loss, an overloaded dependency, or a stalled response; it does not identify one of those causes by itself.

**3.3:** the original client shares no network with `toy`, so it cannot use that network-scoped alias. Connecting it to the shared network enables name resolution and routing. In Calendo, Caddy → API uses `backend`, while API → PostgreSQL uses `database`; PostgreSQL does not need a host port. Network isolation complements application authentication and permissions rather than replacing them.

## Deployment 4.1-4.3

**Hint:** distinguish the project namespace, container state, database state, certificate identity, and authenticated session.

**4.1:** explicit project naming creates separate `calendo-learning` resources. The override replaces Caddy's port publications with loopback bindings. PostgreSQL must be healthy before migrations; migrations must exit successfully before the API starts. `up --wait` then waits for healthy long-running services. A failed migration blocks startup even when the application compiles. The readiness check can still miss authorization, session, or booking failures.

**4.2:** Caddy presents a certificate for `localhost`; curl uses the lab CA via `--cacert` to verify it. `--resolve` directs the connection to loopback without changing the hostname used for TLS identity. With `-k`, certificate identity would not be verified. The anonymous CSRF token belongs to the anonymous session; successful login rotates both the session and CSRF token. Mutations use the returned authenticated token. Only Caddy is exposed, which preserves the proxy trust assumption.

**4.3:** `down` removes project containers and networks but keeps named volumes by default. PostgreSQL records, sessions, and Caddy's CA/certificates therefore survive. An expired session requires authentication again; it does not mean the booking vanished. `down --volumes` removes the named storage too, making it appropriate only for deliberate final lab cleanup.

## CI 5.1-5.3

**Hint:** list each guarantee separately. A green build, a healthy container, a passing user journey, and an enforced merge rule are different guarantees.

**5.1:** a frozen install detects lockfile/package incompatibilities. Lint and types catch code-quality and typing issues. Real PostgreSQL tests exercise database behavior. Browser tests exercise a running application. Production-container checks catch packaging and runtime-topology defects that a test harness can miss. Minimal token permissions reduce unnecessary access; the concurrency policy cancels redundant runs for the same group. Repository rules must select required checks before they block merging.

**5.2:** an EXIT trap captures the original status before diagnostics can overwrite it and returns that same status. Diagnostic or cleanup failures should be reported separately without converting a failed gate to success. The production smoke gate runs against retained lab data, so it cannot prove initial migration replay; the separate temporary PostgreSQL project supplies that missing empty-database test. An upgrade test needs a previous schema too. Neither exercise replaces the project's complete acceptance suite.

**5.3:** a step ending with `exit 23` fails its job. A following ordinary step is skipped by default, while a failure-conditioned diagnostic step can run. `|| true` on the actual test would conceal the nonzero status. Executing the shell body locally does not validate GitHub's YAML interpretation, runner environment, service networking, secrets handling, or hosted job scheduling.

## Delivery 6.1-6.3

**Hint:** record what was built before deciding what to deploy. Ask whether the previous binary can still understand the current database.

**6.1:** a source revision identifies committed source, while the dirty-state record warns that additional local files affected the build. A tag is a repository name pointing to content. A local image ID identifies an image configuration; a registry digest identifies an image manifest or index. The push's digest provides a content-addressed deployment reference. A local unauthenticated HTTP registry is only appropriate within this loopback lab.

**6.2:** pulling and selecting recorded digests avoids rebuilding different source during deployment. The local file lock serializes cooperating shell commands; a hosted concurrency policy must coordinate hosted deploy jobs. Both can be bypassed by an unrelated manual deployment, so operational discipline and permissions still matter. Smoke checks should verify readiness and a real user action. A release record needs all three Calendo images because migration tooling is part of the artifact set.

**6.3:** replacing the toy container with v1 restores its old response because the old artifact still exists. The service is unavailable during the replacement interval. For Calendo, adding a nullable column often preserves older code compatibility, but verify actual queries and behavior. Removing a column that older code requires usually prevents direct application rollback. Consider a forward fix or a deliberate, separately approved recovery plan; restoring an old database can destroy later valid writes. Never infer database compatibility from a successful stateless rollback.

## Recovery 7.1-7.3

**Hint:** a file's existence is weak evidence. Prove the archive can restore records, rules, and an application-readable schema in a different database.

**7.1:** the shell opens the redirected output file before `pg_dump` runs. A dump failure can leave an empty or partial archive. The exit status, size, archive listing, and checksum provide different evidence; none replaces a restore rehearsal. A single-database dump omits cluster-wide roles, deployment secrets, Caddy storage, host configuration, and application images. Back up the required recovery inputs through appropriate separate procedures.

**7.2:** a successful restore recreates schema and records in `learning_restore`, leaving the source untouched. Compare row counts and synthetic record identities, inspect the exclusion constraint, and verify readiness against the restored database. A database can contain the expected number of rows while still missing an important rule or having incorrect data. A complete recovery also verifies authentication and booking behavior through the HTTPS application path.

**7.3:** the marker written after the snapshot is absent from the restored database by design. This demonstrates the backup's recovery point. RPO concerns acceptable lost writes; RTO concerns acceptable time until useful service returns. The local rehearsal excludes host replacement and detection, so its measured time is not a production guarantee. A pre-upgrade backup should be verified and associated with the prior release, with an explicit decision about how post-backup writes would be handled.

## Operations 8.1-8.3

**Hint:** use observations to narrow the failing dependency boundary. Do not assume a missing log line proves no request occurred.

**8.1:** a response request ID is available, but the existing services may not emit enough structured events to trace it across layers. Caddy access logs are not enabled in the base file. Record that gap instead of claiming correlation. Resource snapshots show current use, not a historical trend. A useful practice alert specifies an owner and action: for example, readiness failing three consecutive 30-second probes, Docker-storage free capacity below 15% for five minutes, or no successful verified backup within 24 hours. These thresholds need adjustment using real workload and recovery requirements.

**8.2:** stopping the API leaves Caddy listening but without its upstream, typically producing 502. Stopping PostgreSQL leaves the API able to answer liveness while database-dependent readiness fails, typically 503 after a connection error. Startup dependency ordering is not ongoing dependency supervision. Container health reflects scheduled checks and can lag behind the first failed request. Restoring readiness and then checking the booking gives stronger recovery evidence than merely observing a running container.

**8.3:** the report connects an actual user impact to a timeline, evidence, recovery, and one testable improvement. A useful runbook names the lab environment and exact checks, bounds retries, explains when to stop guessing, and verifies authenticated behavior. "Restart everything" loses evidence and may increase impact; identify the boundary before choosing the smallest justified recovery action.
