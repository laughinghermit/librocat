#!/usr/bin/env bash
# Every e2e suite in one pass, on a throwaway local stack: a git
# worktree of REF (default HEAD) with its own install, an anonymous local
# Convex backend, the fake AI Gateway (tests/fake-gateway.ts), and the
# site, built and served. The worktree leaves this checkout's
# apps/web/.env.local alone. Everything stops and the worktree goes when the
# run ends; the logs stay unless every suite passes. docs/cloud.md §Local
# development has the same steps by hand.
# It runs on GitHub's runners for every pull request (.github/workflows/
# e2e.yml: the browser suite and the API suites in two jobs), not on a
# laptop: a stack has taken laptops down. Only on a machine with memory to
# spare, one suite or browser file at a time, with E2E_JOBS=1. One run per
# machine: a second stops at once.
#   pnpm run e2e                  # HEAD: a worktree sees commits only
#   pnpm run e2e origin/<branch>  # a pull request's branch, after git fetch
#   pnpm run e2e mcp limits       # only these suites (names below), of HEAD
#   pnpm run e2e tree team        # only these browser files (browser/<name>.e2e.ts)
#   pnpm run e2e browser          # every browser file; `api`: every other suite
#   E2E_SERVE=1 pnpm run e2e      # start the stack and keep it up, for a bug
#                                 # bash (browser/README.md); Ctrl-C stops it
# The suites run side by side, in two waves: those that use the fake
# gateway, then, with its key removed, those that expect no cataloging.
# The browser suite needs the key (it asks Libro), so it is in the first.
# Each makes its own people and libraries, so none waits on another.
# The browser suite (browser/, TesterArmy's e2e) uses exact steps only, so
# it calls no model and needs no token: it runs with --strict-cache, and an
# agent step added to it fails instead of reaching a model. Agents are for
# the bug bash (`e2e explore`, browser/README.md).
# Takes the first free of 3210, 3230 or 3250 (and the next port) for Convex,
# of 8787, 8797 or 8807 for the fake gateway, and of 3100, 3200 or 3300 for
# the site (3000 and 3001 are left to dev servers).
#   E2E_JOBS=3       test files at once, and browsers at once (each about
#                    1 GB at peak); the run refuses to start without
#                    3 GB + 1 GB a job of free memory
#   E2E_NEXT=build   the site built and served (default); dev: `next dev`,
#                    which starts sooner but compiles each page on its first visit
#   E2E_IN_PLACE=1   run in this checkout, already installed (GitHub)
#   E2E_MEMORY_MAX=8G  the ceiling of the run's systemd scope, where there is one
#   E2E_RUN_DIR      where the run's files go (~/.cache/le2e; never /tmp,
#                    which is often memory)
set -euo pipefail

# The first wave runs with the fake gateway's key on the deployment; the
# second without it. A suite is a file in apps/web/tests, or browser.
wave1=(reference libro mcp limits limits-catalog probe account browser)
wave2=(dashboard dashboard-teams dashboard-grace approvals compat history oauth)
repo=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
ref=HEAD
picked=()
# Browser spec files by name (tree, or tree.e2e.ts): only these of browser/.
specs=()
for arg in "$@"; do
  case " ${wave1[*]} ${wave2[*]} " in
  *" $arg "*) picked+=("$arg") ;;
  *)
    if [ "$arg" = "--" ]; then
      continue
    elif [ "$arg" = api ]; then
      # Every suite but browser: GitHub's second job.
      for s in "${wave1[@]}" "${wave2[@]}"; do
        if [ "$s" != browser ]; then picked+=("$s"); fi
      done
    elif [[ "$arg" =~ ^[a-z-]+(\.e2e\.ts)?$ && -f "$repo/apps/web/browser/${arg%.e2e.ts}.e2e.ts" ]]; then
      specs+=("browser/${arg%.e2e.ts}.e2e.ts")
    else
      ref=$arg
    fi
    ;;
  esac
done
if [ "${#specs[@]}" -gt 0 ] && [[ " ${picked[*]} " != *" browser "* ]]; then picked+=(browser); fi
# wanted NAME: whether this run runs suite NAME (every one when none is named).
wanted() { [ "${#picked[@]}" -eq 0 ] || [[ " ${picked[*]} " == *" $1 "* ]]; }

