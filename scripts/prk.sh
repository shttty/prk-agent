#!/usr/bin/env bash
# PRK launcher: install dependencies, then run the Gateway (with its HTTP API and Web UI) in the foreground, from this
# checkout or the prk-agent npm package (its bin). `service install` hands that same run to a systemd user unit.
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
    ""|--*) up "$@" ;;
    install) shift; install "$@" ;;
    service) [ "${2:-}" = install ] && [ "$#" -eq 2 ] || die "usage: $LAUNCHER service install"; service_install ;;
    *) die "usage: $LAUNCHER [--no-ui | --no-http] | install [OPTIONS] | service install" ;;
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
  echo "Installed. Configure a model provider, then run: $LAUNCHER"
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

# The Gateway in the foreground of this terminal, serving its socket, the HTTP API and the Web UI from one process
# (--no-ui: API only, --no-http: socket only). Keeping it alive is up to whoever runs it, such as `service install`.
up() {
  ! service_running || in_service || die "prk-agent.service already runs PRK here (a second copy would take its ports); use systemctl --user restart prk-agent, journalctl --user -u prk-agent -f"
  # A package's first run sets up a fresh home the way install does for a checkout.
  [ "$PACKAGED" != true ] || [ -d "$PRK_HOME" ] || install
  installed "$@"
  local socket=()
  [ -z "${PRK_SOCKET:-}" ] || socket=(--socket "$PRK_SOCKET")
  export PRK_WEB_HOST PRK_WEB_PORT PRK_WEB_STRICT_PORT PRK_WEB_UI PRK_WEB_AUTH
  exec node "$MAIN" gateway "${socket[@]}" "$@"
}

service_running() { command -v systemctl >/dev/null && systemctl --user is-active --quiet prk-agent.service; }
in_service() { grep -q '/prk-agent\.service$' /proc/self/cgroup 2>/dev/null; }

# A user unit running the global install's `prk-agent` with no arguments. A unit has neither nvm's nor npm's PATH,
# so it gets the absolute bin and this node's directory; a non-default PRK home is written in too.
service_install() {
  [ "$PACKAGED" = true ] && command -v npm >/dev/null && [ "$ROOT" = "$(readlink -f "$(npm root -g)/prk-agent")" ] \
    || die "service install needs the global npm install (not npx or a checkout): npm i -g prk-agent, then prk-agent service install"
  check_node
  command -v systemctl >/dev/null || die "service install needs systemd (systemctl)"
  local bin unit environment
  bin=$(npm prefix -g)/bin/prk-agent
  [ -x "$bin" ] || die "$bin is missing; reinstall with npm i -g prk-agent"
  environment="Environment=\"PATH=$(dirname "$(command -v node)"):/usr/local/bin:/usr/bin:/bin\""
  [ "$PRK_HOME" = "$HOME/.config/pi-remote-kernel" ] || environment+=$'\n'"Environment=\"PRK_HOME=$PRK_HOME\""
  unit=${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/prk-agent.service
  mkdir -p "$(dirname "$unit")"
  cat > "$unit" <<EOF
# Written by prk-agent service install.
[Unit]
Description=PRK Gateway with its HTTP API and Web UI (prk-agent)

[Service]
$environment
ExecStart="$bin"
Restart=on-failure
# TERM goes to the Gateway alone; it closes its sessions, kernels and terminals itself.
KillMode=mixed

[Install]
WantedBy=default.target
EOF
  systemctl --user daemon-reload
  systemctl --user enable --now prk-agent.service
  echo "Installed $unit; it runs $bin"
  echo "  logs: journalctl --user -u prk-agent -f   upgrade: npm i -g prk-agent@latest && systemctl --user restart prk-agent"
  echo "  keep it running while logged out: loginctl enable-linger \"\$USER\""
}

installed() {
  [ -d "$ROOT/node_modules" ] || die "run $LAUNCHER install first"
  case " $* " in *" --no-ui "*|*" --no-http "*) return ;; esac
  [ "${PRK_WEB_UI:-}" = 0 ] || [ "${PRK_WEB_UI:-}" = false ] || [ -d "$ROOT/web/dist" ] || die "run $LAUNCHER install first"
}

main "$@"
