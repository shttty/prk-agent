#!/usr/bin/env bash
# PRK launcher: install dependencies, then run Gateway and Web in the foreground, from this checkout or the
# prk-agent npm package (its bin). How long PRK runs and whether it restarts is up to whoever starts it.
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
# A built package ships compiled JavaScript (scripts/build-npm-package.sh); a checkout runs the TypeScript sources.
if [ -f "$ROOT/src/main.js" ]; then PACKAGED=true MAIN=$ROOT/src/main.js LAUNCHER=prk-agent
else PACKAGED=false MAIN=$ROOT/src/main.ts LAUNCHER=scripts/prk.sh; fi
PRK_PYTHON=${PRK_PYTHON:-python3}
PRK_WEB_HOST=${PRK_WEB_HOST:-}
PRK_WEB_PORT=${PRK_WEB_PORT:-}
export PRK_HOME

die() { echo "prk: $*" >&2; exit 1; }

main() {
  case "${1:-}" in
    "") up ;;
    install) shift; install "$@" ;;
    run) case "${2:-}" in gateway|web) run "$2" ;; *) die "usage: $LAUNCHER run gateway|web" ;; esac ;;
    *) die "usage: $LAUNCHER [install [OPTIONS] | run gateway|web]; without arguments it runs Gateway and Web in the foreground" ;;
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
      *) die "usage: $LAUNCHER install [--gateway-stopped] [--kernelspec-directory ABSOLUTE_PATH]" ;;
    esac
  done
  check_node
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
  else echo "Installed. Configure a model provider, then run: $LAUNCHER"; fi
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

# Gateway, then Web, in the foreground of this terminal with prefixed logs. Ctrl-C, TERM or a closed terminal stops
# both, Web first; either one exiting stops the other and fails. Keeping PRK alive is left to whoever runs this.
up() {
  ! systemd_managed || die "prk.target runs PRK here; use systemctl --user start prk.target (running it here too would take its ports)"
  # A package's first run sets up a fresh home the way install does for a checkout.
  [ "$PACKAGED" != true ] || [ -d "$PRK_HOME" ] || install
  installed
  command -v setsid >/dev/null || die "setsid (util-linux) is required"
  local socket=()
  [ -z "${PRK_SOCKET:-}" ] || socket=(--socket "$PRK_SOCKET")
  trap 'shutdown 0' INT TERM HUP
  component gateway; spawn gateway; GATEWAY=$!
  # The web command exits when no Gateway answers; a first start also installs the agent's provider packages.
  until node "$MAIN" attach workbench "${socket[@]}" >/dev/null 2>&1; do
    kill -0 "$GATEWAY" 2>/dev/null || shutdown 1 "gateway exited"
    sleep 0.5
  done
  component web; spawn web; WEB=$!
  while kill -0 "$GATEWAY" 2>/dev/null && kill -0 "$WEB" 2>/dev/null; do sleep 0.5; done
  shutdown 1 "a component exited"
}

# setsid keeps the terminal's signals away from the component so that shutdown stops them in order; sed ignores them too.
spawn() { setsid "${CMD[@]}" < /dev/null > >(trap '' INT HUP; exec sed -u "s/^/[$1] /") 2>&1 & }

shutdown() {
  # A second Ctrl-C (npx forwards one more) must not cut the ordered stop short; it is bounded below.
  trap '' INT TERM HUP
  [ -z "${2:-}" ] || echo "prk: $2; stopping" >&2
  stop_component "${WEB:-}" 10
  # The Gateway closes its kernels itself on TERM.
  stop_component "${GATEWAY:-}" 60
  exit "$1"
}

stop_component() {
  local pid=$1 seconds=$2
  [ -n "$pid" ] && kill -TERM "$pid" 2>/dev/null || return 0
  for _ in $(seq $((seconds * 4))); do kill -0 "$pid" 2>/dev/null || return 0; sleep 0.25; done
  echo "prk: pid $pid did not stop within ${seconds}s; killing its process group" >&2
  kill -KILL -- "-$pid" 2>/dev/null || true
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

# Sets CMD to the command line of a component; up and run share it.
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


main "$@"
