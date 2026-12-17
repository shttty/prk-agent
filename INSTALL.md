# 在一台新的 Linux 机器上安装和运行 PRK

按顺序做，每一步做到「完成标准」再往下走。命令都在 PRK 源码目录（Git checkout 或解压后的目录）里执行。PRK home 默认是 `~/.config/pi-remote-kernel`；设置了 `XDG_CONFIG_HOME` 时改用其下的 `pi-remote-kernel`，也可显式指定 `PRK_HOME`。下文把实际 PRK home 称为 `$H`。

凭据只放在 provider 支持的配置文件（权限 600）或环境变量中；不要打印、写入日志、提交到 Git 或放在命令行参数里。

## 1. 前置检查

```sh
node --version            # 需要 ≥ 22.19
python3 --version         # 需要 ≥ 3.9；用别的解释器时设 PRK_PYTHON
command -v curl setsid
```

设置本次安装使用的路径，后续命令在同一个 shell 中执行：

```sh
export PRK_HOME="${PRK_HOME:-${XDG_CONFIG_HOME:-$HOME/.config}/pi-remote-kernel}"
H="$PRK_HOME"
```

如果出网要走 HTTP 代理，npm 可配置自己的代理。所有模型都走同一个代理时，用支持 `NODE_USE_ENV_PROXY` 的 Node（24.0 起，22.x 至少 22.21），在 `$H/prk.env` 中 `export HTTPS_PROXY=…`、`export NO_PROXY=127.0.0.1,localhost` 和 `export NODE_USE_ENV_PROXY=1`，不需要改 PRK 配置；Node 26.7 实测内置 `fetch` 和 `https` 模块都按它走代理，`NO_PROXY` 里的域名直连。如果模型端点应直连，把它的域名也加入 `NO_PROXY`。不同 provider 要走不同代理或部分直连时，见第 3 步的 `proxy` 字段。

完成标准：Node 和 Python 版本都满足，本机及目标机有 Python ≥3.9，npm registry（可以是镜像）可用。`npm ci` 安装 PRK 的锁定依赖；`@earendil-works/pi-env` 包携带 daemon，Gateway 按需启动本机 daemon 或向远程目标部署它。

## 2. 安装

```sh
scripts/prk.sh install
```

它会按锁文件安装根目录和 `web/` 依赖（包括已批准的 Pi SDK postinstall 补丁）、构建前端、以所选 Python 的绝对路径初始化新 home 中的 local `default` 实例，并执行离线格式迁移。旧实例的 `name` 键改为 `id`，值、显示名 `label` 和会话 `target` 绑定不变。`PRK_PYTHON` 指定其他 Python ≥3.9，默认 `python3`；它不安装或修改 Python 环境。已有配置不会重新初始化；迁移会转换旧格式，保留配置的可迁移内容和其他数据。已有 `prk.env` 和工具制品不会覆盖。包内已有 `assets/manifest.json` 和 `assets/store/` 时，仅在 home 尚无 `assets/` 时复制整套制品。

如果 `$H` 已存在，必须先停止所有使用它的 Gateway（包括由 systemd 或其他工作树启动的 Gateway），自行确认已停止，然后显式运行：

```sh
scripts/prk.sh install --gateway-stopped --kernelspec-directory /absolute/old/jupyter/kernels
```

最后一个参数可省略；它指向旧 kernelspec 的 `kernels` 目录，用于从 `prk-python` 的 `kernel.json` 读取实际绝对 Python 路径。路径不存在或无法读取时实例标为待补，不会默默改成 `python3`。远程实例不会从旧 URL 推断 SSH 命令，迁移后在网页实例设置补命令及 Python。迁移先预检，再在 `$H/before-pienv` 保存一次备份并逐文件原子替换；如果仅需替换实例 ID 键，原 `instances.toml` 单独备份到 `$H/before-instance-id/instances.toml`，不覆盖已有 pi-env 备份。失败时不要启动 Gateway，按错误所报告的备份完整性和替换情况恢复，不能使用不完整备份。新格式重复迁移只校验，不重复修改。保留原实例 ID 和会话绑定，历史会话仍可读。不要在 Gateway 运行时复制或迁移正在写入的 home。

