# 会话工作区：文件与终端

规则：[TGT-6](../contract.md)、[TGT-7](../contract.md)、[TGT-8](../contract.md)、[TGT-9](../contract.md)、[TGT-10](../contract.md)、[TGT-11](../contract.md)、[TGT-12](../contract.md)、[TGT-13](../contract.md)、[TGT-14](../contract.md)、[TGT-15](../contract.md)、[TGT-16](../contract.md)、[TGT-48](../contract.md)、[REQ-43](../contract.md)、[WEB-4](../contract.md)、[GEN-7](../contract.md)、[LIFE-11](../contract.md)、[LIFE-12](../contract.md)、[LIFE-13](../contract.md)、[LIFE-16](../contract.md)。
## Files and terminal shapes

```ts
type WorkspaceFileMetadata = {
  name: string; path: string; type: string; // includes native "notebook" listings
  size: number | null; mimetype: string | null;
  last_modified: string | null; writable: boolean | null;
  modified: number; // epoch ms, the instant of last_modified
  // filesList only, when the target's GNU stat reports them:
  permissions?: string; // "rwxr-xr-x", no type character
  owner?: string; group?: string;
  created?: number; // epoch ms birth time, absent where the file system keeps none
  dangling?: true; // a symbolic link whose target is gone, listed as type "file"
};
type TerminalSnapshot = {
  name: string; generation: string; connectionStatus: "connecting" | "connected" | "disconnected";
  owner?: "model"; label?: string; rows: number; cols: number;
  control?: "model" | "other"; // only on model terminals; new subscriptions are observers
  cleanup?: "linux-pdeathsig" | "normal-close-only";
  replay: string; // recent raw stdout, including terminal control sequences
};
type TerminalEvent = {type:"stdout", data:string} | {type:"closed"} | {type:"resize", rows:number, cols:number}
  | {type:"control", control:"model" | "mine" | "other"};
```

File paths 是规范化目标绝对 POSIX 路径；root listing 用 `path:"/"`，空串不是根。
Omitted listing path 使用持久化会话的绝对 cwd；不存在/不可访问即失败，不换 HOME 或 Gateway 同名目录。
`filesList` 的 path 还可以是 `~` 或 `~/…`，按目标通道元数据的 home 展开，回复的 `path` 是展开后的绝对路径。
列表的 `permissions`/`owner`/`group`/`created` 来自目标机上对该目录执行一次的 `find … -exec stat -L --printf`（NUL 分隔）；命令失败或输出不合格式时这些字段全部省略，列表照常返回，Gateway 记一条带时间戳的 warn。
Human terminal target 是创建时捕获的实例与连接代次；model terminal 使用同一 PTY transport。

### Running model commands

The session snapshot's `terminals` array and `state_changed` events at `details.terminals` carry the session's terminal inventory. Each event replaces the array; the existing session `streamId` / `sequence` rules apply. `GET /api/sessions/:sessionId/terminals` returns the same entries under `{terminals}`. No timer or additional observation endpoint is needed.

A model terminal entry may include `runningCommand:{id,text,startedAt}`. It is present only while the existing command tracker reports a running model-issued command in an `owner:"model"` terminal. `id` is that command's existing ID; `startedAt` is its original epoch-millisecond start time. `text` is the first nonempty trimmed command line, bounded to 160 UTF-16 units including a trailing ellipsis without splitting a surrogate pair. Replies to an interactive command preserve its ID, label and start time. Completion, interruption or shell exit removes `runningCommand`; human-owned terminals and manually entered commands never receive it.

The background-task view uses only the selected session's `owner:"model"` entries with `runningCommand`, alongside `kernel.activeCells`. It must not aggregate child sessions or infer command state from PTY output. Elapsed time is computed locally from `startedAt`; command tracking is not a second timer or execution authority. Terminal WebSocket snapshots remain raw PTY snapshots; command identity comes from the session snapshot/event projection.

