# Gateway 文件记忆

规则：[KER-24](../contract.md)、[GEN-2](../contract.md)、[WEB-68](../contract.md)、[TGT-8](../contract.md)、[模块约定](memory.md#约定)。
## Model API

Direct tool：`memory`；code mode：`gateway.memory(...)`。
模型写入：`{operations:[{target,action,content?,old_text?,scope,existing,value,home}, ...]}`，非空批次。
`target` 是 `localmemory.toml` 中的层名。`add` 仅带 `content`，`replace` 带 `content` 和 `old_text`，`remove` 仅带 `old_text`（均指正文相关字段）。`content` 为整条新内容，`old_text` 为唯一命中旧条的非空子串。

每项由模型给出四个简短结论，不传推理过程：

- `scope`：`global`、`instance`、`project`、`unresolved`。配置路径的占位符与会话绑定或 Main 明确选择的 ID 决定实际范围，缺绑定不回退全局。
- `existing`：`none`、`same_fact_update`、`obsolete`、`duplicate`、`explicit_forget`、`keep`、`space_only`、`unresolved`。
- `value`：`durable`、`current_turn`、`discardable`、`unresolved`。
- `home`：建议层名、具体替代去向、`:discard`（淘汰）或 `:unresolved`。

增改要求归处与目标一致且有长期价值。新增用 `none`，同一事实更新用 `same_fact_update`。常规删除只接受 `discardable` + `:discard`，旧条须为过时、重复或用户明确要求遗忘。任一项不全、未决或冲突则整批不写。网关验证结论之间及其与实际范围、操作、条目的结构一致性；事实语义和用户意图由模型判断。拒绝向模型报错并发 `extensionUi` 轻通知 `memories-rejected`（`count`、`proposals`，仅操作、目标、范围和建议去向，缺项为 `?`），处理后再提交。真人仍使用不带四项结论的原请求。

腾容量由模型自行处理：保留事实原地压缩，或下沉到可用的记忆库。下沉时模型收到入队成功或写入成功回执后再删改原条；无可用库或未成功时原地压缩。`memory` 不代调或验证外库回执。

腾容量用 `existing=space_only`、`value=durable`；`replace` 的 `home` 为本层，`remove` 的 `home` 为本层或具体外库去向（存储层排除空白、冒号保留值和其他已配置层）。可单独操作或与正常写入同批。仅最终硬超限时整批不写，工具向模型返回用量、当前条目和容量指引，不发 `memories-rejected`。

仅 Gateway 认定的 Main 另有以下入口；普通及派生会话均不能指定作用域。无选择器的模型写入仍绑定本会话。

- `{query:"directory"}` → `{projects:[{id,name}],instances:[{id,name}],layers:[{name,scope}]}`。只列有注册记录的项目、已配置和有留存文件的实例及有作用域的层，离线实例名称用 ID。目录不读取记忆正文。
- `{query:"read",layer,project}` 或 `{query:"read",layer,instance}` → 单层 `MemoryDocument`；只读 Gateway 文件，不唤醒会话或连接目标机。查询不算保存。
- `{operations,project}` 或 `{operations,instance}`：整个批次仅限所选范围的层。项目、实例须使用目录 ID，混选、未知 ID、读写混用、作用域不符均拒绝。

## 会话只读

空闲时用 auto send 发送 `/memories readonly`，重复执行恢复读写。内置 memory 组禁用时沿用扩展命令禁用规则。
通知 `details.reason` 为 `memories-readonly` / `memories-writable`；参数、忙碌或禁用错误分别为 `memories-usage`、`memories-busy`、`memories-disabled`。
只读保留启动时注入的记忆，屏蔽模型的 `memory` 声明与调用（含 `gateway.memory`），不改变能力配置、操作者接口或学习复盘。

## Operator routes

| Wire method | HTTP POST route | Parameters | Result |
| --- | --- | --- | --- |
| `memoryList` | `/api/memory/list` | `{}` | `MemoryListing` |
| `memoryChange` | `/api/memory/change` | `{operations,instance?,project?}`; `instance` / `project` select the scoped file | Same listing after direct operator mutation, including explicit-only layers |
| `memoryDeleteInstance` | `/api/memory/delete-instance` | `{instance:string,confirm:true}` | Same listing after deleting that instance's file in every instance-scoped layer |
| `memoryConfigGet` | `/api/memory/config/get` | `{file:"shared"\|"override"}` | `LayerConfigView` of `localmemory.toml` or `prk-localmemory-override.toml` |
| `memoryConfigSave` | `/api/memory/config/save` | `{file, document:object, hash:string}` | Saved `LayerConfigView`; `CONFLICT` when the file's hash no longer matches, `INVALID_REQUEST` when the document would not parse (shared: alone and merged with PRK's override; override: merged) |