从已有 checkout 打包给另一台机器：`scripts/package.sh /absolute/output` 要求所有项目变更已提交，归档该提交、当前 PRK home 的 `assets/manifest.json`、`assets/store/`（不含 Gateway 自动生成的内部制品缓存 `node`、`prk-native-tool-host`、`ghostty-shell-integration`、`ext-*`，目标机自己生成），以及 `$H/agent/settings.json` 里配置的插件：`npm:` 来源按当前已装版本重新安装成 `plugins/npm/`，绝对路径的本地目录从各自仓库的 HEAD 导出（有未提交改动会拒绝打包）并装好运行时依赖。其他来源类型会拒绝打包。`scripts/package.sh /absolute/output --skip <名字>` 可去掉某个插件，名字可写 `settings.json` 里的来源、npm 包名或本地目录名，可重复；写错会拒绝打包。不打包 home 配置、凭据或会话。目标机仍需从 npm registry 安装 PRK 的锁定依赖，pi-env daemon 随 npm 包提供。

旧主目录仍有 `config.json` 或 `instances.json` 时，安装与 Gateway 启动会拒绝继续；不双读、不回退。`node scripts/migrate-config-toml.mjs --home /absolute/prk-home-copy` 只接受已符合当前 local/sshCommand/python schema 的 JSON，并须先在离线副本操作；它使用当前 parser 校验，不能将旧 Jupyter JSON 转成 TOML 再接 pi-env 迁移。S6 专用迁移的输入是旧 split TOML。详见[配置迁移](docs/configuration.md#operator-migration-manual-not-automatic)。Pi/provider 的 `agent/*.json`、目标项目 `.prk/settings.json` 与 PRK 状态文件仍是 JSON。

### 旧会话升级：归档、原生设置与引用

已有 home 在打开新版前执行，空白新装跳过。受管会话只要还留有自己的 `gateway-session-trash` 记录（包括取消归档），新版就会将其列为不可读，提示停机后用 `scripts/migrate-archive.mjs` 离线转换。旧 `kernelLanguage` 会导致历史校验失败。`install` 只负责 pi-env 等安装步骤，不代替本次迁移。以下命令在新版源码根目录（依赖已就绪）或解开的新版 npm 包根目录执行，完整的旧 ID 和插件历史脚本仅在源码中。

1. 先保住每个设备、每个来源和标签页的草稿。等上传和发送结束，单独保存还在页面内存里的内容。保持旧站可访问，在**原标签页**直接打开该站一份不运行工作台的静态资源（如已加载的 `/assets/` 下的 CSS），不要新开标签。用 DevTools Snippets 运行 `scripts/archive-migration/migrate-tab.js` 的内容，再在控制台执行：

   ```js
   const plan = planPrkTab(); plan.keys
   // 确认列表后再应用
   plan.apply(); planPrkTab().keys
   ```

   复查应为空。脚本只操作当前来源 `/api` 的 `sessionStorage`，把顶层滚动位置合入 `presentation`，补旧 `atEnd`，转换草稿及发送回执中的旧引文。不会提交或重发。`plan.backup()` 返回原值，含私密内容；默认只留在内存。保留此页直至服务端核对完成，失败在同页运行 `plan.rollback()`（也适用于部分写入）；刷新或离开即失去内存备份。无法用控制台的设备请先手工保存草稿、引文和附件路径；服务器不能代迁浏览器数据。

2. 停止使用该 home 的所有 Gateway 及其他写入端，备份完整 home，先在离线副本操作。按原格式只做所需前序步骤：旧路由名按[原生 ID 迁移](docs/wire/sessions.md)先转 ID（含 QQ 状态），产物仍是 v3；旧 split TOML / v3 绑定按[pi-env 迁移](docs/configuration.md#operator-migration-manual-not-automatic)转成 v4。现有 v4 直接做下一步。旧 JSON 的支持范围见上文。已有配置或插件不符合当前 schema 时先解决对应前置，不能用本次迁移跨过未支持的旧版本。

3. 核对 `session.historyDir` 指向副本内实际历史目录（默认 `sessions`，仅直属 `.jsonl`），显式指定绝对路径；外置历史需先连同配置整理到离线副本内。先单独执行预检，确认 `directory`、`scanned` 和变更列表，再应用：

   ```sh
   H=/absolute/path/to/offline-home
   node scripts/migrate-archive.mjs --home "$H"
   # 预检通过、确认无写入端后
   node scripts/migrate-archive.mjs --home "$H" --apply --gateway-stopped
   node scripts/migrate-archive.mjs --home "$H"
   ```

   `--gateway-stopped` 是操作员确认，不负责停服。脚本按原顺序转换受管会话各分支的归档/取消归档记录为 `gateway-session-archive` + `archived`，移除原生设置中的 `kernelLanguage` 和配置的 `limits.bindingMessageChars`，只改用户消息末尾结构化目录的旧引用类型，保留正文、引用块、来源、ID、父链和组。无法配对的来源或无效旧目录边界会报错，勿猜 ID。未受管历史不转换。复查 `changes` 应为空；重复应用无变化时不写备份。

4. 脚本先暂存、复查原文、备份变更文件到 `$H/before-archive/`，再逐文件原子替换，**不是多文件事务**。异常保持停机。只有确认备份完整才可用下列命令恢复本步骤（`preservation.json` 是清单）；不完整的备份不可用，必要时丢弃副本并从完整备份重做。

   ```sh
   rsync -a --exclude=/preservation.json "$H/before-archive/" "$H/"
   ```

   核对后把已用备份移出 home 再重试，不覆盖旧备份。前序迁移须按各自说明逆序恢复，或还原完整原版 home 和对应程序。确认成功后才切换到已转换的数据并启动新版，在原标签页直接导航至新版，勿后退恢复旧工作台。


### 从 npm 包安装

构建主包和远程插件包需使用 npm 12。远程插件打包在 Gateway 机器执行，确认其服务环境中的 `npm` 版本。
`scripts/build-npm-package.sh [输出目录]` 从已提交的 HEAD 构建 `prk-agent-<版本>.tgz`（默认放 `dist/`），发布就发这个文件（`npm publish dist/prk-agent-<版本>.tgz`）；在仓库里直接 `npm publish` 会被 `prepublishOnly` 拒绝，免得发出未编译的源码。正式发布由 `.github/workflows/release.yml` 在推送 `v*` tag 时完成。构建产物：TypeScript 预编译成 JavaScript，前端预构建为 `web/dist/`，生产依赖整树按锁文件打进包（`bundleDependencies`），Pi SDK 补丁在打包时已打好。目标机不跑安装脚本、不需要 registry，也不装前端依赖。

```sh
npx --yes --package ./prk-agent-0.1.0.tgz prk-agent        # 一次性运行；npm 12 要用 --package，裸路径会被当成可执行文件
npm i -g ./prk-agent-0.1.0.tgz && prk-agent                # 或全局安装
```

`prk-agent` 就是 `scripts/prk.sh`，用法见第 6 步。home 不存在时首次运行先按本节的 `install` 初始化（检查 Python ≥3.9，缺了直接报错退出），再在前台启动 Gateway 和 Web，打印访问地址与登录链接。已有 home 升级时，先停掉 Gateway，再运行 `prk-agent install --gateway-stopped` 做离线迁移；包模式的 `install` 跳过 `npm ci` 和前端构建。包里带 linux x86_64 的官方 musl 版 `rg` 15.2.0 和 `fd` 10.5.0（`assets/`，许可证在 `assets/licenses/`），新 home 首次初始化时复制进去；不带 Bun，所以新 home 的 `config.toml` 写入 `[remoteHost] runtime = "node"`，扩展宿主直接用 Gateway 自己的 Node。已有 home 的制品和运行时设置不变。其他架构或要用 Bun 时按下文「从源码准备实例制品」导入。

### 随包插件

包里有 `plugins/` 时，`install` 会把插件装进 home，Gateway 启动时直接加载，不再下载：

- `plugins/npm/` 整个替换 `$H/agent/npm/`。`settings.json` 里的 `npm:<包名>` 来源会在这里找到已装好的版本。
- `plugins/local/<名字>/` 整个替换 `$H/agent/plugins/<名字>/`，作为本地目录插件加载。
- `$H/agent/settings.json` 的 `packages` 里还没有的来源会追加进去（启用状态、位置与打包机一致），每加一条打印一行 `settings.json: added …`。已有条目原样保留，不改启用状态，也不删除。

这两个目录只放插件包内容，不放用户数据；重新安装新包就是更新插件。不想要的插件在网页「插件」页停用或删除。`settings.json` 里不随包提供的来源（比如 `git:` 或包里没有的 `npm:` 包），Gateway 仍会尝试下载；下载失败只是该插件不加载，原因在「插件」页和 Gateway 日志里。

从源码安装没有预置的随包插件。给另一台机器打包时，先核对所选插件是否依赖打包机上的服务、配置文件或特定平台的原生二进制，用 `--skip` 去掉目标机不具备条件的插件。插件在 Gateway 启动时发出 warning 或 error 通知时，Gateway 会拒绝启动；详细原因见 Gateway 日志。

完成标准：输出包含 `Installed. …`；`$H/instances.toml` 存在且权限 600；随包时每个插件有一行 `plugin files: …`。

### 从源码准备实例制品

源码不包含工具制品。首次创建会话前需要对应目标架构的 Linux `rg` 和 `fd`，`remoteHost.runtime = "bun"` 时还要 `bun`（`install` 给新 home 写的是 `node`）；已带齐制品的安装包可跳过本节。准备目标机能运行的可执行文件：[Bun](https://bun.com/docs/installation)、[ripgrep](https://github.com/BurntSushi/ripgrep/releases) 和 [fd](https://github.com/sharkdp/fd/releases)。对于同架构同发行版的本机实例，可直接用发行版提供的 `rg`、`fd`（Debian/Ubuntu 对应 `ripgrep`、`fd-find`，后者的命令名为 `fdfind`）。

Gateway 停止时，把工具导入当前 PRK home。以下为本机实例的例子：先设置 `BUN_BINARY` 为所下载的 Bun 可执行文件的绝对路径，不是压缩包或目录。

```sh
arch=$(uname -m)          # linux 平台目录使用 x86_64 或 aarch64
install -Dm755 "$BUN_BINARY" "$H/assets/bin/bun/linux-$arch/bun"
install -Dm755 "$(command -v rg)" "$H/assets/bin/rg/linux-$arch/rg"
install -Dm755 "$(command -v fd || command -v fdfind)" "$H/assets/bin/fd/linux-$arch/fd"
node scripts/import-tool-artifacts.mjs --home "$H" --version imported
```

完成标准：首次导入输出三条 `Imported ...`。其他架构或已有制品时，按[制品管理](docs/configuration/execution.md#gateway-distributed-clis-tool_bin)为相应平台上传并选择当前版本。只有选用托管 Python 时才需另备 uv 与 Python 归档；现有 Python 不需要装 uv。

## 3. 接模型 provider

Pi 已支持的 provider 可直接使用 `agent/auth.json` 或其支持的环境变量，参见[模型配置](docs/configuration.md#models-and-provider-plugins)。下例演示通过 `agent/models.json` 接入兼容端点。先从 provider 文档确认 API 协议、base URL、模型 ID 和认证方式。

对于提供 `/models` 列表且使用 Bearer 认证的兼容端点，可选用 Bash 检查连接。key 经标准输入传给 `curl`，不会出现在进程参数中：

```bash
read -rs KEY
printf 'Authorization: Bearer %s\n' "$KEY" | curl -fsS -H @- 'https://provider.example.com/v1/models'
unset KEY
```

写 `$H/agent/models.json`（`chmod 600`）。`api` 按协议选 `openai-completions`、`openai-responses` 或 `anthropic-messages`：

```json
{
  "providers": {
    "custom": {
      "baseUrl": "https://provider.example.com/v1",
      "api": "openai-completions",
      "apiKey": "<key>",
      "models": [
        { "id": "<模型名>", "input": ["text", "image"], "contextWindow": 128000, "maxTokens": 16000 }
      ]
    }
  }
}
```

`contextWindow`、`maxTokens` 按 provider 文档填；纯文本模型去掉 `"input"` 里的 `"image"`。用可信的私有 CA 时，在 `$H/prk.env` 加 `export NODE_EXTRA_CA_CERTS=/path/to/ca.pem`。

内网里有的 provider 要经公司代理、有的要直连时，在 provider 上写 `proxy`：代理 URL（`http://` 或 `https://`，可带 `user:password@`），或 `false` 表示强制直连（即使设了 `NODE_USE_ENV_PROXY` 也不走环境代理）；不写则沿用进程默认。provider ID 不能和 Pi 内置 provider（`openai`、`anthropic`、`google` 等）重名，否则 Gateway 拒绝启动：

```json
{
  "providers": {
    "intranet": {
      "baseUrl": "https://llm.example.internal/v1",
      "api": "openai-completions",
      "apiKey": "<key>",
      "proxy": false,
      "models": [{ "id": "<模型名>" }]
    },
    "external": {
      "baseUrl": "https://provider.example.com/v1",
      "api": "openai-completions",
      "apiKey": "<key>",
      "proxy": "http://proxy.example.internal:3128",
      "models": [{ "id": "<模型名>" }]
    }
  }
}
```

改完重启 Gateway，Gateway 日志里每个配了 `proxy` 的 provider 有一行 `[provider-proxy] external: http://proxy.example.internal:3128`（或 `direct`）。取值规则和不支持的 API 见[按 provider 配置出站代理](docs/configuration.md#per-provider-outbound-proxy)。

首次建会话时，Pi 会从已配置认证的模型里选择一个。打开会话，在输入框下方切换模型和思考档；PRK 会记住你的选择，供下一次新建会话使用。用 `/api/models` 检查目标模型是否可用，选支持工具调用的模型。

只验收启动和 HTTP 时，可跳过凭据配置；发送消息前需配置一个可用的模型。

## 4. 启动并验收

```sh
scripts/prk.sh            # 前台运行 Gateway，同一进程提供 socket、/api 和网页
```

检查直连 API、网页和网页代理均返回 HTTP 200（使用默认端口）：

```sh
TOKEN=$(cat "$H/web-token")
curl -fsS -H "Authorization: Bearer $TOKEN" -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8787/api/workbench
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8787/
```

新建、唤醒或重载会话时，Gateway 发现实例环境不是当前版本会自动下发并等它完成，首次可能要多等一会儿。也可以先手动准备 `default` 实例环境，提前看到结果。下面使用默认 Web 端口 `8787`；如果端口顺延或改过 `PRK_WEB_PORT`，同步调整 URL 和 `Origin`：

```sh
TOKEN=$(cat "$H/web-token")
curl -fsS -H "Authorization: Bearer $TOKEN" -H 'Origin: http://127.0.0.1:8787' -H 'Content-Type: application/json' \
  --data '{}' http://127.0.0.1:8787/api/targets/default/environment
curl -fsS -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8787/api/targets/default/environment
```

隔几秒重新执行 GET，等 `status` 为 `ready`；如为 `failed`，按返回的错误排查。这时创建会话同样会报 `DEPLOYMENT_FAILED`。

创建测试会话：

```sh
SID=$(node src/main.ts attach create --target default --label smoke | python3 -c 'import sys,json;print(json.load(sys.stdin)["session"]["sessionId"])')
printf 'session: %s\n' "$SID"
```

没有模型凭据时跳过下面的模型调用，直接关闭测试会话。有模型凭据时，再跑一轮真实调用，确认模型能调到 Python：

```sh
OP=$(node src/main.ts attach send --session "$SID" --message "Use the Python tool to compute 6*7 and print it. Then reply with only the number." | python3 -c 'import sys,json;print(json.load(sys.stdin)["operationId"])')
# 每两秒查一次，直到这个 operation 出现在 recentOperations 里
node src/main.ts attach state --session "$SID" | python3 -c 'import sys,json;d=json.load(sys.stdin);print([o.get("status") for o in d.get("recentOperations",[]) if o.get("operationId")==sys.argv[1]])' "$OP"
node src/main.ts attach messages --session "$SID"
```

最后关闭测试会话：

```sh
node src/main.ts attach close-session --session "$SID"
```

完成标准：operation 状态是 `completed`；messages 里有一次 `kernel_code` 调用，tool 结果含 `42`，最后的回答是 `42`。

## 5. 访问网页

Gateway 进程自己提供 HTTP，默认监听 `127.0.0.1:8787`（端口被占自动 `+1` 顺延，设 `PRK_WEB_STRICT_PORT=1` 或 `--strict-port` 可关闭顺延），同一端口提供 `/api` 和 `web/dist` 静态页，并默认开启 Token 登录（首次启动自动生成 256-bit 随机令牌写入 `$H/web-token`（`0600`），启动日志会打印一次 `http://<host>:<port>/?token=...` 链接）。从自己的电脑用 SSH 隧道访问：

```sh
ssh -L 8787:127.0.0.1:8787 user@server.example.com
# 用启动日志里的一次性链接登录，或打开 http://127.0.0.1:8787/ 输入 $H/web-token 中的令牌
```

只有用户明确要求时才把 `PRK_WEB_HOST` 改成局域网地址；起始端口可用 `PRK_WEB_PORT` 调整，纯 API 模式设 `PRK_WEB_UI=0`（`--no-ui`），完全不开 HTTP、只留 Unix socket 用 `--no-http`，可信私网按需免登可在 `config.toml` 配 `[http.auth] enabled = false` 或设 `PRK_WEB_AUTH=0`（`--no-auth`）。不要通过命令行参数传递明文 token。

## 6. 日常操作

`scripts/prk.sh`（npm 安装时是 `prk-agent`）不带参数就在当前终端前台运行 Gateway：同一个进程拥有全部会话和 kernel，对外提供 Unix socket、HTTP API 和网页（`--no-ui` 只开 API，`--no-http` 只开 socket）。Ctrl-C、`kill`（TERM）或关闭终端时先关 HTTP，再由 Gateway 关掉自己的 kernel 后退出。它不会转到后台，也不会自己重启：要常驻就放进 tmux/screen，或者用下面的 systemd 用户服务。本机及远程 daemon 由 Gateway 按需管理，不需要独立的 Jupyter 服务。

### 用 systemd 用户服务常驻

npm 全局安装后，`prk-agent service install` 写入 `~/.config/systemd/user/prk-agent.service`，然后 `daemon-reload` 并 `enable --now`。`ExecStart` 是全局安装的 `prk-agent` 绝对路径、不带参数；`PATH` 写入当时 `node` 所在目录（用户服务的 `PATH` 没有 nvm 和 npm 全局目录）；PRK home 不在默认位置时一并写入 `PRK_HOME`；进程异常退出由 systemd 按 `Restart=on-failure` 拉起。从 npx 缓存或源码 checkout 运行 `service install` 会直接报错，提示先 `npm i -g prk-agent`。这个服务在跑时，终端里再起一份前台 `prk-agent` 会被拒绝，免得两份抢端口和 Gateway socket。

```sh
npm i -g prk-agent
prk-agent service install
loginctl enable-linger "$USER"                                  # 未登录时也保持运行
journalctl --user -u prk-agent -f                               # 日志
npm i -g prk-agent@latest && systemctl --user restart prk-agent  # 升级
```

换了 node 的位置（比如 nvm 切了版本）或 PRK home 后，重新运行一次 `prk-agent service install` 更新 unit。设置页的「重启 Gateway」要在 `config.toml` 配 `[gateway] systemdUnit = "prk-agent.service"`；HTTP 和 Gateway 在同一进程，重启时这次请求的应答会随进程一起断掉，页面按断线重连，重启结果在重连后看。

### 由外部 Web 服务器托管网页（可选）

网页只是 `web/dist` 下的静态文件（npm 安装在 `$(npm root -g)/prk-agent/web/dist`），是 `/api` 的客户端。想交给 nginx 之类托管时，用 `--no-ui`（或 `PRK_WEB_UI=0`）启动 PRK，让 nginx 的 `root` 指向这个目录、`try_files $uri /index.html`，并把 `/api/` 原样反代到 `http://127.0.0.1:8787`（终端和 browser-bridge 走 WebSocket，要带 `Upgrade`/`Connection` 头）。登录页由 PRK 的网页托管提供，`--no-ui` 时没有；网页遇到 401 只会刷新页面，所以这种部署要把认证交给反代（比如客户端证书或 basic auth），PRK 用 `--no-auth`（或 `PRK_WEB_AUTH=0`）启动，并且只监听 `127.0.0.1`。升级 PRK 后 `web/dist` 跟着换，nginx 不用改。

### 查看 Gateway 指标

Gateway 在 `127.0.0.1:9464`（`config.toml` 的 `[metrics]`，默认开启）提供 Prometheus 文本指标，默认只听 loopback，`host` 可改成别的 IP 字面量（如本机的 Tailscale 地址，让别的机器抓取；端点没有鉴权，同网络能访问的人都能读到指标）。开关、地址和端口也可在设置 → 通用 → 调试里改，立即生效、不用重启 Gateway；启动时地址或端口无法监听（开机时 Tailscale 地址可能还没就绪）不会让 Gateway 起不来，只是这一轮不提供指标，日志里有 `Gateway metrics are off`，设置页同样显示原因，地址就绪后在设置页保存一次即可恢复，不会自动重试。它描述的是 Gateway 进程本身：事件循环延迟、每个插件钩子的同步耗时、大帧序列化和历史加载的耗时与字节数、各状态会话数、模型请求时长。指标清单和含义见 [docs/metrics.md](docs/metrics.md)。

```sh
curl -s http://127.0.0.1:9464/metrics | grep -E '^prk_(eventloop|stalls|plugin_hook_sync_seconds_(count|sum))'
journalctl --user -u prk-gateway | grep 'Gateway stall'   # 超过阈值（默认 200 ms）的卡顿日志
```

Prometheus 抓取：Prometheus 和 Gateway 在同一台机器上时，加一个 job 即可；不在同一台时用 SSH 隧道把端口转过去，或把 `metrics.host` 设成 Tailscale 地址、`targets` 写 `<该地址>:9464`。

```yaml
scrape_configs:
  - job_name: prk-gateway
    scrape_interval: 15s
    static_configs:
      - targets: ["127.0.0.1:9464"]
```

整个网页同时卡住时，先看 `prk_eventloop_window_max_seconds` 在 0.2 s 以上的桶，再用 `prk_plugin_hook_sync_seconds` 按 `plugin`、`event` 找出同步耗时最长的钩子。Gateway 卡死时抓取会超时，`up` 变 0。

## 排错

| 现象 | 看哪里 / 怎么处理 |
|---|---|
| 所有会话同时卡住 | `journalctl --user -u prk-gateway \| grep 'Gateway stall'`：`kind=plugin_hook` 指出插件和事件，`kind=history_load`/`frame_*` 指出大文件或大帧，只有 `kind=event_loop` 说明阻塞来自没被计时的同步代码。详见 [docs/metrics.md](docs/metrics.md)。 |
| 前台输出 `prk: gateway exited; stopping` | 往上看 `[gateway]` 开头的日志。`$H/agent/settings.json` 里有不随包提供的插件来源时，Gateway 启动会先尝试下载，内网要等到超时。 |
| 某个插件没加载 | 网页「插件」页看错误；Gateway 日志里搜插件名。随包插件缺文件时重新跑 `scripts/prk.sh install --gateway-stopped`。 |
| 日志最后一行是 `Gateway command failed`，前面有某个插件的 warning | 那个插件在启动时发了通知，Gateway 因此拒绝启动。在 `$H/agent/settings.json` 里把它的 `enabled` 改成 `false`（这时网页还打不开），再启动。 |
| 模型回合 `failed`，消息里是 `Request failed` | Gateway 日志里有 provider 的详细错误。常见原因：Gateway 没走代理（见第 1 步的 `NODE_USE_ENV_PROXY=1`）、证书（`NODE_EXTRA_CA_CERTS`）、`api` 协议选错、模型名不对。 |
| 模型回合 `failed`，日志里是 `WebSocket error` 或访问了 `/backend-api/` | 用的是 `pi-cliproxyapi-provider` 插件，它走 `<baseUrl>/backend-api/`。改用第 3 步的 `models.json` 写法。 |
| Python 解释器不可用或版本低于 3.9 | 检查目标实例的 Python 绝对路径和目标机上的实际版本；在网页实例设置测试连接并重新选择解释器。 |
| 实例环境下发报 `No current … artifact` | 源码安装请先导入第 2 步的工具制品，确保平台匹配；已有制品请检查该工具的当前版本。 |
| 实例提示待补配置 | 在实例设置填写无人值守连接命令并测试，再选择 Python；local 只需 Python。交互密码、OTP 和 MFA 菜单不受支持。 |

For contributor checks, see the [test environment](docs/kernel-recovery.md#test-environment).
