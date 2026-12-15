export default {
  error: {
    invalid: "服务未返回有效的引用候选。",
    failed: "目标文件引用查找失败。",
    missingTarget: "会话没有可用的实例。",
    invalidPath: "路径无效：不能包含反斜杠或控制字符。",
    notDirectory: "不是目录。",
    notFound: "目录不存在或不可读。",
    forbidden: "目标机拒绝访问该目录。",
    unreachable: "无法连接目标机。"
  }
} as const;
