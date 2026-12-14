# 08 — Operations and DevOps

## Objectives and prerequisites

Complete guide 04, preferably 05–07 too. Start the isolated Calendo stack and load the common shell. Diagnose failures using evidence, recover services in dependency order, and turn a rehearsal into a useful improvement.

## Concepts

Logs describe individual events. Metrics summarize behavior over time. Traces connect work across service boundaries. Health checks are signals, not a complete monitoring system. Calendo attaches a request ID to API responses; use it to correlate available evidence, but do not assume every layer already emits structured records for it. Adding operational logging belongs to future application work.

Monitor what users experience as well as what processes report. Useful starting signals include HTTPS availability, readiness, request failures, latency, disk capacity, database growth, and the age and success of the last verified backup. An alert should tell someone what failed, how urgent it is, and where to investigate. Merely gathering metrics is not an alerting system.

DevOps includes shared responsibility, repeatable delivery, feedback, and learning from incidents. A runbook reduces uncertainty during a failure. A short incident report records impact, evidence, recovery, and a concrete prevention action without assigning blame. Prefer small, verified changes because their effects are easier to identify and reverse.

## Exercise 8.1 — Correlate a request with evidence

```bash
labcurl -D "$LAB_ROOT/health-headers.txt" \
  https://localhost:18443/api/v1/health/ready -o "$LAB_ROOT/health-response.json"
cat "$LAB_ROOT/health-headers.txt"
cat "$LAB_ROOT/health-response.json"
lcompose logs --since 2m --tail 50 api caddy
lcompose ps -a
docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}' \
  "$(lcompose ps -q api)" "$(lcompose ps -q web)" "$(lcompose ps -q postgres)"
df -h "$LAB_ROOT"
```

Find the request ID in response headers, then check which logs actually contain it. It is valid to conclude that existing logs do not support end-to-end correlation. Do not invent evidence. The base Caddyfile does not enable access logging, so a healthy request may produce no Caddy access entry. Record this as a monitoring gap. `df` for `/tmp` measures that filesystem, not necessarily Docker's data storage; use `docker info --format '{{.DockerRootDir}}'` and inspect that filesystem separately on a real host.

Success: separate response evidence, container state, resource measurements, and missing instrumentation. Propose three actionable alerts: HTTPS/readiness failing repeatedly, low Docker-storage disk capacity, and an overdue verified backup. Include a threshold, observation interval, owner, and runbook action for each; these remain design exercises, not installed monitoring.

## Exercise 8.2 — Diagnose controlled outages

Stop only the API. Run the checks separately so an expected failure does not hide later evidence.

```bash
lcompose stop api
labcurl -o /dev/null -w 'HTTP %{http_code}\n' https://localhost:18443/api/v1/health/ready
lcompose ps -a
lcompose logs --since 2m --tail 30 caddy api
lcompose up -d --wait --wait-timeout 180 --no-build
labcurl https://localhost:18443/api/v1/health/ready
```

Expect the readiness request through Caddy to fail, normally with HTTP 502 and curl exit 22. Caddy is still listening: this is an upstream failure. After recovery, stop only PostgreSQL:

```bash
lcompose stop postgres
labcurl https://localhost:18443/api/v1/health
labcurl -o /dev/null -w 'HTTP %{http_code}\n' https://localhost:18443/api/v1/health/ready
lcompose ps -a
lcompose logs --since 2m --tail 30 api postgres
lcompose up -d --wait --wait-timeout 180 --no-build
labcurl https://localhost:18443/api/v1/health/ready
```

Expect liveness to remain available while readiness fails, normally with HTTP 503. The readiness failure can take several seconds while the database connection fails; curl's ten-second bound may instead produce timeout exit 28. Record that result and retry with an explicit longer bound if needed: `labcurl --max-time 40 -o /dev/null -w 'HTTP %{http_code}\n' https://localhost:18443/api/v1/health/ready`. Docker health checks may still report the previous state until their next interval. `depends_on` does not automatically stop downstream services when PostgreSQL stops.

Success: distinguish proxy-to-upstream failure from API-to-database failure, restore readiness, and confirm the synthetic bookings remain. If the exercise is interrupted, the recovery command is `lcompose up -d --wait --wait-timeout 180 --no-build`.

## Exercise 8.3 — Write an incident report and runbook

Create private notes using this complete structure. Fill in observed timestamps and facts rather than predicted outcomes:

```bash
cat > "$LAB_ROOT/incident.md" <<'MD'
# Lab incident

## Impact

Which user action failed? What still worked? How long did it last?

## Timeline

Record UTC times for fault injection, detection, diagnosis, recovery, and verification.

## Evidence and cause

Include request ID, HTTP status, container state, and redacted log excerpts. Separate observed facts from hypotheses.

## Recovery

Record the exact commands, their outcomes, and the authenticated data check after recovery.

## Prevention action

Choose one specific improvement, an owner, and a check that demonstrates it works.

## Runbook

Describe initial checks, diagnostic branches, recovery commands, verification, and escalation conditions.
MD
```

Independently choose an improvement grounded in the gap you observed: a release smoke gate, correlation logging, backup-age monitoring, or clearer recovery instructions. Explain how it shortens detection or recovery and how you would test it. Keep planned implementation separate from completed exercises. Success: another person can follow the runbook without guessing which environment or database to use.

## Cleanup and next step

Keep the healthy stack for the [capstone](capstone.md). No monitoring agent, firewall rule, or system service was installed by this guide. Retain redacted evidence and your incident report.

## Optional VM extension

A VM is useful only if you want an expendable second host for administration practice. On a disposable Linux VM, create a regular user, configure SSH keys, install Docker using its official instructions for that distribution, and transfer a clean checkout. Verify SSH in a second session before restricting access; perform firewall changes through the VM console so you can recover. Rehearse the deployment and restoration there, recording which prerequisites your main machine had hidden. Never practice lockout or destructive disk failures on your everyday host.

## Explain before continuing

1. How can a service be running, unhealthy, and unable to satisfy users at the same time?
2. Which metric can reveal that backups stopped running last week?
3. What evidence would disprove your first explanation for an outage?
4. Which step should a runbook use to prove recovery beyond process startup?

Hints and explanations: [8.1–8.3](solutions.md#operations-81-83).

## References

- [Docker container logs](https://docs.docker.com/reference/cli/docker/container/logs/).
- [Docker resource statistics](https://docs.docker.com/reference/cli/docker/container/stats/).
- [Google SRE monitoring principles](https://sre.google/sre-book/monitoring-distributed-systems/).
