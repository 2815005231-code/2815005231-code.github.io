# Clark Yin · 个人求职作品集官网 × 企业级财务对账 AI 工作台

**在线访问**：[https://clark.prism-english-yin.site/](https://clark.prism-english-yin.site/)

面向深圳 AI 产品经理（AI PM）/ FDE / 企业 AI 自动化岗位的编辑工程风静态作品集网站。核心亮点是在浏览器内完整运行与本地 Python V1 **1:1 对齐**的财务对账 AI 工作台，并集中展示 4 个真实已交付项目与 10 组可现场复验的边界压力评测。

## 本地常用命令（Windows PowerShell）

```powershell
Set-Location D:\ai-prep\yin-ai-portfolio

# 1. 启动本地开发预览
npm.cmd run dev

# 2. 运行自动化一致性验收（对齐 Python V1 + 10 组评测 + Excel 回读 + 故障降级）
npm.cmd test

# 3. 构建可部署的纯静态产物（输出到 dist/）
npm.cmd run build

# 4. 本地预览生产构建
npm.cmd run preview
```

## 给编程新手的白盒代码阅读路线

1. `src/config/profile.js` — 改姓名、城市、目标岗位与公开求职邮箱（改一次全站同步）
2. `src/core/money.js` — 学“用整数分和 `BigInt` 彻底消灭 JS `0.1 + 0.2` 浮点误差”
3. `src/core/dateUtil.js` — 学“用 UTC 整数天避免时区偏移 1 天”
4. `src/core/loader.js` — 学“浏览器端自动识别 `UTF-8` / `GB18030` 与 RFC 4180 CSV 清洗”
5. `src/core/reconciler.js` — 学“6 级确定性核销 + 已锁定集合 + 试算平衡恒等式”
6. `src/core/aiExplainer.js` — 学“默认离线规则 + 可选在线大模型 API + 故障自动回退”
7. `src/core/exporter.js` — 学“按需懒加载 `exceljs` 生成美观 3-Sheet `.xlsx` 审计报告”
8. `src/core/evalSuite.js` — 学“用 10 组自动化断言证明系统稳定可靠”

## 磁盘与隐私说明

- `.npmrc` 已将缓存定向至 `D:\Antigravity\.npm-cache`，全部文件留在 D 盘；
- `public/sample-data/` 中的 CSV 为脱敏副本，绝不修改 `D:\ai-prep\finance-reconcile-tool` 原文件；
- 网页端上传的数据 100% 在本地浏览器处理，不上传服务器；可选填写的 API Key 仅存内存，刷新即清空。
