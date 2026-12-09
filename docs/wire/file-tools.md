# Target 文件与目录工具

这些 helper 是原生工具关闭时 `kernel_code` 中的常驻 `prk_tools.files`；PRK read/edit/write 出口共用 Pi 事件链。原生工具打开时在IO前拒绝files调用，但不卸载模块、重启kernel或丢弃hashline展示表。
Standalone `prk_tools.hashline` 使用 caller-owned `Session(execute=...)`；写入由注入的原生工具执行者负责。

## Salted hashlines

规则：[模块约定](file-tools.md#约定)。
```python
read('example.txt', limit=20)
```

复制展示出来的引用，在下一个 cell 里替换该行（下面的 hash 只是示例）：

```python
edit('example.txt', '1#a7f', 'updated')
```

Reference rendering：`N#hhh│content`。
`N` 是 positive 1-based line number；`hhh` 是小写 12-bit hex display suffix。
Hash input 是 UTF-8 `realpath + "\0" + logical_line`，default BLAKE2b 的前 8 digest bytes 为 64-bit table hash，显示其前 12 bits。
LF separator / CRLF 中的 CR 不属于 logical line；bare CR 属于内容。

| Helper | Parameters | Result |
| --- | --- | --- |
| `read` | `(path,offset=None,limit=None)` | 文本返回 `{path,text,lines,total_lines,truncated,next_offset,tool_content}`；图片不返回 `text` 或 `lines` |
| `edit` | `(path, target, text)`、`(path, [(target, text), ...])` 或 `({path: [(target, text), ...]})` | `{path,diff,truncated,omitted_diff_rows,tool_content,formatted}`；多文件返回 `{files,omitted_diff_rows}` |
| `sub` | `(old, new, path=".", *, pattern=None, glob=None, ignore_case=False, gitignore=True, dry_run=False)` | `{files,omitted_diff_rows,dry_run,skipped_lines}`；每个文件带 `replacements` 和 `diff` |
| `write` | `(path,content)` 或 `({path: content, ...})` | `{path,written:len(content),tool_content,formatted?}`；远程格式化后可带实际 `lines`；批量按输入顺序返回结果列表 |

`read.offset` 是 positive integer line number，负数 `-N` 从 EOF 往前数 N 行起读（不足则从第 1 行），返回的仍是真实行号与 ref；`limit` 默认/最高 2000，bool 不在 integer 参数域内。
`read` 的 `text` 保留本页原文及 LF/CRLF，不含 UTF-8 BOM；`total_lines` 在 scan 到 EOF 前是 `None`。`tool_content` 另带原生工具与插件追加文本，裸 `read(...)` 的格式化输出首行是 `[path]`，`tool_content` 文本会一并显示。
正文和展示分别按 50 KiB 分页，不拆行。超过正文预算的单行单独成页，`text` 原样保留，`next_offset` 指向下一行。`lines` 对应裸执行显示的行，每行含 `number`、`ref`、`text`、`omitted`；省略长行时 `text=None` 并附 `bytes`，仍可用 `ref` 编辑整行。`truncated` 表示还有下一页或展示有省略。diff 展示仍受 50 KiB cap。
Empty file 是一条 empty row；BOM 不显示。
UTF-16/32 BOM、scanned NUL/binary、invalid UTF-8 是错误；未扫描 tail 不在 streaming-read 检测范围。

`target` 有四种写法：

| 锚点 | 操作 |
| --- | --- |
| `N#hhh` | 替换单行 |
| `N#hhh..M#hhh` | 替换闭区间，含首尾行 |
| `before:N#hhh` | 在该行前插入 |
| `after:N#hhh` | 在该行后插入 |

替换时 `text=""` 删除，插入时表示插空行。多处编辑传非空 `(target, text)` 元组列表；跨文件传路径到该列表的非空字典，归一化后路径不得重复。锚点不含空格，区间不得颠倒或重叠。
Display table：`{realpath:{displayed_number:64_bit_hash}}`。
Alignment search window 为 submitted coordinates ±K，middle 使用 `difflib.SequenceMatcher(...,autojunk=False)`。
`HashlineError` 兼容 `ValueError`，`.context` 为 nearby current read rows。
Diff 的 `kind` 为 `-` / `+` / space；minus 是 old coordinates，plus/context refs 是 current coordinates。
Diff 带两行 context 与同一 output cap。

远程写入统一采用第一处 LF/CRLF 风格并保留既有 BOM；kernel edit 保留 EOF-newline state。
结果 ending empty row 可使无 newline 原文件获得 EOF newline；一个 terminal payload newline 终止末行。
Whole write 的 payload 决定 EOF newline，新文件保留 payload bytes。常规覆盖必须在同一个 kernel `read()` 当前文件的全部文本页；可乱序读取，但 `1` 到 EOF 之间不能缺行。按 `next_offset` 读完后拼接各页 `text`，不要把第一页当全文。`grep()` 只提供编辑引用。

确实要整份替换而不读全时，传非空 `reason`（批写使用同一个理由）。它明确跳过读取覆盖和版本检查，随现有写入操作 trace 留痕，不传给原生写入钩子。新建不需要这些步骤；局部修改用 `edit()`。

`write({path: content, ...})` 接收非空字典。它先校验全部路径、正文和覆盖授权，再按输入顺序逐个调用原生 `write`；目标路径不得重复，也不能同时是另一个目标的父路径。预检失败不会写入任何文件。开始写入后，后续钩子或 I/O 失败不会回滚已完成的写入。

Defaults：`kernelTools.files:{align_window:2000,max_edit_bytes:209715200}`；旧 lock_timeout 和协作 flock 已删除。
远程 edit 在目标机单次请求中按顺序执行唯一精确 oldText 替换，匹配时去 BOM、CRLF→LF；空 oldText 只接受空文件，无模糊匹配。kernel 按从后往前的定位生成 edits；重复文本需要时只扩大有界不变上下文以保持唯一，不降级成 whole write。
请求 JSON cap 1 MiB、结果（含 diff/patch）cap 256 KiB；直接 read cap 2000 行／50 KiB，目标 edit/write cap 200 MiB。原生工具在写入前拒绝超限结果；kernel 回调不对钩子后的回执重复限额，不重放失败写入。
目标模块检查相邻 Vim `.swp` 至 `.saa` 与 Emacs `.#name` 的本机活 PID；不检查权限／属主，不加锁、队列或外部写入协调。路径相对 session cwd；write 创建缺失父目录。上述只约束 PRK 文件模式；Pi 原生模式不加编辑器检测。

## 原生出口与插件

工具输入：`read {path,offset?,limit?}`、`edit {path,edits:[{oldText,newText}]}`、`write {path,content}`。远程 edit details 为 `{diff:string,patch:string,firstChangedLine?,hash,path}`；hash 是原始写后 bytes 的 SHA-256。
远程模型直接 read 返回页内容；公开嵌套 id `<parent>/<n>` 的 read 不取目标通道租约、不读文件，只产生一行说明。kernel 页内容仍经 kernel_code 给模型；read 钩子看到精确实际页范围。追加结果并入 helper，整体替换 content 也只作为追加，Gateway 记日志。
文件回调使用typed `gateway` channel，专用`result:"file"`返回钩子后的content/details/isError与实际path，仅接受read/edit/write。生产者以所属kernel的`isFileCallback(name)`瞬态上下文进入现有SDK executeTool；消费者仍用同一目标files出口，不新增file协议。回调请求 1 MiB；原生结果 256 KiB 在目标写入前校验，不在回执阶段再次拒绝。
批量预检在目标 kernel 完成，沿用原请求信封与原生 diff/result 构造校验 1 MiB 请求、256 KiB 结果，不为整批新增回调或协议。写阶段仅逐文件调用原生 `edit`；出错时停止，报告已确认写入的路径、当前失败或未确认路径，以及未尝试的路径，不回滚。预览不调用原生 `edit`。
写后 hash 在 kernel 本地比对；插件改参或格式化后重读实际文件、刷新实际 diff 和新引用，未变展示行平移保留。插件错误和拦截不自动重试。
`localTools` 沿用一个开关和现有持久化。文件模块始终加载、引用状态保留；关闭原生时可调用 PRK files 与其专用出口，单工具 capability 禁用仍会拒绝。打开原生后立即拒绝 files 调用，下一请求只声明七个 Pi 原生工具；不重载 SDK、不重启 kernel。本机原生在 Gateway、远程原生在目标宿主执行；远程从不执行 Gateway 命令工具。专用文件回调以所属 kernel 的瞬态上下文关联，普通 gateway／元工具／插件不得借该通道绕过原生开关。跨边界规则见 [通信契约](../contract.md)。

## Hashline grep

规则：[模块约定](file-tools.md#约定)。
`grep(pattern,path=".",glob=None,ignore_case=False,literal=False,context=0,limit=100,*,mode="lines",gitignore=True)`。

```python
hits = grep('needle', 'src', glob='*.py', context=2)
print(hits)
if hits['matches']:
    file = hits['files'][0]
    a = next(row['ref'] for row in file['lines'] if row['match'])
    edit(file['path'], a, 'updated')
```

- `mode="lines"`（默认）返回 `files:[{path,lines:[{number,ref,text,omitted,match,truncated,omitted_chars}]}]` 及总 `matches`。`context` 最多 10 行，重叠区合并，文件内按行号排序。裸执行显示 `>N#hhh│match` 与可编辑的上下文行，长行预览截到 2000 字符。
- `mode="files"` 如 `rg -l`：`files` 是命中文件绝对路径列表。
- `mode="count"` 如 `rg -c`：`files` 是 `[{path,count}]`，`count` 统计匹配行，不统计同一行内的匹配次数。

所有模式返回 `truncated`、`limit_reached` 和 `output_limited`。`limit` 默认 100、封顶 1000，按模式限制命中行数或文件数；命中内容展示上限 50 KiB。遇不可读路径，有命中仍返回结果并附 `warning`，裸执行显示一行诊断；无命中则抛错。没有搜索错误时，无命中返回 `files=[]`。`literal=True` 为固定字符串。默认遵守 rg 忽略、隐藏和二进制规则；要搜忽略的依赖目录，直接将 `path` 指进去或设置 `gitignore=False`。

## 按内容替换

手里有引用就用 `edit()`；知道要改的文字就用 `sub()`：

```python
sub("old_name", "new_name", "src", glob="*.py", dry_run=True)
sub("old_name", "new_name", "src", glob="*.py")
```

`pattern` 只负责按 rg 正则选行；省略时按字面量 `old` 选行。`glob`、`ignore_case` 和 `gitignore` 沿用 `grep()` 的选行规则。行内始终区分大小写，替换该行内所有字面量 `old`。选中但不含 `old` 的行计入 `skipped_lines`，不修改；零替换返回 `files=[]`。替换后为空的行保留为空行。

搜索在目标机读取完整命中，不受 `grep()` 的显示行数和字节预算影响。`replacements` 统计每个写入计划的字面量处数；截断 diff 不影响替换或计数。`dry_run` 返回预测 diff，不写入、不登记预览引用。

## Find

列出 `src` 的直接子项，包括隐藏、忽略项和目录：

```python
find("*", path="src", hidden=True, gitignore=False, include_dirs=True, max_depth=1)
```

默认递归找文件和符号链接，跳过隐藏项、忽略项和 `.git`；模式以点开头（如 `.ignore`）时等同 `hidden=True`，忽略规则不变。符号链接不跟随。`include_dirs=True` 加入目录，`max_depth=1` 只看直接子项。`modified_after` 接收 UTC Unix 秒，仅保留严格晚于该时间的条目。

通配区分大小写：`*.py` 匹配任意深度的文件名；含 `/` 的模式从 `path` 起匹配，`src/*.py` 只匹配直接子项，`src/**/*.py` 也匹配后代。使用 `fd` 的 glob 语义（`!` 不表示排除），遵守 `.fdignore` 等忽略规则。

`sort="name"` 按路径分段排序；`sort="mtime"` 最新在前，`sort="size"` 最大在前，同值按路径排列。`reverse=True` 倒转整个顺序。`entries` 每项包含相对根的 `path`、`kind`（file/dir/symlink）、字节 `size` 与 Unix 秒 `mtime`。裸执行按列显示，mtime 显示为目标机本地 ISO 时间（到秒）。

`limit` 默认 100、封顶 1000；输出最多 50 KiB。返回 `truncated`、`limit_reached` 和 `output_limited` 区分截断原因。缺 `fd` 或路径无效时抛错，不回退到其他实现。

维护边界与验证入口见 [design notes](../design-notes.md#目标文件工具的取舍与限制)。

## 约定

- PRK 文件出口预算只定义在 `target-channel/target-files/file-limits.json`；Gateway schema／结果边界直接读取，部署时由同一数据生成 Python 常量前缀后与源码拼接，不在目标机读取或写入该 JSON。
- 显式锚点必须来自当前 `Session` 展示表，并核对完整 64 位加盐哈希，不得仅凭 12 位后缀或重启前引用写入。搜索替换使用完整命中行的临时哈希，逐行核对实际坐标，不写进展示表。
- 逐行编辑必须验证替换区间每一行。
- kernel whole write 默认只接受同版本从第一行到 EOF 的完整 `read()` 覆盖，写前流式核对已读页原字节摘要（含 BOM、行尾）。这不是与原生写入合并的原子比较交换。非空 `reason` 显式放行整份替换；新建不需要引用。
- 必须先完整校验整批路径、引用、替换内容和原生请求、结果预算，再按文件各执行一次原生 edit；目标机仍检查存活编辑器锁和精确匹配后原子替换单文件。
- 重定位歧义、区间冲突或校验失败时不得部分写入。
- `grep` 必须由目标 `tool_bin` 的真实 `rg` 执行。
- `grep` 只授权实际返回的完整 `UTF-8` 命中和上下文行；搜索替换消费同一搜索管道的全部 `UTF-8` 命中，不受 `grep` 展示限额限制。
- 搜索、编码或工具缺失错误不得伪装成无匹配成功。
- `find` 必须用目标 `tool_bin` 的 `fd` 处理通配和忽略规则，`hidden` 与 `gitignore` 独立。
- 目标文件列表必须稳定并报告数量或字节截断，不得静默裁剪路径。
- 文件匹配不得跟随目录符号链接。
- 工具和路径错误不得当作空结果。
- 文件工具的已展示行状态必须保留在所属内核模块内，同进程清理或前导库重装不得丢失该状态。
- 内核重启或休眠后必须重新读取文件行。
- 辅助模块导入时必须一次合并并校验 `kernelTools` 配置，新值必须经内核重启加载。
- 文件工具配置不得逐次调用热加载或另建校验状态。
