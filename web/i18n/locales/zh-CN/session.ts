export default {
  create: {
    forkLabel: "{{label}} · 分支",
    newSession: "新会话",
    unconfirmed: "新会话未确认，请刷新列表。",
    created: "已创建{{label}}。",
    failed: "创建会话失败。",
    banner: "新会话未确认，请刷新列表。"
  },
  recover: {
    start: "无法在新的执行环境中启动。",
    startDetail: "无法在新的执行环境中启动。 {{detail}}",
    failedDetail: "无法恢复执行环境。 {{detail}}",
    refresh: "恢复结果未确认，请刷新。",
    switched: "已换到新的执行环境；{{issue}}，补全实例设置后才能执行。",
    setup: "{{issue}}，补全实例设置后才能执行。",
    failed: "无法恢复执行环境。",
    error: "会话恢复结果未确认。",
    banner: "恢复结果未确认，请刷新。"
  },
  storage: {
    cleanup: "历史已删除，但浏览器存储清理失败。",
    read: "浏览器存储不可用，刷新后草稿不会保留。",
    write: "浏览器存储不可用，刷新后草稿不会保留。"
  },
  open: {
    invalidHistory: "服务未返回匹配的只读历史。",
    invalidSnapshot: "服务未返回匹配的只读历史。",
    failed: "无法打开执行会话。",
    banner: "读取会话失败，请重试。"
  },
  archive: {
    invalidPreview: "服务未返回有效的归档预览。",
    invalidProjectPreview: "服务未返回有效的项目归档预览。",
    projectUnconfirmed: "项目归档结果未确认。",
    moveUnconfirmed: "移入归档未确认。",
    failed: "归档结果未确认。",
    purgeUnconfirmed: "永久删除结果未确认。",
    restoreUnconfirmed: "取消归档结果未确认。"
  },
  project: {
    assignFailed: "项目归属保存失败。",
    assignUnconfirmed: "项目归属保存失败。",
    createUnconfirmed: "新建项目结果未确认。",
    defaultsUnconfirmed: "项目默认目录保存结果未确认。"
  },
  manage: {
    unconfirmed: "派生会话管理操作未确认。",
    confirmed: "派生会话管理操作已确认。",
    failed: "派生会话管理操作未确认。 ",
    refresh: "操作结果未确认，请刷新。"
  },
  rename: {
    unconfirmed: "重命名结果未确认。",
    saved: "会话名称已保存。",
    failed: "会话名称保存失败。",
    banner: "重命名结果未确认。"
  },
  wake: {
    unconfirmed: "服务未确认唤醒结果。",
    deployment: "环境准备失败，会话未唤醒。",
    failed: "无法唤醒会话：{{reason}}"
  }
} as const;