The background task's Interrupt action requests `terminalInterrupt` with the terminal name, PTY generation and command ID. The Gateway targets only the matching running model-owned command, not the model turn. It sends Ctrl-C and uses the hard-timeout fallback: after three seconds, if the command is still running, confirm the old PTY closed before replacing it. A stale or non-model match returns `{requested:false}` without sending input. `{requested:true}` reports a request, not completion; the client waits for removal of `runningCommand`. Ordinary terminal keystrokes, including Ctrl-C, still use the raw WebSocket input frame.


## Wire methods

Every `files*` request except `filesDownloadNext`, `filesUploadChunk` and `filesUploadFinish` additionally requires `target:string` (HTTP metadata as well as wire params), captured from the operation's session selection. The Gateway compares it to the current authoritative session target before capturing the file context. A mismatch is HTTP 400 `INVALID_REQUEST` with `details.reason:"target-mismatch"`; it performs no file operation and is not a timestamp conflict or a retry instruction. Terminal requests do not take a target.

| Method | Parameters | Result |
| --- | --- | --- |
| `filesList` | `{sessionId,path?}` | `{path,entries:WorkspaceFileMetadata[],truncated:boolean}` |
| `filesRead` | `{sessionId,path,format?:"text"\|"base64"}` | `WorkspaceFileMetadata & {content:string,format:"text"\|"base64"}` |
| `filesDownload` | `{sessionId,path,inlineImage?:true}` | `{done:false,value:{name,size}}` |
| `filesDownloadNext` | `{}` | `{done,value:{data}}`; `data` is one base64 chunk |
| `filesUpload` | `{sessionId,path,overwrite:boolean}` or `{sessionId,attachment:string}` | `{done:false,value:{chunkBytes}}` |
| `filesUploadChunk` | `{data:string}` (one nonempty base64 chunk) | `{done:false}` after the target acknowledges the write |
| `filesUploadFinish` | `{}` | `{done:true}` after the target publishes the file; an attachment upload ends `{done:true,value:{path}}` |
| `filesWrite` | `{sessionId,path,content:string,format:"text",expectedLastModified?:string}` | `WorkspaceFileMetadata` |
| `filesCreate` | `{sessionId,path,type:"file"\|"directory",content?:string,format?:"text"}` | `WorkspaceFileMetadata` |
| `filesRename` | `{sessionId,path,newPath}` | `WorkspaceFileMetadata` |
| `filesCopy` | `{sessionId,path,toDir}` | metadata of the new copy |
| `filesDelete` | `{sessionId,path}` | `{path}` |
| `terminalsList` | `{sessionId}` | `{terminals:[{name,generation,connectionStatus,owner?,label?,cleanup?,runningCommand?:{id,text,startedAt}}]}` |
| `terminalOpen` | `{sessionId,name,shell?:string,fallbackShell?:string}` | `TerminalSnapshot` |
| `terminalInterrupt` | `{sessionId,name,generation,commandId}` | `{requested:boolean}` |
| `terminalInput` | `{sessionId,name,data:string}` | `{sent:true}` |
| `terminalControl` | `{sessionId,name,take:boolean}` | `{changed:true}`；仅限当前连接所订阅的模型终端 |
| `terminalResize` | `{sessionId,name,rows,cols}` | `{resized:true}` |
| `terminalClose` | `{sessionId,name}` | `{closed:true}` |
| `subscribeTerminal` | `{sessionId,name}` | `TerminalSnapshot`, then terminal frames |
| `unsubscribeTerminal` | `{}` | `{unsubscribed:true}` |

`filesRead` 使用 raw bytes（包括 notebooks）；omitted format 对有效 UTF-8 无 NUL 文件返回 text，否则 base64。
Read cap 按正文原始/解码字节检查打开句柄 size 与实际 bounded pread；超限报 TOO_LARGE，不返回截断正文。
每个上传或下载使用独立 Web ↔ Gateway 连接与目标机上的一个文件句柄，同一连接不能并行推进或打开第二个传输。原始块上限为 `workspace.fileChunkBytes` 和相应方向的 JSON/base64 帧预算的较小值；完整文件没有字节上限。

