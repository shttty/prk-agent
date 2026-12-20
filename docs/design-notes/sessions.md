## 会话通信：一个收件箱，固定控制权

跨边界义务见 [通信契约](../contract.md#请求与结果)，工具参数、交付字段与控制规则见 [会话线协议](../wire/sessions.md#session-tools-and-inbox-delivery) 和 [原生接口入口](../wire/native.md#session-tools-and-control)。

### 派活、同伴消息和跨项目交接

`session_spawn` 建自己的子会话；`session_send` 发给现有会话（默认下级向严格上级 `followUp`、其余 `steer`，显式优先）；找不到合适接收者时，顶层 user 用 `session_open` 在已有项目或未归类新开独立会话（可附 `subscribe:true` 先订后投）。`session_subscribe` 可订阅其他会话的状态，按投递时控制关系决定是否附详情，用户直聊接纳后静默退订；纯状态通知唤醒的轮次不再自动回推；`session_result` 交付任务（`persistent` 允许多次提交新 `resultId`）；`session_list` 与 `session_read_tool` 构成按需深查闭环；`session_manage` 管销毁、转交和项目归属；`entry_send` 是主动推到 IM 的出口。兄弟子会话与同项目顶层会话在入场新 `user` 消息增量附带同级会话表（`gateway-peer-roster`），父会话恢复时兜底扫描直属未结子会话经内部消息提示，两者均不进系统提示词以保缓存。派活档位改为可配置的 `derivation.delegationPolicies`（主会话内置 `triage`，普通会话与角色内置 4 档；自定义档位显式指定 `scope`，可选 `spawns` 取交集）。

### 交付不再要求 acknowledge

普通消息、转交提议与任务结果走同一收件箱，按接收顺序合并。结果先写当前父会话的原生 receipt，作为唯一持久交付凭据，再入箱；receipt 不代表模型已读。删除 acknowledge，是为了不让父会话用额外工具确认一次已经完成的交付；receipt 只把 temporary 子会话标为 delivered，当前 SDK 运行自然收束并完成宿主操作后才停止归档，不中断正在提交结果的一轮。内存消息不重放，不增加恢复队列或重试调度。

steer 在 turn_end 插入；followUp 使用 SDK 的公开整轮边界；abort 沿宿主取消链中断当前工具后重新准入，保留 kernel 与积压消息。SDK 始终拥有执行与消息队列状态，项目只保留已批准的有界传输收件箱。

子会话交付结论附 `file:line`，执行证据附命令与退出码，让父会话可以低成本抽查。只读调研默认信任，只抽查下一步依赖的一两条结论；代码结果看 diff、跑相关测试，不重做排查。仅在结论矛盾、与已知事实冲突或下一步不可逆时深挖。

### main 管全局，父会话管自己的树

main、项目、未归类是并列空间。main 名单独立于项目元数据，只能收本机顶层 user 会话；归属在创建时确定，可以有多个。main 陪聊、分诊、调度，直接操作只做一次且最多阻塞 10 秒。main 不派生、不接收转交的子会话。观察用 [JSONL 活动报表](../../scripts/session-activity/README.md)，不在 Gateway 另加埋点。

模型控制权只来自 main 归属或目标的 owner 链。收到定向转交的 pendingOwner 仅能接受该提议；用户管理 API 不走模型授权。owner 是当前父会话，转交不改最早派出方 `createdBy`。项目归属不授予控制权。

入口和空间分开。Gateway 维护每个外部客户端的绑定；新入口没有绑定时，IM 适配器在下一条消息新建 main 会话。入口也能挂到项目、未归类或子会话。归档／销毁解绑，恢复不自动重绑。Hook 直接指定负责研判的会话，不随 IM 切换。

派生生命周期统一为 `temporary`（交付后停止归档）、`persistent`（保留到销毁）与仅用户可升级的 `user`。旧值不兼容读取；部署前使用一次性迁移脚本（未随仓库发布）在停机副本上迁移会话 JSONL 与配置，脚本不进入运行时。

## 会话分支与元数据归属

关联 [WEB-5](../contract.md)、[GEN-7](../contract.md)、[WEB-7](../contract.md)、[模块约定](../wire/native.md#约定)、[模块约定](../wire/targets.md#约定)。
来源：原 `gateway-wire.md:438,464-467,470-472,479,696`。

- 新建与恢复分别打开独立或已有的受管路由，不提供源身份替换、跨文件事务或回滚。独立的 `SessionManager` 接收实例使原管理器、文件和叶节点不受分支复制影响。
- 会话投影（`stored()`、派生信息、网关权威记录、原生会话状态）按 `SessionManager` 实例缓存，键为公开的 `getEntryCount()` 与 `getLeafId()`，`stored()` 另加记录的 target 与 cwd。依据是 SDK 声明的 append-only：追加改条目数，`branch()` 改叶节点，条目不改不删；换管理器实例自然不命中。缓存只是同一权威的派生结果，没有失效入口，也不另存状态。读失败按同一键复用。
- 开发套件中不含助手消息的克隆可能无法原生落盘；项目没有伪造助手消息或自定义序列化兜底。已列出的开发套件、存储、职责与原生浏览器检查只覆盖真实执行过的映射，不证明真实外部模型质量。
- 管理器具有自身主体绑定时，才按该主体筛选网关权威记录；原生设置、项目、上下文和 SDK 历史仍不被过滤。分支头若无自身绑定则不受管；格式错误的受管绑定仍报错。
- 输入回执不是结果交付账本。派生结果先写当前父会话原生 receipt，再作为同伴消息进入同一收件箱；不再生成单独的结果或转交通知，不要求确认，不自动重放。
- 原生自定义通知用于宿主反馈，也用于 [外部 Hook](../wire/native.md#external-hook-trigger) 触发。Hook 不进同伴收件箱、无额外待投递状态，直接沿宿主已有的 SDK `followUp` 分派。SDK 可将 custom 消息转成 provider 用户内容；这不赋予系统角色，也不建立恰好一次保证。公开 clearQueue 返回的未消费同伴信封可用于 abort 保留积压，不依据文本相等猜消费状态。
- `Pi SDK 1.0` 中 `steer` 与 `followUp` 返回的 `queued`、`handled` 只是开发套件处置结果，不证明完整回合或模型可见的用户消息；`SessionHost` 等待调用结算与公开的 `waitForIdle`，不重建队列处置状态。
- 旧文第 `682` 行声称编辑、重新生成与分支切换仍被禁用；源码已有原生重跑、树选择与派生分支（`web/workbench/store/native-actions/rerun-message.js`、`web/chat/transcript/messages/MessageActions.jsx`）。该段是旧界面状态，不再作为有效能力说明。草稿、对话记录位置、工具展开状态与输出位置的浏览器会话存储边界保留。

### 同伴消息与取消限制

关联 [模块约定](../wire/sessions.md#约定)、[REQ-1](../contract.md)、[模块约定](../wire/native.md#约定)。原 163、167、169、171、173、175。

- 每个 `SessionHost` 的 `inbox` 是有界进程内传输状态；steer 在等待完成的内联 turn_end 中合并，followUp 交给 SDK 整轮边界，abort 经公开取消完成后重新准入并保留积压与 kernel。接收端 arrival 仅在同一宿主流内排序。
用户的引导与后续消息保持独立。
合并信封的批次 `id` 由消息标识以 `+` 连接，`index` 从零起，单条时省略 `batch`；界面的批次外框与协议数据不是一回事。
- 用户取消区分未投递收件箱/队列残留与已入权威记录但尚未处理的同伴信封；下一次显式运行或恢复记录隐藏丢弃反馈，不重放。session_send abort 改为保留待投递同伴信封，已消费的消息不重放。网页按操作已应用的后缀把累计 returnedMessages 还回原会话草稿；重复文本不去重，已应用数量随原有草稿窗口保存。
- 输入改写扩展可能抹掉同伴信封，未消费的改写后文本会作为用户文本回到输入框；返回 `handled` 的扩展会使整批成为丢弃通知的拒绝记录。原段特别指出，取消 `Python` 后结果可能仍为 `unknown`，因为停止代理不建立目标副作用回滚。
- `no-reply` 与 `already-answered` 记忆都是有界进程内状态，重启清空、淘汰后不再约束；接纳失败会释放临时预留，不消耗成功回复的记忆容量。报错可提示用新的消息补充信息，而非重复 `replyTo`。

## 会话 cwd 资源

项目资源只属于会话的 cwd 及会话所在机器；本机实例保留原 SDK 路径。远程创建／空闲重载时，既有目标通道 `skills.resources` 一次返回整个资源快照，替代原来独立的项目 skill 补扫。全局技能与 prompt 始终来自 Gateway；项目同名覆盖全局，不再有目标 home 来源、实例分组或 home 清单缓存，实例管理页也不扫描目标 home。

### Pi 1.4.0 对照

- `dist/core/resource-loader.js:115-134,145-195`：每目录只选首个普通文件，优先级 `AGENTS.override.md`、`AGENTS.md`、`AGENTS.MD`、`CLAUDE.md`、`CLAUDE.MD`；祖先从 `/` 到 cwd，不在 `.git` 停止；嵌套 linked worktree 有自身上下文时遮蔽主仓库同名上下文。全局 agentDir 上下文在项目前。
- `dist/core/settings-manager.js:120-125,232-271,338-380`：项目设置只在 cwd 的配置目录，不沿祖先合并；`SettingsManager.fromStorage` 保留 `projectTrusted` 的加载、合并和重载语义，嵌入 SDK 默认 trusted。PRK 已批准 rebrand 的 `CONFIG_DIR_NAME` 是 `.prk`（`dist/config.js:473`），没有新增 `.pi` 别名。
- `dist/core/package-manager.js:1972-2067`：Pi 的项目 `.prk/{prompts,skills,extensions}` 只查 cwd；`.agents/skills` 从 cwd 向上至首个 `.git`，home 原本单列。PRK 去掉目标 home 来源，保留公开 `DefaultPackageManager.resolve` 的 ignore、显式路径、包资源与覆盖模式；缺失项目包明确拒绝，不安装、不联网。本机和远程按每类资源各自的 Pi 查找规则执行，项目 prompt 不沿祖先目录查找。
- `dist/core/package-manager.js:309-344,381-458` 与 `prompt-templates.js:86-169`：自动 prompt 只含目录第一层 `.md`；扩展支持目录自身／子目录的 manifest、index.ts、index.js 及直接 `.ts`／`.js`。模板经公开 `parseFrontmatter` 解析，并用 `promptsOverride` 注入。
- `.agents/skills` 内部扫描继续采用已确认的 BFS 深度 ≤6、SKILL.md 停止、仅根层 loose Markdown；这是 PRK 已确认的规则，不改回 Pi 的递归模式。所有项目技能进入同一个 `skillsOverride` 和现有能力选择／读取路由。

### 回传、上限与宿主

上下文正文必须回 Gateway，因为模型请求／系统提示词在那里构造；prompt 正文用于 SDK 的模板展开，settings 正文用于公开 `SettingsManager.fromStorage`，skill 仅回广告所需 frontmatter／路径。插件正文、skill 支持文件及其他项目文件不回传。`agentsFilesOverride` 注入全局上下文加目标上下文；Gateway 侧资源 loader 使用中立 PRK home、关闭项目准入并禁止本机上下文扫描，最终 SDK 会话仍使用真实目标 cwd 和目标设置，避免同名路径污染。

`limits.contextFileBytes` 默认 **64 KiB**，`limits.contextTotalBytes` 默认 **256 KiB**，按文件原始 UTF-8 字节计数，适用于单次快照的上下文、settings、prompt 和必要技能元数据；默认总预算沿用既有目标文件结果 256 KiB 量级，单文件预算为其四分之一，防止单个项目文档挤占整段提示词。目标侧有界读取，任一单文件或总预算超限都拒绝整个发现并报告路径、字段和上限，不截断、不忽略；用户可配置提高。运行时／SDK 首次通过现有制品通道分发，缓存命中只复用锁定制品，不传项目文件；这属于发现前的依赖准备，不是一文件一次请求。

资源请求前的依赖探测只返回 cwd 是否存在及 `.prk` 资源是否需要 Pi 解析，不回传正文。没有 `.prk/settings.json` 或 `.prk/{skills,prompts,extensions}` 时，目标模块直接完成同一批上下文／`.agents` 发现，不部署无用 SDK；需要时先走现有制品准备，再执行一次资源批量请求。探测与读取之间若新增了需要解析的资源而依赖未准备，明确失败，不丢资源或猜测回退。

资源解析器沿用 `remoteHost.runtime`（默认 Bun）；不要求 Node。解析器与会话宿主使用同一目标制品缓存，不因资源解析额外下发 Node。冷目标仍需准备锁定 SDK bundle；包构建会在 Gateway 制品库发布 Node 供显式 Node 模式使用，不等于目标机传输。

目标 Pi 辅助程序只做公开资源解析，不执行扩展；项目扩展路径随后交给现有每会话单一远程宿主，与原生工具和已安装 target 包共享事件总线、scope、代次与释放。`extensions.locations` 继续只决定受管包的位置；项目路径始终是目标路径，不能改放 Gateway，也不加入全局实例包列表。原有 noContextFiles／noPromptTemplates／noSkills／noExtensions 开关保持生效。

真实 SDK session manager 与新建／克隆 JSONL header 使用会话 cwd；中立 cwd 只属于 Gateway 辅助服务。历史启动使用公开 `SessionManager.listAll(historyDir)` 枚举当前 PRK 的多 cwd 文件，不用 `list(cwd, historyDir)` 的单项目过滤；打开已有会话沿用其 header，不新增项目影子状态或迁移旧文件。

Pi `agent-session-runtime.js:311-314` 的便捷工厂通过 `session-cwd.js:2-35` 在当前进程检查 manager cwd，不能用于 Gateway 上不存在的目标路径。远程会话由公开 `createAgentSessionFromServices` 完成创建后，用根导出的公开 `AgentSessionRuntime` 构造器接管原生生命周期（`agent-session-runtime.d.ts:52`）；目录存在性已由目标资源请求的目标 cwd 检查。本机会话仍用原便捷工厂。retarget 通过公开 `SessionManager.open(file, historyDir, nextCwd)` 重新绑定 manager，保留原 SDK 会话身份与历史，不修改上游实例。
