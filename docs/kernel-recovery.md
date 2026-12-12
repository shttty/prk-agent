# Recovering a Gateway session's execution environment

History browsing follows [REQ-13](contract.md). Durable execution selection contains only `target` and absolute `cwd`; Python comes from the current instance configuration. Concrete REPL/PTY handles and namespace are process-local, never persisted or adopted across Gateway restart.

## Sending is the way back

Operation outcomes `failed` / `unknown` and subsequent input are governed by [REQ-9](contract.md)、[REQ-8](contract.md). Runtime recovery on the next message is [LIFE-7](contract.md); unavailable starts and not-submitted input are [REQ-10](contract.md).

Unavailable recovery returns `recovery:{status:"unavailable",message,code?}`; connection failures preserve `TARGET_UNREACHABLE`. Runtime failures refuse input with `submitted:false`. Pending instance configuration returns `INVALID_REQUEST` with `details:{submitted:false,configurationIssue:{code,message}}`; history and sleeping settings remain usable without connecting. Missing cwd, target and interpreter failures never redirect execution.

## Explicit choices

The Gateway request is `recoverSession {sessionId, mode, target?, cwd?}`; HTTP uses `POST /api/sessions/:sessionId/recover`. Only `auto` and `new` are supported. `auto` preserves target/cwd; `new` requires target and may set cwd. Neither accepts session-level Python or kernel selection.
`new` also accepts a settled live or sleeping session. Changing directory keeps the session ID and history, closes the owned terminals, starts a fresh runtime, and adds an old → new directory notice to the session. It does not move files.

