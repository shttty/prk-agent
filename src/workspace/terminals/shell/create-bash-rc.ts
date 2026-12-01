import { LOGIN_PROFILES } from "./login-profiles.ts";
import { withSsh } from "./with-ssh.ts";
import { INHERITED_TERMINAL_IDENTITY, TERMINAL_IDENTITY } from "./terminal-identity-constants.ts";

// Both terminal owners use the same profiles, user hooks and shell markers.
export function createBashRc(modelSettings = ""): string {
  return withSsh(LOGIN_PROFILES + modelSettings + String.raw`
unset __prk_rcfile
shopt -s huponexit
__prk_debug_declaration=$(trap -p DEBUG)
trap - DEBUG
export COLORTERM=${TERMINAL_IDENTITY.COLORTERM}
# The PTY is PRK's xterm.js, whatever terminal started the Gateway or the target daemon (a local daemon inherits the
# Gateway's environment): drop inherited emulator and multiplexer identity so programs probe this terminal instead of
# assuming another one (tmux refusing to nest, tmux passthrough or kitty-only image paths).
unset ${INHERITED_TERMINAL_IDENTITY.join(" \\\n  ")}
export TERM_PROGRAM=${TERMINAL_IDENTITY.TERM_PROGRAM}
__prk_user_debug=''
if [[ -n $__prk_debug_declaration ]]; then
  __prk_debug_declaration=${"$"}{__prk_debug_declaration%" DEBUG"}
  eval "__prk_user_debug=${"$"}{__prk_debug_declaration#"trap -- "}"
fi
unset __prk_debug_declaration
__prk_prompt_commands=()
__prk_pc_declaration=$(declare -p PROMPT_COMMAND 2>/dev/null || true)
if [[ $__prk_pc_declaration == "declare -a"* ]]; then
  __prk_prompt_commands=("${"$"}{PROMPT_COMMAND[@]}")
elif [[ -n ${"$"}{PROMPT_COMMAND-} ]]; then
  __prk_prompt_commands=("$PROMPT_COMMAND")
fi
unset __prk_pc_declaration
__prk_active=0
__prk_in_prompt=1
__prk_prompt_begin() {
  local __prk_status=$?
  __prk_in_prompt=1
  if (( __prk_active )); then printf '\033]133;D;%s\007' "$__prk_status"; fi
  __prk_active=0
  return "$__prk_status"
}
__prk_prompt_end() {
  local __prk_status=$?
  # Encode bytes, not locale characters, and write the whole OSC in one printf.
  local LC_ALL=C __prk_i __prk_byte __prk_escape __prk_encoded=''
  for ((__prk_i = 0; __prk_i < ${"$"}{#PWD}; __prk_i++)); do
    __prk_byte=${"$"}{PWD:__prk_i:1}
    case "$__prk_byte" in
      [a-zA-Z0-9/._~-]) __prk_encoded+="$__prk_byte" ;;
      *) printf -v __prk_escape '%%%02X' "'$__prk_byte"; __prk_encoded+="$__prk_escape" ;;
    esac
  done
  printf '\033]7;file://localhost%s\007' "$__prk_encoded"
  printf '\033]133;A\007'
  if [[ ${"$"}{PS1-} != *'\e]133;B\a'* && ${"$"}{PS1-} != *$'\033]133;B\007'* ]]; then
    PS1+='\[\e]133;B\a\]'
  fi
  __prk_in_prompt=0
  return "$__prk_status"
}
__prk_preexec() {
  if (( ! __prk_in_prompt && ! __prk_active )) &&
      [[ $BASH_COMMAND != __prk_prompt_begin && ${"$"}{FUNCNAME[1]-} != __prk_prompt_* ]]; then
    __prk_active=1
    printf '\033]133;C\007'
  fi
  return "$1"
}
# Let Bash evaluate user hooks at top level, preserving status and dynamic PS1.
if (( BASH_VERSINFO[0] < 5 || (BASH_VERSINFO[0] == 5 && BASH_VERSINFO[1] < 1) )); then
  # Older Bash only runs element zero. Unset an existing array before assigning a scalar.
  unset PROMPT_COMMAND
  printf -v PROMPT_COMMAND '%s\n' __prk_prompt_begin "${"$"}{__prk_prompt_commands[@]}" __prk_prompt_end
else
  PROMPT_COMMAND=(__prk_prompt_begin "${"$"}{__prk_prompt_commands[@]}" __prk_prompt_end)
fi
unset __prk_prompt_commands
# Restore the incoming status before the user's DEBUG body, in trap context.
# Install last so integration setup itself never starts a tracked command.
trap '__prk_preexec "$?"; '"$__prk_user_debug" DEBUG
`);
}