# One run per machine: a stack is a Convex backend, a built site and up to
# E2E_JOBS headless browsers, and two at once have run a laptop out of
# memory. A second run stops here; it never starts a stack beside the first.
jobs=${E2E_JOBS:-3}
if ! [[ "$jobs" =~ ^[1-9][0-9]*$ ]]; then
  echo "e2e: E2E_JOBS must be a whole number above 0" >&2
  exit 2
fi
if [ -z "${LIBROCAT_E2E_SCOPED:-}" ]; then
  lock="${XDG_RUNTIME_DIR:-/tmp}/librocat-e2e.lock"
  exec 9>>"$lock"
  if ! flock -n 9; then
    echo "e2e: another e2e run holds the lock ($lock): wait for it to finish" >&2
    exit 2
  fi
  # Memory: the stack and E2E_JOBS suites and browser workers at their peak
  # (docs/cloud.md has the measurements), with room to spare.
  need=$((3072 + jobs * 1024))
  free=$(awk '/^MemAvailable:/ { print int($2 / 1024) }' /proc/meminfo 2>/dev/null || echo "")
  if [ -n "$free" ] && [ "$free" -lt "$need" ]; then
    echo "e2e: ${free} MB of memory is free and E2E_JOBS=$jobs needs ${need} MB: close something, or run with a lower E2E_JOBS" >&2
    exit 2
  fi
  # Where systemd runs user scopes (most Linux desktops), the whole run goes
  # in one with a memory ceiling: a runaway run is killed alone, not the
  # machine, and every process it started can be found and stopped.
  if systemd-run --user --scope --quiet true >/dev/null 2>&1; then
    export LIBROCAT_E2E_SCOPED=1
    exec systemd-run --user --scope --quiet --unit "librocat-e2e-$$" \
      -p MemoryMax="${E2E_MEMORY_MAX:-8G}" -p MemorySwapMax=0 bash "$0" "$@"
  fi
fi
commit=$(git -C "$repo" rev-parse --verify --quiet "$ref^{commit}") || {
  echo "e2e: no commit named $ref" >&2
  exit 2
}
# Taken on either loopback address: a dev server may listen on ::1 only.
taken() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null || (exec 3<>"/dev/tcp/::1/$1") 2>/dev/null; }
# The local Convex backend takes a port and the next one; the fake gateway one.
# The first free of each: a dev stack may hold the usual ones.
convex_port=""
for port in 3210 3230 3250; do
  if ! taken "$port" && ! taken "$((port + 1))"; then
    convex_port=$port
    break
  fi
done
gateway_port=""
for port in 8787 8797 8807; do
  if ! taken "$port"; then
    gateway_port=$port
    break
  fi
done
if [ -z "$convex_port" ] || [ -z "$gateway_port" ]; then
  echo "e2e: ports 3210-3211, 3230-3231 and 3250-3251 (Convex) or 8787, 8797 and 8807 (the fake gateway) are all in use; free one" >&2
  exit 2
fi
convex_url="http://127.0.0.1:$convex_port"
gateway="http://127.0.0.1:$gateway_port"
site_port=""
for port in 3100 3200 3300; do
  if ! taken "$port"; then
    site_port=$port
    break
  fi
done
if [ -z "$site_port" ]; then
  echo "e2e: ports 3100, 3200 and 3300 are all in use; free one for the site" >&2
  exit 2
fi
site="http://localhost:$site_port"

# The run's directory: its worktree (node_modules, the build, Convex's data),
# logs, and the browsers' profiles. On disk, since /tmp is often memory,
# and short: the local Convex backend makes a unix socket under TMPDIR, and
# a socket's path can't pass 107 bytes.
base=${E2E_RUN_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/le2e}
mkdir -p "$base"
if [ "$(df --output=fstype "$base" 2>/dev/null | tail -1)" = tmpfs ]; then
  echo "e2e: $base is in memory (tmpfs); set E2E_RUN_DIR to a folder on disk" >&2
  exit 2
fi
# The lock says no other run is live: what earlier runs left goes, but the
# newest one's logs (a run that passes leaves nothing).
# shellcheck disable=SC2012
for old in $(ls -1dt "$base"/?????? 2>/dev/null | tail -n +2) "${TMPDIR:-/tmp}"/librocat-e2e.*; do
  if [ -d "$old" ]; then rm -rf "$old"; fi
done
for old in "$base"/??????/tree; do
  if [ -d "$old" ]; then rm -rf "$old"; fi
