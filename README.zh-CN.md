# PRK（pi-remote-kernel）

[English](README.md) · 简体中文

![PRK 架构图](docs/architecture.svg)

PRK 是一个基于 [Pi SDK](https://pi.dev/) 的 agent 宿主，长期挂在一台机器上运行。我写它是因为想让模型在好几台机器上干活，又不想每台都装一套 agent，也不想把文件在机器之间搬来搬去。

所以 PRK 把事情分成了三块。Gateway 是唯一管会话的进程，对话历史、排队和调度都在它那里。真正干活的是目标机：Gateway 通过 SSH（或者任何能免交互登录的命令）在目标机上起一个 daemon，模型的代码在那里跑，文件在那里读写，传回来的只有结果。浏览器和命令行只是客户端，关掉网页、换台电脑再打开，会话还在原地继续。

## 用起来是什么样

每个会话在目标机上有一个常驻的 Python kernel。上一次调用读进来的数据、算好的变量，下一次还在，不用重新加载。做数据分析或者排查线上问题时，这一点很省事。

读文件、改文件、grep 都直接在目标机上执行。耗时的命令可以放进终端里跑，命令结束或者一段时间没有输出，模型会被叫醒接着处理。网页上看到的是同一个终端，需要的时候你可以直接接手。

一个会话可以派出几个子会话并行干活，子会话可以在别的机器上，做完的结果会自动交回来。会话之间也可以直接发消息。

模型、provider、扩展和 skill 都按 Pi 的方式配置。对话历史、分支和上下文压缩用的是 Pi SDK 自己的实现，PRK 没有改 Pi。

网页上可以聊天、浏览和编辑目标机上的文件、开终端，也可以管理会话、机器和插件，手机上也能用。

## 出问题的时候

每个 kernel 跑在单独的 systemd scope 里，有内存上限，内存爆了只会杀掉它自己。kernel 崩了或者连接断了，下次输入时会重新起一个；目标机连不上会马上报错，不会一直卡着。会话可以休眠，唤醒以后历史都还在。Gateway 卡死的话，可以在网页上重启。

## 使用前请注意

PRK 设计给一个人在自己的机器和内网里使用。单进程 `web` 服务默认监听 `127.0.0.1:8787`（端口被占自动 `+1` 顺延）同时托管 API 与构建后的网页，并默认开启类 Jupyter 的 Token 登录（自动生成 256-bit 随机令牌持久化到 `0600` 权限的 `<PRK home>/web-token`，可在 `config.toml` 的 `[http.auth]` 调整或关闭）。从别的电脑访问请用 SSH 隧道或内网反代，不要直接暴露到公网。

目前只支持 Linux。项目还在频繁改动，配置格式和接口随时可能变，不保证兼容旧版本。大部分设计文档是中文写的。

## 安装

需要 Linux x86_64、glibc 2.28 以上、Node.js 22.19 以上、Python 3.9 以上。npm 包是自包含的：编译好的代码、构建好的网页、按锁文件打进去的整棵依赖树，以及 `rg` 和 `fd`，拿到 tgz 不连 registry 也能装。

```sh
npx prk-agent              # 或者 npm i -g prk-agent && prk-agent
```

它在前台运行 Gateway：一个进程拥有全部会话，同时提供 HTTP API 和网页，并打印地址和登录链接，Ctrl-C 停止。首次运行会初始化 `~/.config/pi-remote-kernel`。要常驻就放进 tmux，或者在 `npm i -g` 之后运行 `prk-agent service install`，装一个失败自动拉起的 systemd 用户服务（升级：`npm i -g prk-agent@latest && systemctl --user restart prk-agent`；日志：`journalctl --user -u prk-agent -f`）。`--no-ui` 只开 API，`--no-http` 只开 Unix socket。

从源码装：

```sh
git clone https://github.com/shttty/prk-agent.git
cd prk-agent
scripts/prk.sh install
# 导入 rg / fd，配置模型：见安装指南第 2、3 步
scripts/prk.sh             # 前台运行 Gateway 和 Web，Ctrl-C 一起停
```

然后接上模型，打开它打印的地址（通常是 <http://127.0.0.1:8787/>）。导入工具、接模型、确认模型真的能调用 kernel 的完整步骤在[安装指南](INSTALL.md)里。

## 文档

[安装指南](INSTALL.md)讲安装、接模型、验收、日常启停和排错。[配置参考](docs/configuration.md)讲 PRK home、`config.toml`、`instances.toml` 和 `agent/` 下的 Pi 设置，本机和远程机器的配置字段在[实例参考](docs/configuration/instances.md)。想自己写客户端，看 [Gateway 协议](docs/wire/)和[跨进程约定](docs/contract.md)。想给 kernel 加自己的 Python 工具，看 [kernel 工具模块](docs/kernel-tools.md)。

## 开发

用 `npm ci && npm --prefix web ci` 安装依赖。

按[受影响的行为选测](docs/kernel-recovery.md#test-environment)。`npm test -- <测试文件…>` 只给单测就聚焦跑，带集成或浏览器文件就先跑一次快层，再跑指定文件。无参 `npm test` 跑快层。仅用户明确要求本次全量时，独占跑 `npm run check`。

用 `npm --prefix web run dev` 启动带热更新的 Vite。它默认把 `/api` 代理到 `http://127.0.0.1:8787`。如果启动脚本打印了其他地址，把 `PRK_API` 设为实际的协议、主机和端口。

代码按目录组织：一个目录是一个对象，一个文件是一个方法，单个代码文件不超过 200 行有效代码。动手之前请先读 [AGENTS.md](AGENTS.md)，项目的规矩都在里面；已经定下的决策和接下来的计划在 [PLAN.md](PLAN.md)。

## 许可证

PRK 自有部分按 [MIT + NO CLAUDE (MITNC-1.0)](LICENSE) 授权，版权所有 2026 Iris Rinne。[docs/pi-sdk](docs/pi-sdk/README.md) 转载的 Pi 文档和示例保留上游的 MIT 版权声明。仓库中的 [Ghostty zsh 集成](vendor/ghostty-shell-integration/zsh/UPSTREAM.md) 单独按 [GPL-3.0-or-later](vendor/ghostty-shell-integration/zsh/LICENSE) 授权。随仓库分发的字体等第三方资源，各自沿用原来的许可证。
