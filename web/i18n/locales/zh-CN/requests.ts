export default {
  error: {
    http: "请求失败（HTTP {{status}}）。",
    parse: "服务响应无法解析。",
    timeout: "请求超时。",
    connection: "无法连接工作台服务。"
  }
} as const;