- 下载：Web 按 HTTP 写入背压依次调用 `filesDownloadNext`；目标句柄关闭成功才返回 `done:true` 的末块（空文件末块为空）。
- 上传：Web 等目标确认每个 `filesUploadChunk` 后才推进，收到完整 HTTP 请求体后发送 `filesUploadFinish`。目标关闭句柄后，将同目录的 `.<文件名片段>.prk-upload-<id>` 原子改名。未确认覆盖时检查目标名是否存在，冲突返回 `CONFLICT`；pi-env 不提供原子不覆盖改名，存在性检查不是 CAS。
- 浏览器或 Web ↔ Gateway 断开时终止未提交的传输，目标在线时关闭句柄并删除未发布的暂存文件。目标机本身断开时可能留下该暂存；UNKNOWN 或离线清理失败会记录时间与暂存路径。重连后先检查目标路径和暂存，再决定是否手动删除或重试。已发出发布请求但未收到回执时，目标文件可能已经替换；传输不自动重放。
Write 受 encoded inbound frame / body cap 限制，按 fileChunkBytes 顺序发送；单帧另受 pi-env 固有上限限制。
编辑器只以内联正文写入 text；空正文有效，普通文件上传不经过这些 JSON 写接口。
File create 默认 empty text；directory create 的参数不含 content / format。
Metadata 中 size / MIME 可为 null。

Timestamp conflict：`{code:"CONFLICT",message,details:{last_modified:<current timestamp>}}`。

### 上传库

