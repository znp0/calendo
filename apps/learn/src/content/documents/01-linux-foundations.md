# 01 — Linux foundations

## Objectives and prerequisites

Complete the [lab setup](README.md#set-up-your-lab-shell). Learn to identify a process, read its output, understand file permissions, and discover which address and port it listens on. Docker depends on these same operating-system mechanisms.

## Concepts

A process is a running program with a PID, an owner, an environment, open files, and an exit status. The shell starts a child process; `&` leaves it running in the background. Standard output and standard error are streams, so redirecting them into a file creates a basic log. Exit status zero normally means success; a nonzero status is evidence to investigate.

A service needs a listening socket before another process can connect. Binding to `127.0.0.1` limits access to the local network namespace. Binding to `0.0.0.0` listens on all IPv4 interfaces in that namespace. A host port can already be occupied even when the application you expected is stopped.

An environment variable belongs to a process and is inherited by children when exported. Changing it in your shell does not change a process that is already running. A file's owner and permission bits control who can read or execute it. A process also needs execute permission on parent directories to traverse a path.

CPU, memory, disk capacity, and file descriptors are finite. A slow request is a symptom, not a diagnosis. Look for resource pressure and logs before restarting something. In Calendo, Node processes run the web and API applications; PostgreSQL is another process with its own storage and failure modes.

## Exercise 1.1 — Find a running service

Predict which command will show a PID, which will show a listening socket, and what the HTTP response will contain. Use a Bash terminal with the common environment loaded.

```bash
mkdir -p "$LAB_ROOT/linux/public"
printf 'hello from Linux\n' > "$LAB_ROOT/linux/public/index.html"
python3 -m http.server 18080 --bind 127.0.0.1 \
  --directory "$LAB_ROOT/linux/public" > "$LAB_ROOT/linux/server.log" 2>&1 &
LAB_HTTP_PID=$!
printf '%s\n' "$LAB_HTTP_PID" > "$LAB_ROOT/linux/server.pid"
ps -p "$LAB_HTTP_PID" -o pid,ppid,user,args
curl --retry 5 --retry-all-errors --retry-delay 1 --fail http://127.0.0.1:18080/
ss -ltnp 'sport = :18080'
cat "$LAB_ROOT/linux/server.log"
```

Expect the response to contain `hello from Linux`, a listener on `127.0.0.1:18080`, and an HTTP request in the log. PID values and log timestamps vary. If the first server exits, inspect the log and existing listeners; do not terminate a process you do not own. Success: connect the response, socket, and process using evidence rather than guesses.

## Exercise 1.2 — Diagnose a failed process

Create a program that deliberately reports a missing configuration value. Predict why a shell assignment and an exported variable behave differently.

```bash
cat > "$LAB_ROOT/linux/check.py" <<'PY'
import os
import sys

value = os.environ.get("LEARNING_MESSAGE")
if not value:
    print("LEARNING_MESSAGE is required", file=sys.stderr)
    sys.exit(2)
print(value)
PY
unset LEARNING_MESSAGE
python3 "$LAB_ROOT/linux/check.py"
printf 'exit=%s\n' "$?"
LEARNING_MESSAGE='hello child'
python3 "$LAB_ROOT/linux/check.py"
printf 'exit=%s\n' "$?"
export LEARNING_MESSAGE
python3 "$LAB_ROOT/linux/check.py"
printf 'exit=%s\n' "$?"
chmod 600 "$LAB_ROOT/linux/check.py"
ls -l "$LAB_ROOT/linux/check.py"
```

Expect two exits with status 2 and then a successful message with status 0. `python3 file.py` needs read permission on the file; it does not require the script itself to be executable. Explain why the API validates environment values at startup instead of waiting for the first failed database query. Success: identify a failure by its output and exit status, then explain inheritance.

## Exercise 1.3 — Resolve a port conflict

Keep the first HTTP server running. Start a second instance in the foreground:

```bash
python3 -m http.server 18080 --bind 127.0.0.1 \
  --directory "$LAB_ROOT/linux/public"
printf 'exit=%s\n' "$?"
ss -ltnp 'sport = :18080'
df -h "$LAB_ROOT"
free -h
ps -p "$LAB_HTTP_PID" -o pid,%cpu,%mem,args
```

Expect the second server to report an address already in use. Decide whether the evidence points to a port conflict, full disk, or memory pressure. Independently start the second instance on port 18081, verify its response from another terminal, then stop it with Ctrl+C. Success: fix the conflict without killing the original server or changing the host firewall.

## Cleanup

In the terminal that started the first server, confirm that the recorded PID is still your Python lab process before terminating it. PIDs can be reused; do not blindly kill an old PID from a previous session.

```bash
ps -p "$LAB_HTTP_PID" -o pid,args
kill "$LAB_HTTP_PID"
wait "$LAB_HTTP_PID"
unset LEARNING_MESSAGE LAB_HTTP_PID
```

`wait` may report termination by signal; that is expected here. Keep the small files for your workbook. If you restart the guide later, start a new process and record its new PID.

## Explain before continuing

1. What evidence separates a program crash from a listening-port conflict?
2. Why does exporting a variable after startup not reconfigure an existing service?
3. Why might a process be alive while its HTTP endpoint is unavailable?
4. What changes when the same process runs inside a container?

Hints and explanations: [1.1–1.3](solutions.md#linux-11-13).

## References

- [Process inspection with ps](https://man7.org/linux/man-pages/man1/ps.1.html) explains process selection and output fields.
- [IP addresses and sockets](https://man7.org/linux/man-pages/man7/ip.7.html) explains binding addresses.
- [Bash environment](https://www.gnu.org/software/bash/manual/html_node/Environment.html) explains exported variables.
