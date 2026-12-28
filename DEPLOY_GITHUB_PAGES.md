# GitHub Pages 一键发布指南（准备公开时再执行）

本项目已配置 `vite.config.js` 的 `base: './'`，生成的 `dist/` 目录为纯静态网站，可直接发布到免费稳定的 GitHub Pages（`https://2815005231-code.github.io/`）。

> **安全提醒**：发布前请先检查 `src/config/profile.js` 中的 `emailPlaceholder` 是否需要替换为你的公开求职邮箱（建议不要放私人手机号或微信号）。

## 3 步发布流程

1. **在 GitHub 创建一个公开仓库**：
   - 仓库名填：`2815005231-code.github.io`
   - 勾选 Public（公开），无需初始化 README。
2. **在本地运行测试与打包**：
   ```powershell
   Set-Location D:\ai-prep\yin-ai-portfolio
   npm.cmd test
   npm.cmd run build
   ```
3. **把 `dist/` 产物推送到 GitHub（或配置 GitHub Actions）**：
   - 在 GitHub 仓库 `Settings -> Pages -> Build and deployment` 选择 `GitHub Actions`；
   - 或用 `gh` CLI / git 将 `dist/` 内容推送到 `gh-pages` 或 `main` 分支根目录即可自动生效。
   - 访问 `https://2815005231-code.github.io/` 并用手机隐身窗口验证无需登录即可体验全部功能。