输入框附件走同一条流式上传，没有大小上限。`filesUpload {attachment}` 只给文件名（≤`limits.attachmentNameChars`，不含 `/`、`\`、控制字符，不是 `.`/`..`）；Gateway 在会话目标机的 [`targetUploadsRoot`](../configuration/execution.md#targetuploadsroot-top-level) 下生成新的 `uploadId`，把文件按普通上传的暂存与改名写到 `files/<uploadId>/<文件名>`，再建硬链接 `sessions/<sessionId>/<uploadId>`，最后返回文件路径。上传失败删除 `files/<uploadId>/`。消息里只写 `files/` 下的路径，fork 前后不变。

硬链接数就是引用计数，没有数据库、清单或扫描。会话生命周期都在会话目标机上用固定脚本执行（`exec`，路径只放 argv，不回传文件内容）：

- fork-reply 与 clone 复制历史：新会话创建前，把源会话 `sessions/<源>/` 下每个链接再链接到 `sessions/<新>/`；失败则撤回已建的链接，fork/clone 失败，不留新会话。new 与派生子会话不复制历史，不建链接。
- 彻底删除（归档组 purge）：先对每个成员删除 `sessions/<id>/` 下的链接，对应 `files/<uploadId>/` 中的文件链接数降到 1 就删除整个 `files/<uploadId>/`，再删除会话历史。任一成员释放失败则不删任何历史，重试 purge 会继续（释放可重复执行）。会话目标已不在配置里时跳过释放并记录日志。
- 归档（含临时子会话交付后的自动归档）保留历史，不动上传库。
版本字符串为 `mtime:<mtimeMs>`，mtimeMs 保留 pi-env stat 的 JavaScript number 小数；客户端原样传回，不用 Date.parse。
时间戳/存在性检查不是 CAS；写失败可能已有部分副作用，不自动重放。冲突必须重读后再决定覆盖。
直接目录按小页累计条目数和 JSON 字节，停止时明确 truncated；隐藏开关仍在客户端。
同名 copy 生成 `name-CopyN.ext`；cp -R -P 在目标复制（保留 symlink），rename 在目标完成；目录经 daemon `rm`（`recursive:true, force:false`）递归删除，拒绝删除 `/`、目标 `home`、会话 `cwd` 及其祖先，symlink 仅删除链接本身（`recursive:false`）。
文件操作达到在途数上限立即 BUSY；超时经目标连接 owner 退休共享代次，所有旧消费者失效，未确认副作用报 UNKNOWN。
Terminal names scoped to session，bound 为 `limits.identityChars`。可选 `shell`、`fallbackShell` 是不含控制字符、长度 ≤ `limits.cwdChars` 的绝对 POSIX 路径，原样发往所属目标；目标按 `shell`、`fallbackShell`、内置 Bash 选择第一个可执行文件；缺省项不尝试，跳过已配置项必须在 PTY 输出提示。已存在的同名终端不换 shell。
Rows / columns 为 positive safe integers。
Replay cap 为 `workspace.terminalReplayBytes` UTF-8 bytes，按完整 code points eviction。
PTY 创建只使用 pi-env 1.10.0 原版 `openTerminal`，不传 `keep`，断链不接回；输入与尺寸使用其公开 handle。
原版 handle 不公开 request id/session，不能合法关联 `ptyWrite` 入队应答；按 D6 不另造确认机制。
每次输入限制字节，同终端同步 write 按调用顺序执行；Gateway 不缓存、排队或重发输入。
D6 接受 daemon 不消费输入时无界队列增长；write 返回不证明入队或消费，不以 echo/OSC/限速冒充确认。
启动走内存Python wrapper，实例解释器由`python(targetId)`注入。wrapper不读取或转发用户输入；nonce 身份帧仅关联本次 wrapper/shell PID，不是 D6 消费确认，也不进入 replay。自定义 shell 的身份帧在目标确认 exec 后发送；选定可执行文件后的 exec 失败返回 `UNAVAILABLE` 和原因，不订阅、不再尝试下一个 shell。

## Lifetime

owner、name、generation、连接租约和 replay 只在 Gateway 内存保存，不写终端绑定或输入输出日志。
Public terminal `generation` 为每次新建的 UUID；浏览器重订阅仍活的同一 PTY 时保持不变。
Model tabs 使用 `data-owner="model"` 与 label。
浏览器断开或只重启 Web 只退订；Gateway 与目标连接仍活时终端继续存在。
Gateway 停止或目标连接断开退休两种终端，旧 tab 不接回、不自动创建替代、不补发输入。
重新打开必须是明确新请求；没有终端列表对账、启动 adoption 或持久恢复绑定。
正常`close`先向同一连接代次的shell发SIGHUP，等待`workspace.terminalCloseTimeoutMs`内wrapper确认shell退出，再调用pi-env close；失败不得返回`{closed:true}`或重建。`closeSession`关闭该会话全部终端，`shutdown`拒绝新开并关闭全部会话。
Linux wrapper的shell在fork后设置父死SIGHUP并校验父PID，再以独立PGID取得PTY前台；wrapper死亡触发shell原生job清理。不扫描SID，不增加后台守护。
人工/模型 Bash 以 `--login --noprofile -i` 启动；首次 `PROMPT_COMMAND` 在内存加载共享 rc，串联用户 prompt/DEBUG 钩子，profile 后设置 `huponexit`。模型额外在每次 prompt 追加 [独立 Bash 历史](../configuration/workspace.md#terminal)。自然 exit 保留真实退出码并按 Bash 原生 job 表发送 HUP；主动 nohup/disown（含 -h）/setsid/tmux 保留，不宣称已清除。
`cleanup:"normal-close-only"`表示非Linux能力降级：只保证在线正常close，不保证断链/Gateway SIGKILL清理；界面须明确显示。`linux-pdeathsig`表示父死HUP可用，并不意味着强制结束主动脱离进程。

## Model terminal tools

| Tool | Parameters | Operation |
| --- | --- | --- |
| `terminal_list` | `{}` | List session terminals; returns `{terminals:[{name,owner:"model"\|"human",label,integration:"ready"\|"unavailable",note?}]}`. |
| `terminal_textsend` | `{text,name="main",timeout_s?,restart=false}` | Send text plus Enter to a model or human terminal; only a new name opens clean model bash. Rejects C0/DEL except `\t`/`\n`; wraps `?2004` paste or uses prompt `eval`+`base64` for multi-line/tab text. Restart recreates with the same owner/name; human close/restart is allowed only on explicit user request (description rule, no intent detection). For interactive Linux logins use `prk_ssh <ssh args>` at every hop; reserve plain `ssh` for hosts without Bash and inspect them with `terminal_read(raw=true)`. |
| `terminal_keysend` | `{keys,name="main"}` | Send raw shortcut bytes without Enter (`C-c`, `C-d`, `C-z`, `Up`, `Down`, `Tab`, `Esc`, `Enter`, `q`, space-separated in order). |
| `terminal_read` | `{name="main",raw=false,command?,offset=0}` | Snapshot the latest command output, visible screen (`raw=true`), or retained page (`command` + UTF-8 byte `offset`; head/marker/tail only past limit), without waiting for command completion. |
| `terminal_set` | `{name="main",quiet_notify?,output_brake?}` | Set `quiet_notify` / `output_brake` on an open terminal without input (omitted unchanged); returns `{name,quiet_notify,output_brake,note?}`. Enabling `quiet_notify` restarts the quiet ladder from level 0; `output_brake=false` exempts from auto Ctrl-C, not bounded retention. |
| `terminal_close` | `{name}` | Close the terminal and its processes; returns `{name,closed:true}`. Close human tabs only on explicit user request. |

Direct tools 与 code-mode `gateway.<name>(...)` 共用实现；code mode 收到 structured Python dictionary。发送文字或按键时，前台等待上限由部署配置 `terminal.yieldMs` 决定（默认 10000 ms）；等待不会延长命令硬超时。

```ts
type ModelTerminalResult = {
  name:string;command_id:string|null;command:string;status:"done"|"running"|"killed"|"unavailable";
  integration?:"ready"|"unavailable";note?:string;
  exit_code:number|null;cwd:string;duration_ms:number;output:string;
  truncated:boolean;total_bytes:number;
};
```

`exit_code:null` 表示无可报告的命令退出码，`command_id:null` 表示尚无 command。
模型终端的 `terminal_textsend`／`terminal_read` 返回仍在运行的普通 SSH 交互登录时，根据命令原文在已有 `note` 后附上 `prk_ssh` 提示；人工终端与 SSH 执行行为不变。
Normal output 的 compact bounds / markers 见 [模块约定](kernel.md#约定)、[REQ-12](../contract.md) 与 [terminal configuration](../configuration.md#terminal)。
Retained command pages 使用 command ID + UTF-8 byte offset；未超限时保留全文。超限后 `truncated:true`，只保留配置的 UTF-8 头尾与 `…[discarded N bytes]…`；N 是实际丢弃的归一化 xterm 文本 UTF-8 字节数，不含 PTY 控制序列和标记本身。标记即使 N 为 0 也保留，头尾上限按完整码点截取。丢弃中段永久不可通过命令分页取回，分页和 `total_bytes` 仅针对保留的头／标记／尾；`raw:true` 仍是当前 visible screen，不是完整输出存档。
OSC 133 标记 command boundaries；收到 C 后为已开始命令，收到 D 以该退出码结束，执行中收到 B（嵌套 shell 的提示符）则以 `exit_code:null` 结束。尚未收到 C 时，单独的 B 是 readline 提示符重绘，不结束待执行输入。新的 PROMPT_COMMAND 标记 A（不含上一条命令 D 随后的 A）说明 shell 已回到提示符且未报告开始，待执行输入以 `status:"killed", exit_code:null` 及说明结算。无结束／提示标记的 REPL 或普通 ssh 继续属于当前 running 命令。 OSC 7 的 `file://` 路径按百分号解码（Bash 与原生 fish），`kitty-shell-cwd://` 保留原路径（Ghostty zsh）。
Text reply（如 `y`）延续 current command ID。

