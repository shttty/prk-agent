# Pi SDK 补丁

## PRK 配置目录与环境变量隔离

- 改什么：`scripts/patch-pi.mjs` 在 `@earendil-works/pi-coding-agent/package.json` 写入 `piConfig = {name:"prk", configDir:".prk"}`。脚本由 `postinstall` 在安装时执行；配置已一致时不写入，可重复执行。
- 为什么改：Pi 的项目目录名 `CONFIG_DIR_NAME` 和环境变量名 `ENV_AGENT_DIR` 在模块加载时从 Pi 自己的 `package.json` 读出，SDK 没有参数可以传。不改的话，PRK 会话会读到项目里给用户自用 Pi 准备的 `.pi/` 配置；PRK 子进程会带上 `PI_CODING_AGENT_DIR`，在 PRK 终端里运行 `pi` 会用错 agent 目录。改后分别为 `.prk` 和 `PRK_CODING_AGENT_DIR`。这个钩子是 Pi 文档 `docs/cli-integration.md`「Fork and rebrand Pi」写给源码 fork 的用法。
- 怎么检查：`src/application/sdk-brand/assert-brand.ts` 在 Gateway 启动时校验 `CONFIG_DIR_NAME === ".prk"`，不相等就拒绝启动。
- 适用版本：Pi **1.10.0**；其发布产物 `dist/config.js` 的 `piConfig` 机制未变，继续只改原有 `piConfig` metadata。升级时复核该改动。
## PRK provider 所有权策略（2026-11-17 批准）

- 改什么：仅由 `scripts/patch-pi.mjs` 修改 Pi **1.10.0** 的 extension loader、resource loader、runner 与对应声明，增加 `providerPolicy` 与 `providerOnly`；不修改 ModelRuntime、模型请求或凭据实现。
- 公开接口缺口：原 `extensionsOverride` 在工厂执行后才到达，无法观察加载期注销；抛错会整体丢弃插件。新策略在工厂提交时处理 registerProvider 两个重载及 unregisterProvider，运行期仍逐次处理。true 执行、false 确认但不执行、字符串拒绝并报告结构化 `PROVIDER_POLICY` 错误；拒绝不打断其他工具、hook、命令注册。
- 工厂成功才提交 provider 变更；providerOnly 在普通 runtime 变更与 flag 提交前，丢弃没有允许注册 provider 的实例及其 SDK 总线订阅。不承诺回滚插件自己的 JS、timer 或文件副作用。所有权与手写优先规则属于 PRK，见 [模型配置](../configuration.md)。
- 包来源来自 Pi 资源元数据，非 package 来源使用扩展路径作为身份；不以源码文本猜测 provider。策略错误同时保存在资源错误与运行期 runner 错误事件中。
- 启动检查：`src/application/sdk-brand/assert-provider-policy.ts` 实际加载隔离工厂，核对注册／注销均被拒绝、命令保留和非 provider 丢弃；任一行为不符拒绝启动。版本或源码锚点不符时补丁脚本拒绝，升级时须重审所有修改。
- 当时的聚焦验证使用真实 SDK、真实包加载及内置 faux provider，覆盖双重载、加载期及绑定后注销、结构化错误、保留注册、已有模型流和非 provider 总线订阅清理。

## 按目标模型计量（Pi 1.10.0）

`estimateTokens` 原来只接收消息，内部切点也直接调用模块内函数，SDK 没有估算器参数。`scripts/patch-pi.mjs` 在安装时修改 `dist/core/compaction/{compaction,branch-summarization}.js` 及声明和 `dist/core/agent-session.js`。版本或锚点不匹配时停止。升级须复核两条切点路径、分支摘要预算、投影失效、自动/手动压缩、虚拟路由及压缩后的用量。

- 估算和切点入口末尾可传 `{ id, provider }`。Gateway 有目标模型时延迟加载 `scripts/token-meter.cjs`，按编码分片计数，图片仍按 1,200。未知编码首次写时间戳告警，文本按 UTF-8 字节数 ÷ 3.5 估算。不同未知模型不互借 usage。
- 同编码且来源有效时沿用最近实报，只估增量。编码失配后按目标模型重算当前投影，不向前找别的旧 usage。压缩后首条回复前的未知占用仍用 Pi 原规则。
- `/shake` 和前台保尾、常驻摘要用前台模型；独立 LCM 的生成窗口及输出检查用生成模型。无模型参数保留原版行为。Workspace 工具宿主只走原接口，不分发分词依赖。
- 分词依赖是 npm 上的 `utok-node`（`^0.1.1`，linux x64、glibc ≥ 2.28），随根依赖安装，npm 包里随 `bundleDependencies` 打进去。Gateway 的 `assertTokenMeter` 在载入用户扩展前对照实际分词结果，缺包、未打补丁或行为异常时拒绝启动。