```ts
type MemoryListing = {
  enabled:boolean; error?:string;  // error: the TOML configuration is invalid; memory is off until fixed
  layers:{name:string;description:string;capacityCharacters:number;soft:boolean;explicitOnly:boolean;review:boolean;scope:"none"|"instance"|"project"}[];
  memories:MemoryDocument[];
};
type MemoryDocument = {
  target:string;instance?:string;project?:string;projectName?:string;
  entries:string[];chars:number;limit:number;soft:boolean;overLimit:boolean;deleted?:boolean;
};
type MemoryChange = {target:string;instance?:string;project?:string;action:string;before?:string;after?:string};
type LayerConfigView = {
  file:"shared"|"override"; path:string; exists:boolean;
  raw:string; hash:string;                   // hash: sha256 hex of raw, "" when the file does not exist
  document:object|null; error?:string;       // parsed TOML; null when absent or unparseable (error says why)
};
```

Separator 为 `\n§\n`；chars 计 Unicode characters（包括 separators），不是 UTF-8 bytes。
`soft:true` 的层超限只提醒；disk-only instance group 的 `deleted:true`。
List 按配置顺序含每个层：无作用域层一份；instance 层含 configured instance groups（可为空）与 retained disk-only groups；project 层含项目注册表（`<projectsDirectory>/<id>/project.json`）里的每个项目。

## Direct explicit-only writes

`explicitOnly` 层（默认 control）与其他层共用 batch store；容量由各层 `capacityCharacters` 与 `soft` 决定。
新增 entry 的 change 含 `after`；删除含 `before`；替换含二者。

## Reminders and lightweight notices

`[review].enabled` 打开时，非 `extension` 的输入达到 `userTurns` 或外层非记忆工具调用达到 `toolCalls`，只在本会话下一次正常请求的 `context_with_system` 末尾附一次 `system.sections.memory_reminder`。不另发请求，不造用户消息，不转交原文，不改历史或固定前缀。实际 provider 按自身协议处理后续 system 消息。提醒和成功写入重置计数；禁用或只读时不提醒。仅列 `review=true` 且本会话可用的层；Main 包括可按 ID 选取的作用域层，目录和内容只按需查询，`explicitOnly` 仍需用户明确指令。提醒不授予新权限，也不限制正常主动写入；当前模型可选择不写。见[消息来源](../design-notes.md#记忆提醒的消息来源边界)。

模型成功写显式层才发 SDK custom message：`{customType:"memory-notice",display:true,content:string,details:{source:"control",changes:MemoryChange[]}}`。Web hook：`data-memory-notice`、`data-count`、`data-memory-change` / `data-target` 与前后条目。

## 约定

- `gateway-native-session-state` 的 `memoryReadOnly` 布尔值按原生设置存储顺序生效。切入只读清零提醒计数。

- 记忆请求必须在存储边界校验。
- 记忆批次必须先规划完整批次。
- 记忆容量必须只校验最终硬容量，不得以 `soft` 层的推荐上限拒绝或截断。
- 记忆 `replace`、`remove` 的 `old_text` 必须唯一匹配一个条目。
- 模型实例层与项目层的写入默认绑定当前会话的实例与项目；只有 Gateway 授权的 Main 可为整批显式选择一个有效范围。
- 各层记忆文件必须保存在网关这一侧的记忆目录（`memory.directory`，默认本项目主目录的 `memories`）里由层配置决定的路径，远程实例记忆也不得写到目标机。
- 层配置每次存取都重读；配置无效时记忆停用并给出原因，不得退回旧布局或默认层继续写。
- 项目注册记录只在缺失时创建，不得覆盖已有记录。
- 灵魂文件必须仅由操作者维护。
- 每次记忆变更必须重读受影响文件并完成整批校验，再暂存全部文件并逐个重命名发布。
- 记忆写入失败必须尝试回滚已发布文件。
- 会话启动、重建、唤醒或原生资源重载必须读取灵魂及记忆文件并冻结提示前缀，运行中记忆写入不得改写该前缀。
- 更换实例后必须在新运行时启动时选取新实例记忆。
- 删除实例配置必须保留记忆文件，实例记忆文件只能由显式记忆删除操作移除。
- 记忆写入通知必须使用不触发模型回合的原生消息。
- 层配置保存必须比对打开时的文件哈希，不一致即拒绝，不得覆盖别处的改动。
- 层配置保存必须先用与读取相同的解析器校验，未通过不得写入；表单整份重写文件，不保留手写注释。