| Mode / result | Contract |
| --- | --- |
| `auto` | [LIFE-7](contract.md) |
| `new` | [LIFE-9](contract.md)、[模块约定](kernel-recovery.md#约定) |
| `unavailable` | [REQ-10](contract.md) |

Recovery metadata and credentials: [模块约定](kernel-recovery.md#约定). The default `session.historyDir` is `"sessions"`, resolved as `<PRK home>/sessions`; a Gateway host can supply a server-side history directory.

Workbench hooks include `.pi-operation-outcome` for an operation failure, an unavailable status pill with its reason, and a not-submitted banner for refused input. Kernel-only rebuild presentation is covered by [LIFE-9](contract.md)、[模块约定](kernel-recovery.md#约定). SDK history includes failed assistant messages.

Close requests with unconfirmed owned-kernel cleanup return `UNAVAILABLE` with `details.closed:true`, `details.cleanup:"unconfirmed"` and the old generation's owned identity ([LIFE-10](contract.md), [wire details](wire/kernel.md#generation-retirement)). `closed:true` marks the generation unusable; it does not prove the process exited.

## Three different shutdown cases

| Owner event | Contract |
| --- | --- |
| Browser or Web-adapter disconnection | [LIFE-1](contract.md) |
| Normal Gateway shutdown and later wake | [LIFE-3](contract.md)、[LIFE-4](contract.md) |
| Abnormal Gateway OS-process exit | [REQ-8](contract.md)、[LIFE-5](contract.md) |

Gateway or target-connection loss invalidates old execution handles and namespaces. The next explicit input may create a fresh REPL; it never adopts the previous process or replays uncertain input. While the Gateway still tracks the retired generation, it refuses to start a replacement without proof that the old owned generation has exited. A disconnected snapshot is not proof.

## Test environment

Install dependencies with `npm ci && npm --prefix web ci`. Choose one path from the final diff:

- **Local change:** run `npm test` (backend and Web type checks, Node unit tests, and lint for Web, contracts and structure). Contract lint checks built-in tool schemas for `pattern`. Select integration tests by affected service behavior and browser journeys by affected user actions. Trace changed fixtures to every test that uses them, including indirect imports. If the impact is unclear within a layer, run that whole layer.
- **Dependencies, shared test infrastructure or cross-layer changes:** run `npm run check` with no other tests on the machine. It already runs the fast checks. Once they pass, integration runs alongside the Web build, then Chromium journeys run separately.

Target times per suite: unit ≤30 s, integration ≤3 min, browser ≤5 min. The [npm runner](../scripts/verification/run.mjs) enforces hard timeouts of 30, 240 and 420 s respectively, 59 s per type check or lint and 300 s for the Web build. It also checks elapsed time after each stage: fast checks must finish in <60 s, the full run in <720 s.

### Run a file, a layer or the full check

Use a Linux user session with `bun`, `rg` and `fd` on `PATH`. Gateway tests require Python. Browser tests and `check` also need separately installed Playwright (its ESM entry, not the directory) and Chromium:

```sh
export PI_TEST_PYTHON=/absolute/path/to/python3
export PI_TEST_PLAYWRIGHT=/absolute/path/to/node_modules/playwright-core/index.mjs
export PI_TEST_CHROMIUM=/absolute/path/to/chromium
```

Run tests that start a Gateway, kernel or browser in a separate systemd unit. From the checkout root (omit unused `--setenv` options):

```sh
systemd-run --user --collect --wait --pipe --same-dir \
  --setenv=PATH --setenv=PI_TEST_PYTHON --setenv=PI_TEST_PLAYWRIGHT --setenv=PI_TEST_CHROMIUM \
  env node --import ./scripts/verification/prepare-test-process.mjs \
           --import ./scripts/verification/resolve-web-sources.mjs \
           --test --test-concurrency=1 test/integration/session/kernel-stubs.test.mjs
```

- Pass one or more paths from the same layer, or use `'test/integration/**/*.test.mjs'` or `'test/browser/**/*.test.mjs'`. Keep both preloads: the first isolates and cleans up scratch space; the second resolves relative `.js` imports of renamed `.ts` files. Standalone runs bypass the npm runner's timeouts.
- For the full check, replace `env node` and everything after it with `env npm run check`.
- To include `test/integration/workspace/old-bash-prompt.test.mjs`, export `PI_TEST_OLD_BASH` (colon-separated absolute paths to Readline-enabled Bash 4.2 and 4.4) and add `--setenv=PI_TEST_OLD_BASH` before `env`. Otherwise it skips.

Both entry points isolate `HOME`, `PRK_HOME`, `TMPDIR` and `XDG_RUNTIME_DIR` while keeping the user systemd bus accessible. For a custom scratch parent, export a short, owned `TMPDIR` and pass `--setenv=TMPDIR` so Unix socket paths fit. A later run under the same parent reclaims abandoned directories after checking owner identity and surviving processes. Directories without a recorded owner are left alone.

Integration uses owned local and loopback targets. Browser journeys start Vite from the checkout and need no prior build. Controlled providers exercise the real SDK and transport. [Real model tests](design-notes/verification.md#单独授权的真实模型验收) require separate explicit authorization and are never part of these checks.

## 约定

- Python cell 按命令行发信号用 `pkill(pattern, signal="TERM", dry_run=False)`，不用 shell `pkill` / `killall`。非空 Python 正则匹配 Linux `/proc` 的完整命令行；跳过当前 kernel、它的祖先，以及与它同属 pi-env 父进程的其他直接子进程。当前 kernel 自己的后代仍可命中。每项返回 `pid`、`cmdline`、`status`（`sent`、`skipped`、`dry_run`、`failed`）及 `reason`；无匹配返回空列表。`sent` 不保证进程退出，先看匹配用 `dry_run=True`。

- 首次执行前必须持久化会话的显式实例和有效绝对 cwd；Python 只由实例选择。
- 实例 cwd 默认值后续变更不得重定向已有会话；实例 Python 变更必须通过活动资源检查。
- 仅重建内核不得保留旧 `Python` 内存。
- 仅重建内核不得额外插入变量丢失提示、成功通知或确认步骤。
- 执行选择必须保存在原生 SDK 会话记录中；运行时 handle 不得持久化。
- 新连接必须使用当前实例的 local/sshCommand 配置。
- 不得持久化 `Python` 内存快照。
- 连接级失败必须保留 TargetUnreachableError 与结构化 reason，不得用错误文案推导错误类型。
- Web 恢复横幅的 data-code 必须原样展示 recovery.code；失败不得后台重连或重放。
- 退休与租约释放顺序见 [Generation retirement](wire/kernel.md#generation-retirement)。
