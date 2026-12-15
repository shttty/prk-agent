export default {
  page: { title: "PRK · 登录", heading: "访问验证", hint: "输入访问令牌以进入工作台。" },
  form: { token: "访问令牌", submit: "登录" },
  toggle: { show: "显示", hide: "隐藏", showLabel: "显示令牌", hideLabel: "隐藏令牌" },
  error: {
    missing: "请输入访问令牌。",
    invalid: "令牌无效，请检查后重试。",
    failed: "登录失败（{{status}}）。",
    network: "无法连接服务，请稍后重试。",
  },
} as const;
