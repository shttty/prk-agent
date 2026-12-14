#!/usr/bin/env bash
# PRK launcher: install dependencies, then run Gateway and Web from this checkout or the prk-agent npm package (its bin).
# Settings come from the environment or <PRK home>/prk.env (written once by install):
#   PRK_PYTHON           Python >= 3.9 used for the local target environment (default: python3)
#   PRK_WEB_HOST         Web listen address (default: 127.0.0.1)
#   PRK_WEB_PORT         Web starting port (default: 8787; increments +1 if busy unless strict)
#   PRK_WEB_STRICT_PORT  1/true to fail instead of incrementing a busy port
#   PRK_WEB_UI           0/false to run API-only (--no-ui)
#   PRK_WEB_AUTH         0/false to disable token auth (--no-auth)
#   PRK_SOCKET           Gateway socket (default: the Gateway's own default under TMPDIR)
set -euo pipefail

# npm links the package bin from another directory; resolve the link to find the package.
ROOT=$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)
PRK_HOME=${PRK_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/pi-remote-kernel}
[ ! -f "$PRK_HOME/prk.env" ] || . "$PRK_HOME/prk.env"
[[ "$PRK_HOME" = /* ]] || PRK_HOME=$PWD/$PRK_HOME
# pid files and logs live with the home: a global npm install may be read-only.
RUN=$PRK_HOME/run
# A built package ships compiled JavaScript (scripts/build-npm-package.sh); a checkout runs the TypeScript sources.
if [ -f "$ROOT/src/main.js" ]; then PACKAGED=true MAIN=$ROOT/src/main.js; else PACKAGED=false MAIN=$ROOT/src/main.ts; fi
PRK_PYTHON=${PRK_PYTHON:-python3}
PRK_WEB_HOST=${PRK_WEB_HOST:-}
PRK_WEB_PORT=${PRK_WEB_PORT:-}
export PRK_HOME
COMPONENTS=(gateway web)

die() { echo "prk: $*" >&2; exit 1; }

main() {
  case "${1:-}" in
    install) shift; install "$@" ;;
    ""|start) start ;;
    run) case "${2:-}" in gateway|web) run "$2" ;; *) die "usage: prk.sh run ${COMPONENTS[*]}" ;; esac ;;
    stop) stop ;;
    status) status ;;
    logs) case "${2:-}" in gateway|web) tail -n 100 -f "$RUN/$2.log" ;; *) die "usage: prk.sh logs ${COMPONENTS[*]}" ;; esac ;;
    *) die "usage: prk.sh install|start|stop|status|logs NAME|run NAME" ;;
  esac
}

install() {
  local confirmed=false kernelspec=()
  while [ "$#" -gt 0 ]; do
    case "$1" in
      --gateway-stopped) confirmed=true; shift ;;
      --kernelspec-directory)
        [ "$#" -ge 2 ] && [[ "$2" = /* ]] || die "--kernelspec-directory requires an absolute path"
        kernelspec=(--kernelspec-directory "$2"); shift 2 ;;
      *) die "usage: prk.sh install [--gateway-stopped] [--kernelspec-directory ABSOLUTE_PATH]" ;;
    esac
  done
  check_node
  running gateway && die "stop the Gateway before upgrading"
  if [ -d "$PRK_HOME" ] && [ "$confirmed" != true ]; then
    die "stop all Gateways using $PRK_HOME, then pass --gateway-stopped"
  fi
  check_python
  if [ "$PACKAGED" != true ]; then
    (cd "$ROOT" && env -u NODE_ENV npm ci --include=dev --no-audit --no-fund)
    (cd "$ROOT/web" && env -u NODE_ENV npm ci --include=dev --no-audit --no-fund && env -u NODE_ENV npm run -s build)
  fi
  init_home
  node "$ROOT/scripts/migrate-pienv.mjs" --home "$PRK_HOME" "${kernelspec[@]}" --gateway-stopped
  import_tools
  [ ! -f "$ROOT/plugins/packages.json" ] || node "$ROOT/scripts/install-plugins.mjs" --bundle "$ROOT/plugins" --agent-dir "$PRK_HOME/agent"
  if systemd_managed; then echo "Installed. prk.target runs this install: systemctl --user start prk.target"
  elif [ "$PACKAGED" = true ]; then echo "Installed. Configure a model provider; prk-agent start runs PRK"
  else echo "Installed. Configure a model provider, then: scripts/prk.sh start"; fi
  echo "  settings: $PRK_HOME/prk.env"
  echo "  provider: $PRK_HOME/agent/ (Pi agent dir: settings.json packages, provider config such as cliproxyapi.json)"
}

check_node() {
  command -v node >/dev/null || die "node >= 22.19 is required"
  node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=19)?0:1)' \
    || die "node >= 22.19 is required (found $(node --version))"
}

check_python() {
  command -v "$PRK_PYTHON" >/dev/null || die "Python >= 3.9 is required (set PRK_PYTHON)"
  "$PRK_PYTHON" -c 'import sys; sys.exit(sys.version_info < (3, 9))' || die "Python >= 3.9 is required (found $("$PRK_PYTHON" --version))"
  PRK_PYTHON=$("$PRK_PYTHON" -c 'import sys; print(sys.executable)')
}

# A fresh home gets one local instance on this machine; an existing home is left untouched.
init_home() {
  mkdir -p "$PRK_HOME/agent"
  [ ! -e "$PRK_HOME/config.json" ] && [ ! -e "$PRK_HOME/instances.json" ] \
    || die "legacy JSON configuration found; run node $ROOT/scripts/migrate-config-toml.mjs --home $PRK_HOME"
  # Bun is not bundled: a new home runs the extension host on the Gateway's own Node (import Bun, then switch).
  [ -f "$PRK_HOME/config.toml" ] || printf '[remoteHost]\nruntime = "node"\n' > "$PRK_HOME/config.toml"
  if [ ! -f "$PRK_HOME/instances.toml" ]; then
    (cd "$ROOT" && umask 077 && node --input-type=module - "$PRK_HOME/instances.toml" "$PRK_PYTHON" "$HOME" "$(hostname)" <<'EOF'
import { writeFileSync } from "node:fs";
import { stringify } from "smol-toml";
const [path, python, cwd, label] = process.argv.slice(2);
const instance = { id: "default", label, local: true, python, cwd };
writeFileSync(path, stringify({ instances: [instance] }), { mode: 0o600 });
EOF
    )
  fi
  [ -f "$PRK_HOME/prk.env" ] || cat > "$PRK_HOME/prk.env" <<'EOF'
# Sourced by scripts/prk.sh.
#PRK_PYTHON=python3
#PRK_WEB_HOST=127.0.0.1
#PRK_WEB_PORT=8787
EOF
}


# Copy a bundled artifact store only into a home that has no existing assets.
import_tools() {
  [ -f "$ROOT/assets/manifest.json" ] && [ -d "$ROOT/assets/store" ] || return 0
  [ ! -e "$PRK_HOME/assets" ] || return 0
  mkdir -p "$PRK_HOME/assets"
  cp -a "$ROOT/assets/manifest.json" "$ROOT/assets/store" "$PRK_HOME/assets/"
}

start() {
  ! systemd_managed || die "prk.target runs PRK here; use systemctl --user start prk.target (a prk.sh start would take its ports)"
  # A package's first start sets up a fresh home the way install does for a checkout.
  [ "$PACKAGED" != true ] || [ -d "$PRK_HOME" ] || install
  installed
  command -v curl >/dev/null && command -v setsid >/dev/null || die "start needs curl and setsid"
  mkdir -p "$RUN"
  local socket=()
  [ -z "${PRK_SOCKET:-}" ] || socket=(--socket "$PRK_SOCKET")
  component gateway; launch gateway "${CMD[@]}"
  # The web command exits when no Gateway answers; a first start also installs the agent's provider packages.
  wait_until gateway 600 node "$MAIN" attach workbench "${socket[@]}"
  local log_offset=0 already=false
  if running web; then already=true
  elif [ -f "$RUN/web.log" ]; then log_offset=$(wc -l < "$RUN/web.log"); fi
  component web; launch web "${CMD[@]}"
  local web_url
  web_url=$(wait_web_url "$log_offset" "$already")
  local probe_url=${web_url/#"http://0.0.0.0:"/http://127.0.0.1:}
  probe_url=${probe_url/#"http://[::]:"/http://[::1]:}
  wait_http web "$probe_url/api/workbench" "200|401"
  echo "PRK is up: $web_url/"
  local login_line
  login_line=$(tail -n "+$((log_offset + 1))" "$RUN/web.log" 2>/dev/null | grep -E 'Web auth (login|enabled|disabled)' | tail -n 1 || true)
  [ -z "$login_line" ] || echo "$login_line"
}

# One component in the foreground, for a service manager (scripts/systemd/); it owns restarts and logs.
run() {
  installed
  component "$1"
  exec "${CMD[@]}"
}

# The scripts/systemd units run this checkout through `prk.sh run`.
systemd_managed() { command -v systemctl >/dev/null && systemctl --user cat prk.target >/dev/null 2>&1; }

installed() {
  [ -d "$ROOT/node_modules" ] || die "run scripts/prk.sh install first"
  if [ "${PRK_WEB_UI:-}" != 0 ] && [ "${PRK_WEB_UI:-}" != false ]; then
    [ -d "$ROOT/web/dist" ] || die "run scripts/prk.sh install first"
  fi
}

# Sets CMD to the command line of a component; start and run share it.
component() {
  local socket=() web_flags=()
  [ -z "${PRK_SOCKET:-}" ] || socket=(--socket "$PRK_SOCKET")
  [ -z "${PRK_WEB_HOST:-}" ] || web_flags+=(--host "$PRK_WEB_HOST")
  [ -z "${PRK_WEB_PORT:-}" ] || web_flags+=(--port "$PRK_WEB_PORT")
  [ "${PRK_WEB_STRICT_PORT:-}" = 1 ] || [ "${PRK_WEB_STRICT_PORT:-}" = true ] && web_flags+=(--strict-port) || true
  [ "${PRK_WEB_UI:-}" = 0 ] || [ "${PRK_WEB_UI:-}" = false ] && web_flags+=(--no-ui) || true
  [ "${PRK_WEB_AUTH:-}" = 0 ] || [ "${PRK_WEB_AUTH:-}" = false ] && web_flags+=(--no-auth) || true
  case "$1" in
    gateway) CMD=(node "$MAIN" gateway "${socket[@]}") ;;
    web) CMD=(node "$MAIN" web "${web_flags[@]}" "${socket[@]}") ;;
  esac
}

launch() {
  local name=$1; shift
  if running "$name"; then echo "$name already running (pid $(cat "$RUN/$name.pid"))"; return; fi
  setsid "$@" >> "$RUN/$name.log" 2>&1 < /dev/null &
  echo $! > "$RUN/$name.pid"
}

# Waits for the Web listener log line (capturing any +1 shifted port) and echoes the bound URL.
wait_web_url() {
  local offset=$1 already=$2 line url
  for _ in $(seq 120); do
    running web || die "web exited; see $RUN/web.log"
    if [ "$already" = true ]; then
      line=$(grep -E 'Web ready at http://[^ ;]+' "$RUN/web.log" 2>/dev/null | tail -n 1 || true)
    else
      line=$(tail -n "+$((offset + 1))" "$RUN/web.log" 2>/dev/null | grep -E 'Web ready at http://[^ ;]+' | tail -n 1 || true)
    fi
    if [ -n "$line" ]; then
      url=$(printf '%s\n' "$line" | sed -E 's/.*Web ready at (http:\/\/[^ ;]+).*/\1/')
      printf '%s\n' "$url"
      return
    fi
    sleep 0.5
  done
  die "web is not ready after 60s; see $RUN/web.log"
}

# Waits until the URL answers with a status matching the pattern.
wait_http() {
  local name=$1 url=$2 expected=$3
  wait_until "$name" 120 bash -c '[[ $(curl -s -o /dev/null -w "%{http_code}" "$1") =~ ^($2)$ ]]' _ "$url" "$expected"
}

# Polls a readiness command every half second, failing early when the component's process is gone.
wait_until() {
  local name=$1 tries=$2; shift 2
  for _ in $(seq "$tries"); do
    running "$name" || die "$name exited; see $RUN/$name.log"
    "$@" >/dev/null 2>&1 && return
    sleep 0.5
  done
  die "$name is not ready after $((tries / 2))s; see $RUN/$name.log"
}

running() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid")" 2>/dev/null; }

# Reverse start order; each component runs in its own process group (setsid), so children stop with it.
stop() {
  local name pid
  for name in web gateway; do
    running "$name" || { rm -f "$RUN/$name.pid"; continue; }
    pid=$(cat "$RUN/$name.pid")
    kill -TERM -- "-$pid" 2>/dev/null || true
    for _ in $(seq 40); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
    kill -0 "$pid" 2>/dev/null && kill -KILL -- "-$pid" 2>/dev/null
    rm -f "$RUN/$name.pid"
    echo "stopped $name"
  done
}

status() {
  local name
  for name in "${COMPONENTS[@]}"; do
    if running "$name"; then echo "$name: running (pid $(cat "$RUN/$name.pid"))"; else echo "$name: stopped"; fi
  done
}

main "$@"
