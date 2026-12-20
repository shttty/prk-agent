# PRK (pi-remote-kernel)

English · [简体中文](https://github.com/shttty/prk-agent/blob/main/README.zh-CN.md)

![PRK architecture](docs/architecture.en.svg)

PRK is an agent host built on the [Pi SDK](https://pi.dev/) that stays up on one machine. I wrote it because I wanted a model to work across several machines without installing an agent on each of them, and without shipping files back and forth between them.

So PRK splits the work three ways. The Gateway is the only process that manages sessions; conversation history, queueing and scheduling all live there. The actual work happens on target machines: the Gateway starts a daemon on each one over SSH (or any command that logs in without a prompt), the model's code runs there, files are read and written there, and only results come back. The browser and the command line are just clients. Close the tab, open it again from another computer, and the session is still where you left it.

## What it's like to use

Each session gets a long-lived Python kernel on its target. Data loaded and variables computed in one call are still there in the next, so nothing has to be reloaded. That matters a lot when you're analyzing data or poking at a live system.

Reading, editing and grepping files all happen on the target. Slow commands can go into a terminal; when the command finishes or goes quiet for a while, the model is woken up to deal with it. The browser shows the same terminal, so you can take over whenever you need to.

A session can spin off child sessions to work in parallel, on other machines if you like, and their results are handed back when they're done. Sessions can also message each other directly.

Models, providers, extensions and skills are all configured the way Pi configures them. Conversation history, branching and context compaction are the Pi SDK's own; PRK doesn't patch Pi.

In the browser you can chat, browse and edit files on the target, open terminals, and manage sessions, machines and plugins. It works on a phone too.

## When things break

Every kernel runs in its own systemd scope with a memory limit, so running out of memory kills only that kernel. If a kernel dies or the connection drops, the next message starts a new one. An unreachable target fails right away instead of hanging. Sessions can sleep, and their history is all there when they wake up. If the Gateway itself gets stuck, you can restart it from the web UI.

## Before you run it

PRK is built for one person working on their own machines and private network. It listens on `127.0.0.1:8787` by default (auto-incrementing if busy) and serves both the API and the built web UI from one process with Jupyter-style token login enabled by default (persistent 256-bit token saved to `<PRK home>/web-token` with mode `0600`, configurable under `[http.auth]`). To reach it from another computer, use an SSH tunnel or private reverse proxy; don't expose it to the public internet.

Linux only for now. The project changes often, and configuration formats and interfaces can change without a migration path. Most of the design docs are in Chinese.

## Install

You'll need Node.js 22.19+ and Python 3.9+ on Linux x86_64 with glibc 2.28 or newer. The npm package is self-contained: compiled code, the built web UI, the whole locked dependency tree and the `rg` and `fd` executables, so it installs from the tarball without reaching the registry.

```sh
npx prk-agent              # or: npm i -g prk-agent && prk-agent
```

It runs the Gateway in the foreground: one process that owns the sessions and serves the HTTP API and the web UI, and prints the URL and login link; Ctrl-C stops it. The first run sets up `~/.config/pi-remote-kernel`. To keep it running, use tmux, or `prk-agent service install` after `npm i -g` for a systemd user unit that restarts it on failure (upgrade with `npm i -g prk-agent@latest && systemctl --user restart prk-agent`; logs with `journalctl --user -u prk-agent -f`). `--no-ui` serves the API only, `--no-http` only the Unix socket.

From source:

```sh
git clone https://github.com/shttty/prk-agent.git
cd prk-agent
scripts/prk.sh install
# import rg / fd and set up a model: steps 2 and 3 of the install guide
scripts/prk.sh             # Gateway and Web in the foreground; Ctrl-C stops both
```

Then connect a model and open the URL it prints (normally <http://127.0.0.1:8787/>). The full steps for importing the tools, connecting a model and checking that the model can really call the kernel are in the [install guide](INSTALL.md) (Chinese).

## Docs

The [install guide](INSTALL.md) covers installing, connecting a model, smoke checks, starting and stopping, and troubleshooting. The [configuration reference](docs/configuration.md) covers the PRK home, `config.toml`, `instances.toml` and the Pi settings under `agent/`; settings for local and remote machines are in the [instance reference](docs/configuration/instances.md). If you want to write your own client, read the [Gateway protocol](docs/wire/) and the [cross-process contract](docs/contract.md). To add your own Python tools to the kernel, see [kernel tool modules](docs/kernel-tools.md).

## Development

Install dependencies with `npm ci && npm --prefix web ci`.

[Select checks by affected behavior](docs/kernel-recovery.md#test-environment). `npm test -- <test files...>` focuses on named unit tests or runs the fast suite once before selected integration or browser files. `npm test` alone runs the fast suite. Run `npm run check` exclusively and only when the user explicitly requests a full run for this task.

For hot reload, run `npm --prefix web run dev`. Vite proxies `/api` to `http://127.0.0.1:8787` by default. If the launcher printed a different address, set `PRK_API` to that origin.

The code is organized by directory: a directory is an object, a file is a method, and no code file goes over 200 effective lines. Please read [AGENTS.md](AGENTS.md) before changing anything; the project's rules are there. Decisions already made and planned work are in [PLAN.md](PLAN.md).

## License

PRK's own work is licensed under [MIT + NO CLAUDE (MITNC-1.0)](LICENSE), copyright 2026 Iris Rinne. Pi documentation and examples in [docs/pi-sdk](docs/pi-sdk/README.md) retain their upstream MIT notice. Bundled third-party assets such as fonts keep their own licenses. The vendored [Ghostty zsh shell integration](vendor/ghostty-shell-integration/zsh/UPSTREAM.md) is separately licensed under [GPL-3.0-or-later](vendor/ghostty-shell-integration/zsh/LICENSE).