done
git -C "$repo" worktree prune
logs=$(mktemp -d "$base/XXXXXX")
tree="$logs/tree"
# E2E_IN_PLACE=1 (GitHub): run in this checkout, already installed, instead
# of a worktree with its own install. It writes apps/web/.env.local and
# .convex: only for a throwaway checkout.
if [ "${E2E_IN_PLACE:-}" = "1" ]; then tree=$repo; fi
mkdir "$logs/t"
export TMPDIR="$logs/t"
pids=()
# The suites running now, NAME:PID; each leaves this list once waited for.
running=()
failed=1
# PID and every process below it: what one service started, and nothing else.
tree_of() {
  local all p c
  local queue=("$1") out=()
  all=$(ps -eo pid=,ppid=)
  while [ "${#queue[@]}" -gt 0 ]; do
    p=${queue[0]}
    queue=("${queue[@]:1}")
    out+=("$p")
    for c in $(awk -v p="$p" '$2 == p { print $1 }' <<<"$all"); do queue+=("$c"); done
  done
  echo "${out[@]}"
}
stop() {
  # Only what this run started: a port can change hands while it runs.
  for entry in ${running[@]+"${running[@]}"}; do
    # shellcheck disable=SC2046
    kill -TERM $(tree_of "${entry#*:}") 2>/dev/null || true
  done
  for pid in ${pids[@]+"${pids[@]}"}; do
    # shellcheck disable=SC2046
    kill -TERM $(tree_of "$pid") 2>/dev/null || true
  done
  # In the run's own scope, anything left (a browser whose parent died) is
  # ours too: everything in it but this shell.
  if [ -n "$cgroup" ] && [ -r "$cgroup/cgroup.procs" ]; then
    # Read without a subshell, which would be in the scope too.
    local p tries=0 all=() procs=() peak=0
    while :; do
      mapfile -t all <"$cgroup/cgroup.procs"
      procs=()
      for p in "${all[@]}"; do if [ "$p" != "$$" ]; then procs+=("$p"); fi; done
      if [ "${#procs[@]}" -eq 0 ] || [ "$tries" -ge 10 ]; then break; fi
      sleep 0.5
      tries=$((tries + 1))
    done
    for p in ${procs[@]+"${procs[@]}"}; do kill -KILL "$p" 2>/dev/null || true; done
    read -r peak <"$cgroup/memory.peak" || true
    peak=$((peak / 1048576))
    if [ "$peak" -gt 0 ]; then echo "e2e: peak memory ${peak} MB (E2E_JOBS=$jobs)"; fi
  fi
  if [ -d "$logs" ]; then echo "e2e: the run took $(du -sm "$logs" | cut -f1) MB of disk in $base"; fi
  if [ "$tree" != "$repo" ]; then
    git -C "$repo" worktree remove --force "$tree" 2>/dev/null || true
    git -C "$repo" worktree prune
  fi
  if [ "$failed" -eq 0 ]; then rm -rf "$logs"; else echo "e2e: logs in $logs" >&2; fi
}
cgroup=""
if [ -n "${LIBROCAT_E2E_SCOPED:-}" ]; then
  cgroup="/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)"
fi
trap stop EXIT
# Ctrl-C and kill end the run the same way: through stop.
trap 'exit 130' INT
trap 'exit 143' TERM HUP

# start NAME COMMAND...: run a service in the background, its output in NAME.log.
start() {
  local name=$1
  shift
  "$@" >"$logs/$name.log" 2>&1 &
  pids+=("$!")
}
# wait_for SECONDS WHAT COMMAND...: poll until COMMAND succeeds.
wait_for() {
  local deadline=$((SECONDS + $1)) what=$2
  shift 2
  until "$@" >/dev/null 2>&1; do
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "e2e: timed out waiting for $what" >&2
      exit 1
    fi
    sleep 1
  done
}

echo "e2e: $(git -C "$repo" log --oneline -1 "$commit")"
if [ "$tree" != "$repo" ]; then
  git -C "$repo" worktree add --quiet --detach "$tree" "$commit"
  (cd "$tree" && pnpm install --frozen-lockfile --prefer-offline) >"$logs/install.log" 2>&1 || {
    echo "e2e: pnpm install failed, see install.log" >&2
    exit 1
  }
fi

# The anonymous deployment keeps its state in the worktree's apps/web/.convex,
# so every run starts from an empty one and leaves nothing behind.
cd "$tree/apps/web"
export CONVEX_AGENT_MODE=anonymous
convex() { node_modules/.bin/convex "$@" >>"$logs/cli.log" 2>&1; }
start convex node_modules/.bin/convex dev --typecheck=disable \
  --local-cloud-port "$convex_port" --local-site-port "$((convex_port + 1))"