人工 Bash 使用人类版 rc，网页指定 Bash 路径时保留原 profile 行为。zsh 通过目标上的 Ghostty 制品 ZDOTDIR 加载标记，并恢复用户启动配置。fish 与其他 shell 直接 exec；fish 4.x 自带标记，PRK 不注入。10 秒内未见 B 时，`terminal_list` 及 read/textsend/keysend/set 明确给出“command-level tracking unavailable”，read/textsend/keysend 返回 `status:"unavailable"` 和屏幕，不推断 running/done。无法跟踪时，显式或配置的非零硬超时在发送输入前拒绝，不能静默忽略；人类自己输入的命令超限时仅做同样的头尾保留，不发 Ctrl-C，也不触发任何模型通知。
硬超时先 Ctrl-C，三秒后仍未结束则确认旧 PTY 清理后重建；人类终端保留 owner/name 并重新加载人类 rc，工具结果和完成事件带 `note:"Human terminal rebuilt after hard timeout."`。清理无法确认时报告失败，不创建替代。
输出阈值 `terminal.commandOutputLimitBytes` 默认 16 MiB，累计 OSC 133 C 后、D 前的原始 UTF-8 PTY 字节，不计 OSC 133 边界帧，计入 OSC 7 等其他控制字节。`output_brake` 初值取 `terminal.outputBrakeDefault`（默认 true）。模型发出的命令超限后，开启时只发一次 Ctrl-C，并在结果 note 明示超过阈值被自动中断；status 按真实结束结算，不因发出 Ctrl-C 伪造 killed，三秒后仍不结束则复用已有确认关闭／重建路径。关闭时不发 Ctrl-C，而是每条命令发一次 warning，明确超限后只保留头尾。
人工和模型 Bash 均提供 `prk_ssh [ssh options] <destination>`（只用于交互登录）；`ssh -t` 将发起端同份 rc 的 base64 交给远端 Bash，在内存 process substitution 中加载，支持多跳且不落盘 rc。远端只需 bash/base64，加载目标 profile 和用户钩子；模型历史路径在目标机展开。远端 exit 的完成码来自返回上一层 Bash 的 D；远端非 Bash／REPL 使用 `terminal_read(raw=true)` 看屏幕。
终端颜色环境遵循 [TGT-53](../contract.md)；rc 的位置与 profile 顺序见 [环境说明](../design-notes/workspace.md#模型终端的展示与运行说明)。

Background custom message：

```ts
{customType:"terminal-event",display:true,content:JSON.stringify({events}),details:{events}}
// events: {kind:"done"|"quiet"|"exit"|"warning",quiet_ms?,result:ModelTerminalResult}[]
```

通知经 two-second batching 后使用 `pi.sendMessage(...,{triggerTurn:true,deliverAs:"steer"})`。warning 与 done／quiet 共用此原生消息路径，前台等待及 `quiet_notify=false` 均不抑制 warning；同批的 done／quiet 不替换或吞并 warning。
Web row hook：`.pi-terminal-event[data-kind]`。

## Private workspace HTTP routes

| Route | JSON body | Wire method |
| --- | --- | --- |
| `POST /api/sessions/:sessionId/files/list` | `{path?}` | `filesList` |
| `POST /api/sessions/:sessionId/files/read` | `{path,format?}` | `filesRead` |
| `POST /api/sessions/:sessionId/files/upload?target=…&path=…[&overwrite=true]` 或 `?target=…&attachment=<文件名>` | `application/octet-stream` 原始请求体 | `filesUpload` / `filesUploadChunk` / `filesUploadFinish`，成功后返回 `{uploaded:true}`；附件上传返回 `{uploaded:true,path}` |
| `POST /api/sessions/:sessionId/files/download` | URL 编码表单 `{target,path}` | `filesDownload` / `filesDownloadNext`，返回二进制附件 |
| `GET /api/sessions/:sessionId/files/image` | 查询参数各一个：`target`、`path` | 同源、只读；用同一文件下载流返回 inline 图像 |
| `POST /api/sessions/:sessionId/files/write` | `{path,content,format,expectedLastModified?}` | `filesWrite` |
| `POST /api/sessions/:sessionId/files/create` | `{path,type,content?,format?}` | `filesCreate` |
| `POST /api/sessions/:sessionId/files/rename` | `{path,newPath}` | `filesRename` |
| `POST /api/sessions/:sessionId/files/copy` | `{path,toDir}` | `filesCopy` (same dir → `name-Copy1.ext`; directories copy recursively) |
| `POST /api/sessions/:sessionId/files/delete` | `{path}` | `filesDelete` |

助手正文的 `html-preview-file` 围栏内只写一行 `.html` 或 `.htm` 路径，例如 `.scratch/demo.html`。Web 在围栏闭合后按当前会话的目标和 cwd 解析，复用 `filesRead`。为在 `sandbox="allow-scripts"` 的 `srcdoc` 中展示完整文档，读取自包含的 UTF-8 文件，沿用 `workspace.fileReadBytes`（默认 512 KiB），不提供同目录资源服务。消息只保存路径，重新挂载时读当前文件，不保存快照。
回复正文图片（`WEB-8`）：Web 转发 `filesDownload` 时使用 `inlineImage:true`。Gateway 仍按会话和 `target` 校验；规范绝对路径原样使用，相对路径基于保存的会话 cwd，`~/` 基于目标通道元数据的 home，打开前校验解析后的规范绝对路径。不唤醒会话。不接受不同 Origin 或 Fetch Metadata `same-site`／`cross-site`。

浏览器解码和打开原图需要完整图像数据；每张最多 32 MiB，沿用有背压的下载块，不在 Web 聚合整图。发送响应头前最多暂存 12 字节，校验 PNG／JPEG／GIF／WebP 扩展名与文件签名相符；SVG 和不匹配拒绝。响应含匹配的 `Content-Type`、`Content-Length`、`Content-Disposition: inline` 与 `Cache-Control: no-store`。Markdown 中的 HTTP(S) 图片只显示链接，不请求外部内容。对话灯箱使用同一 URL 加载和打开当前目标图片，不预取尚未翻到的图片。

上传与下载均保留精确 Origin 与目标、会话、绝对路径校验。下载响应携带 `Content-Disposition: attachment`（含文件名）、按扩展名获取的 `Content-Type`（未知为 `application/octet-stream`）和 `Content-Length`。编辑器预览仍使用 `fileReadBytes`。已开始响应后，提前 EOF、读错或连接失败均中止响应，不把截断体作为成功文件发送。
| `GET /api/sessions/:sessionId/terminals` | none | `terminalsList` |
| `POST /api/sessions/:sessionId/terminals/interrupt` | `{name,generation,commandId}` | `terminalInterrupt` |
| `POST /api/sessions/:sessionId/terminals/close` | `{name}` | `terminalClose` |
| `GET /api/sessions/:sessionId/terminals/:terminal/ws` (WebSocket upgrade) | frames below | `terminalOpen` + `subscribeTerminal` + `terminalInput`/`terminalControl`/`terminalResize` |

JSON success：HTTP 200，result 与对应 wire method 一致。
Error：`{error:string,code?:string,details?:object}`。
`CONFLICT` / `BUSY` → 409；`TOO_LARGE` → 413；`NOT_FOUND` → 404；invalid/unsupported → 400；host/connection failure → 503。

## Terminal WebSocket

Route：`GET /api/sessions/:sessionId/terminals/:terminal/ws`，可选 query 为 `generation` 或 `shell`、`fallbackShell`（`generation` 不与 shell 字段混用，每项至多一次）。
不带 generation 仅用于显式新开，先 terminalOpen（原样传可选 shell 和 fallbackShell）再 subscribeTerminal；带非空 generation 只订阅，并严格匹配 snapshot.generation，缺失或异代以4000结束，不重开。
一 terminal 对应一 WebSocket；Gateway request pipeline 上限为 `gateway.pendingMax - 1`。Web 待发队列项数不超过 `gateway.pendingMax`，文本总量不超过 `limits.inputBytes`；相邻 input 可在预算内 merge，满时拒绝且不补发。

| Direction | Frame |
| --- | --- |
| Up | `{type:"input",data}`（nonempty） |
| Up | `{type:"control",take:boolean}`（接管 `true`，交还 `false`） |
| Up | `{type:"resize",rows,cols}` |
| Up | `{type:"ping"}` |
| Down first | `{type:"snapshot",name,generation,connectionStatus,replay,rows,cols,owner?,label?,control?}` |
| Down | `{type:"control",control}` |
| Down | `{type:"stdout",data}` |
| Down | `{type:"closed"}` |
| Down | `{type:"error",code,message,details?}`; `details.reason`: `terminal-not-connected`, `terminal-unsubscribed`, `terminal-not-controllable`, `terminal-queue-full`, `terminal-read-only`, `terminal-taken`, `terminal-not-controller` or `shell-exec` (with `shell`, `error`) |
| Down | `{type:"pong"}` |

Invalid frame close code：1008。
Final close / error code：4000；Gateway connection loss：1012；network loss 可为 1006。
输入、尺寸或接管请求被拒时返回 `error`，连接可继续使用。

`owner:"model"` 的终端默认实时旁观。接管和输入共用有序通道；Gateway 以本代 PTY 的当前订阅为准，不接受客户端指定写入者。`control:"model"` 可申请接管；成功后仅接管连接收到 `mine` 并可输入，其他连接收到 `other`，不能抢写或代为交还。仅该订阅显式交还、被替换、取消或断开时恢复 `model`；重连重新旁观，不恢复接管、不补发输入。接管不换 owner、PTY 或命令；模型可读，但发送文本、按键、关闭或重启均拒绝。系统中断、超时、输出刹车、设备回复及会话清理照常。人工终端没有 `control`，输入方式不变。
宿主变尺寸或恢复可见时按实际组内空间fit，再向当前generation发送resize；裁剪不得替代正确rows/cols。
HTTP结束回执与WS closed可先后重复到达，客户端必须幂等关闭对应代次视图，旧代终态不得删除新代视图。
Heartbeat interval：`http.heartbeatMs`。
Transient setup 的 retry bounds：`http.terminalBusyRetriesMax`、`terminalBusyBackoffMs`、`terminalBusyBackoffMaxMs`。
Gateway library observation API：`onTerminalEvent(listener(event,sessionId,name))`。


## 约定

- 工作区文件/路径属于 target-files/ 与 target-paths/，使用同一目标 daemon 的公开文件请求；target-channel/files 仍是独立 kernel 文件工具出口。生产 Gateway、HTTP 与 native handlers 共用这些模块。
- 工作区文件删除必须由界面确认。
- 模型终端必须仅由 `terminal_textsend` 创建。
- 新 PTY 不预保存或读取恢复绑定；并发创建共享一个 Promise，pending 占终端配额。
- 终端重放缓冲与模型命令输出只能保留在网关内存，不得持久化输入输出日志。
- `replay` 是环形缓冲的近期原始输出，但不从开头被挤出的字符串控制序列（DCS/OSC/APC/PM/SOS，即 Sixel、iTerm2、Kitty 图片）中段开始：已结束的从其结束处（ESC 保留，BEL/CAN/SUB 一并去掉）起；仍未结束的整段替换为 `ESC ]`（原为 OSC）或 `ESC ^`（PM），让续到的载荷落在 xterm 忽略的串里。浏览器收到 snapshot 必须带内写入 `CAN ESC c` 再写 `replay`：CAN 结束旧连接断在半截的串，RIS 清屏幕、模式、Kitty 键盘标志和图片；`Terminal.reset()` 不清解析器状态，不能代替。`replay` 解析完（`write` 回调）之前浏览器不得开启输入或转发 xterm 的设备回复，`control` 帧也排在同一写队列后生效；否则 replay 里的旧终端查询（DA、OSC 10/11、DECRQM、CPR）会被再次应答，作为输入写进 PTY。
- 未超限的命令输出完整保留；超限后不再向 `prefix` 无界追加，只保留 `terminal.truncatedHeadBytes`／`terminal.truncatedTailBytes`（默认各 4096）及丢弃字节标记，见 [TGT-55](../contract.md)、[TGT-56](../contract.md)。归一化文本沿用 xterm 的 `bufferText` 提取口径；已提交的滚动内容累计丢弃字节，可变 viewport 在冻结前仍按原有终端语义更新。
- 已完成命令同时受 `terminal.historyCommands` 与 `terminal.historyBytes`（默认 64 MiB）约束；计费为保留文本及标记的 UTF-8 字节数，任一超出即从最旧命令淘汰，并释放最新命令引用，不保留被淘汰输出的旁路副本。
- 模型命令跟踪不得跨异常退出恢复。
- 网页与 Gateway headless xterm 均开启 `scrollOnEraseInDisplay:true`，用公开 `registerCsiHandler({final:"J"}, ...)` 只吞掉参数 3；其他 `J` 参数交给默认处理。人工与模型 tab 共用此行为，见 [TGT-54](../contract.md)。
