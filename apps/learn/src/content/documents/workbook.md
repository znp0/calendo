# Learning workbook

Use this as a template, keeping personal answers and raw output under `/tmp/calendo-learning/` or another private notes directory. Do not paste passwords, session cookies, CSRF tokens, full environment files, or customer data into evidence. The lab's synthetic record IDs, release digests, HTTP statuses, and redacted errors are useful evidence.

## Starting assessment

Before guide 01, explain each item in two sentences. Rate yourself 0 (cannot explain), 1 (can follow instructions), or 2 (can independently diagnose a failure). Repeat after the capstone and compare explanations, not just scores.

| Concept | Before | After | Evidence |
| --- | --- | --- | --- |
| Process, environment, and listening socket |  |  |  |
| Image, container, writable layer, and volume |  |  |  |
| DNS, container port, host port, and localhost |  |  |  |
| HTTP, HTTPS, CA trust, and reverse proxy |  |  |  |
| Migration, liveness, readiness, and user journey |  |  |  |
| CI job, runner, cache, artifact, and release gate |  |  |  |
| Source revision, image tag, digest, and promotion |  |  |  |
| Application rollback and schema compatibility |  |  |  |
| Backup, restoration, RPO, and RTO |  |  |  |
| Logs, metrics, alerts, and incident response |  |  |  |

## Exercise record

Copy this section for each exercise ID, such as `3.2`.

### Exercise ID and date

Record the guide, start time, end time, and your environment.

### Prediction

What will happen? Which process, namespace, configuration value, or storage location explains your prediction? What outcome would prove it wrong?

### Command and evidence

Record the working directory, exact command with secrets removed, exit status, relevant output, and any changed files or resources. Keep expected output separate from what you actually observed.

### Diagnosis

Which hypothesis fits the evidence? What other cause could look similar? Which check distinguished them?

### Explanation in your own words

Explain the mechanism to someone who knows web programming but has not used this tool. Include a diagram or a short example if it helps.

### Cleanup and retry

What did you remove, retain, or restore? Can you repeat the exercise without touching another environment? Which prerequisite or instruction needs clarification?

## Checkpoint rubric

- **Needs another attempt:** the command worked, but you cannot explain the mechanism or diagnose its failure.
- **Understood:** you can explain the mechanism, identify the intentional failure, and verify recovery with evidence.
- **Independent:** you can complete the exercise with only the objective and success criteria, then apply the idea to a different service.

Mark a module complete when all three exercises are at least understood and you can answer its review questions without copying the solutions. Take breaks; diagnosing one failure carefully teaches more than racing through every command.

## Release record template

| Field                                              | Value |
| -------------------------------------------------- | ----- |
| Source revision and dirty-state description        |       |
| API image reference and digest                     |       |
| Web image reference and digest                     |       |
| Migration image reference and digest               |       |
| Applied migration names                            |       |
| Configuration identifier, excluding secret values  |       |
| Deployment start and finish in UTC                 |       |
| Readiness and authenticated smoke evidence         |       |
| Previous release and schema compatibility decision |       |

## Recovery record template

| Field                                                 | Value |
| ----------------------------------------------------- | ----- |
| Source database identity                              |       |
| Backup start time and archive checksum                |       |
| Target database identity                              |       |
| Restore start and completion time                     |       |
| Expected and restored users, rooms, and bookings      |       |
| Constraint and application checks                     |       |
| Data written after backup that is absent from restore |       |
| Measured recovery time and excluded activities        |       |
| Chosen RPO/RTO and whether evidence meets them        |       |

## Authoring verification

Verification results are recorded here after the documentation examples are checked. Your own environment, dependencies, and image cache may differ. Optional hosted Actions, public DNS/TLS, VM administration, and temporary-browser-profile exercises require separate verification by the learner.

Checked on Linux on 2026-12-09 using Docker Engine 29.10.1 and Docker Compose 5.8.1. These are authoring results, not learner completion marks.

| Check | Observed result |
| --- | --- |
| Markdown formatting | All 12 documents pass the repository's Prettier configuration. |
| Examples and navigation | All 43 Bash blocks parse; all five embedded Python heredoc programs parse; local file and heading links resolve. |
| Linux | HTTP response, process inspection, exported-variable behavior, intentional exit 2, and address-in-use failure observed. |
| Docker | Toy image builds, cache reuse/invalidation, a non-root runtime, and volume persistence across replacement verified. Startup connection resets required bounded retries, now included in the exercises. |
| Networking | Service-alias resolution, direct container HTTP, intentional DNS/port/localhost failures, and repair by adding network membership verified. |
| Calendo deployment | All three image targets built from the current workspace. Migrations completed, services became healthy, and Caddy published only the lab's loopback HTTP/HTTPS ports. |
| HTTPS and user flow | Explicit CA verification, login page, interactive administrator bootstrap, CSRF login, room creation, and booking creation passed. Session and booking survived full container recreation. |
| CI rehearsal | Container gate returned 0 and captured evidence; all three migrations replayed successfully against fresh temporary PostgreSQL; injected shell failure returned 23. Hosted Actions execution was not performed. |
| Delivery | Local registry push/pull, repository-specific digest selection, locked Calendo promotion, and toy v2-to-v1 rollback passed. Multiple repository digests were observed and the helper was corrected to avoid array-order assumptions. |
| Recovery | Custom-format dump restored into a separate database with matching synthetic records and the exclusion constraint. A separate API became ready against the restore. The small local restore rehearsal took four seconds, excluding detection and host provisioning. |
| Recovered application | The full HTTPS stack used the restored database successfully. Authenticated identity and booking matched; a repeated overlapping booking returned HTTP 409. The stack was then switched back to its original lab database. |
| Operations | Stopping the API produced HTTP 502; stopping PostgreSQL preserved liveness and produced readiness HTTP 503. Both recovered using the documented commands. |

The application lint/unit/integration/browser suites were not rerun as standalone checks for this documentation-only change; the actual image builds and targeted runtime exercises above were run. No hosted workflow, external domain, public certificate issuance, remote server, VM firewall change, browser-profile CA import, or installed alerting system was tested. Those optional extensions or design exercises are labeled in the guides. Existing unrelated working-tree changes were preserved, and no files under `docs/` were committed.

Authoring containers, networks, and synthetic-data volumes were removed after verification; the existing development PostgreSQL container remained running. Learning image caches and private generated evidence under `/tmp/calendo-learning/` were retained. You may inspect or reuse these files; the guide setup recreates its configuration and the first toy exercise rewrites its source.