wait_for 300 "the local Convex backend" curl -sf "$convex_url/version"
wait_for 60 "the local deployment in .env.local" grep -q '^CONVEX_DEPLOYMENT=' .env.local
wait_for 60 "the deployment's URL in .env.local" grep -q '^NEXT_PUBLIC_CONVEX_URL=' .env.local
# The site builds (E2E_NEXT=build, the default) while the functions push: it
# needs only the deployment's URL. No page waits on a compile in a test.
build=""
if [ "${E2E_NEXT:-build}" = build ]; then
  built_from=$SECONDS
  node_modules/.bin/next build >"$logs/build.log" 2>&1 &
  build=$!
  pids+=("$build")
fi
convex env set SITE_URL "$site"
convex env set BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
convex env set AUTH_DEV_LOG_CODES 1
convex env set LIBROCAT_E2E 1
convex env set LIBROCAT_AI_GATEWAY_URL "$gateway/v1"
convex env set AI_GATEWAY_API_KEY test
# The reading list and source watch fetch a test page this process serves.
convex env set LIBROCAT_FETCH_PRIVATE 1
# The first push stopped on the missing SITE_URL: push again.
offset=$(wc -c <"$logs/convex.log")
touch convex/schema.ts
# grep without -q reads to the end, so pipefail never sees a broken pipe.
pushed() { tail -c +"$((offset + 1))" "$logs/convex.log" | grep 'Convex functions ready'; }
wait_for 120 "the Convex functions" pushed

LIBROCAT_FAKE_GATEWAY_PORT=$gateway_port start fake-gateway node tests/fake-gateway.ts
# The site: served from its build, or under `next dev` (E2E_NEXT=dev), which
# starts sooner but compiles each page on its first visit.
if [ -n "$build" ]; then
  wait "$build" || {
    echo "e2e: next build failed, see build.log" >&2
    exit 1
  }
  echo "e2e: the site built in $((SECONDS - built_from))s"
  start next node_modules/.bin/next start -p "$site_port"
else
  start next node_modules/.bin/next dev -p "$site_port"
fi
wait_for 60 "the fake gateway" curl -s -o /dev/null "$gateway/"
wait_for 180 "the site" curl -sf -o /dev/null "$site/"
# The site that answers must be this one, not an app that took the port meanwhile.
ours() { curl -sf "$site/.well-known/oauth-protected-resource/mcp" | grep "\"$site/mcp\""; }
if ! ours >/dev/null 2>&1; then
  echo "e2e: another app answers on port $site_port; stop it, and run again" >&2
  exit 1
fi
echo "e2e: the site is $site"

export LIBROCAT_E2E_CLI_CWD="$tree/apps/web" LIBROCAT_E2E_CONVEX_URL="$convex_url"
export LIBROCAT_FAKE_GATEWAY_URL="$gateway"
export LIBROCAT_E2E_SITE_URL="$site"
# Emailed codes go to the Convex log here (AUTH_DEV_LOG_CODES): the browser
# suite reads them from it.
export LIBROCAT_E2E_CONVEX_LOG="$logs/convex.log" E2E_TELEMETRY_DISABLED=1
mcp="$site/mcp"

if [ "${E2E_SERVE:-}" = "1" ]; then
  echo "e2e: serving $site (Convex $convex_url, logs in $logs); Ctrl-C stops it"
  echo "e2e: in $tree/apps/web, with LIBROCAT_E2E_CLI_CWD=$tree/apps/web LIBROCAT_E2E_SITE_URL=$site LIBROCAT_E2E_CONVEX_URL=$convex_url LIBROCAT_E2E_CONVEX_LOG=$logs/convex.log"
  failed=0
  wait
  exit 0
