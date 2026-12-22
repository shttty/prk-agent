# 发版说明与流程

`docs/releases/v<版本>.md` 是该版本 GitHub Release 的正文，英文在前、中文在后，末尾附安装命令和比较链接（格式参照已有文件）。

发版步骤：

1. 在同一个版本提交里修改根 `package.json` 与 `package-lock.json` 的版本号，并新增 `docs/releases/v<版本>.md`，提交信息为 `Release <版本>`。
2. 用 `git push --atomic origin HEAD:main v<版本>` 同时推送主干和 annotated tag。
3. `.github/workflows/release.yml` 依次执行：构建（缺少本版说明文件时在发布前失败）→ 双 Node 离线安装验收 → npm OIDC + provenance 发布 → 用本版说明文件创建 GitHub Release。同名 Release 已存在时跳过创建。

不要在本机执行 `npm publish`，也不要为重发而移动已有 tag。