fi
status=0
# suite NAME VAR=VALUE...: start one suite in the background, its output in
# NAME.log: a test file in apps/web/tests, or browser (browser/, the app in
# Chromium as a person uses it).
suite() {
  local name=$1
  shift
  wanted "$name" || return 0
  # At most E2E_JOBS test files at once beside the browser suite.
  local entry alive
  while [ "$name" != browser ]; do
    alive=0
    for entry in ${running[@]+"${running[@]}"}; do
      if [ "${entry%%:*}" != browser ] && kill -0 "${entry#*:}" 2>/dev/null; then alive=$((alive + 1)); fi
    done
    if [ "$alive" -lt "$jobs" ]; then break; fi
    sleep 1
  done
  (
    from=$SECONDS
    cd "$tree/apps/web"
    code=0
    if [ "$name" = browser ]; then
      # A file's tests run in turn on one worker, and a worker is a browser.
      env "$@" pnpm exec e2e run --strict-cache --target desktop --exclude-tag bugbash,screens \
        --workers "$jobs" --reporter list ${specs[@]+"${specs[@]}"} >"$logs/$name.log" 2>&1 ||
        code=$?
    else
      env "$@" pnpm exec vitest run --reporter=verbose "tests/$name.e2e.test.ts" >"$logs/$name.log" 2>&1 ||
        code=$?
    fi
    echo "$((SECONDS - from))" >"$logs/$name.seconds"
    exit "$code"
  ) &
  running+=("$name:$!")
}
# finish [NAME...]: wait for the suites started, but those named, and say how
# each went. A skipped test in apps/web/tests counts as a failure, since it
# means a variable is missing.
finish() {
  local entry name code tests mark seconds failing kept=()
  for entry in ${running[@]+"${running[@]}"}; do
    name=${entry%%:*}
    if [[ " $* " == *" $name "* ]]; then
      kept+=("$entry")
      continue
    fi
    code=0
    wait "${entry#*:}" || code=$?
    tests=$(grep -E '^ *Tests ' "$logs/$name.log" | tail -1 | sed 's/^ *Tests *//' || true)
    mark=ok
    if [ "$code" -ne 0 ] || [ -z "$tests" ]; then
      mark=FAIL
    elif [ "$name" != browser ] && grep -qE 'failed|skipped' <<<"$tests"; then
      mark=FAIL
    fi
    seconds=$(cat "$logs/$name.seconds" 2>/dev/null || echo "?")
    printf 'e2e: %-4s %-15s %-14s %4ss\n' "$mark" "$name" "${tests:-no result, see $name.log}" "$seconds"
    # The failing tests by name (vitest and e2e both mark them ×).
    failing=""
    if [ "$mark" = FAIL ]; then
      status=1
      failing=$(grep -E '^ *× ' "$logs/$name.log" | sed 's/^ *× *//' | sort -u | head -20 || true)
      if [ -n "$failing" ]; then sed 's/^/e2e:        × /' <<<"$failing"; fi
    fi
    # On GitHub, the same in the run's summary.
    if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
      echo "| $mark | $name | ${tests:-no result} | ${seconds}s |" >>"$GITHUB_STEP_SUMMARY"
      if [ -n "$failing" ]; then
        sed 's/^/| | × /; s/$/ | | |/' <<<"$failing" >>"$GITHUB_STEP_SUMMARY"
      fi
    fi
  done
  running=(${kept[@]+"${kept[@]}"})
}

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  printf '| | suite | tests | time |\n|---|---|---|---|\n' >>"$GITHUB_STEP_SUMMARY"
fi
token=""
if wanted mcp; then
  token=$(node_modules/.bin/convex run dev:issueTestAccessToken '{"plan":"individual"}' 2>>"$logs/cli.log" |
    node -p 'JSON.parse(require("node:fs").readFileSync(0, "utf8")).token')
fi
# The browser suite, the longest, starts first and ends the first wave: it
# asks Libro and runs Libro's review (concepts.e2e.ts, home.e2e.ts), which
# need the gateway key the second wave takes away.
suite browser
# The longest first, so the last to start are short.
suite limits LIBROCAT_FAKE_GATEWAY=1
suite limits-catalog LIBROCAT_FAKE_GATEWAY=1
suite mcp LIBROCAT_MCP_URL="$mcp" LIBROCAT_FAKE_GATEWAY=1 LIBROCAT_MCP_TOKEN="$token"
suite libro LIBROCAT_FAKE_GATEWAY=1
suite account LIBROCAT_MCP_URL="$mcp"
suite reference LIBROCAT_FAKE_GATEWAY=1
suite probe LIBROCAT_FAKE_GATEWAY=1
finish

# The dashboard suites expect no cataloging, so the gateway key goes first.
convex env remove AI_GATEWAY_API_KEY
suite dashboard
suite dashboard-teams
suite dashboard-grace
suite oauth LIBROCAT_MCP_URL="$mcp"
suite approvals
suite history
suite compat
finish

failed=$status
if [ "$status" -eq 0 ]; then echo "e2e: every suite passed in ${SECONDS}s"; fi
exit "$status"
