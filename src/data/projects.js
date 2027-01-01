/**
 * 五大真实已验证项目档案与 3 个真实 Bad Case 复盘库。
 * 全部信息均核对自本地源码、plan.md、lessons.md 与 GitHub 仓库 README，零虚构数据。
 */

export const CORE_PROJECTS = [
  {
    id: 'finance',
    group: 'enterprise',
    codeTag: '01 · ENTERPRISE AI',
    badge: '主线项目 01 · 企业级 AI 自动化',
    title: '财务 / Excel 对账自动化 AI 工具',
    shortSummary: '整数分确定性规则算账 + 双模式 AI 异常归因 + 3-Sheet 审计报告',
    subtitle: '确定性规则算账 + 双模式 AI 异常归因 + 3-Sheet 审计报告',
    problem:
      '中小企业财务月底对账长期依赖手工 VLOOKUP 与肉眼核查，极易因中文 CSV 编码乱码、千分位/括号脏数据、跨月到账、合并付款与重复入账导致漏账或错核。',
    architectureNote:
      '刻意采用“三层解耦”架构：金额计算与匹配 100% 交给确定性代码（Python Decimal / 浏览器整数分），大模型只接收规则筛出的少数异常做自然语言归因，从根源消灭 AI 算错账。',
    highlights: [
      '自动兼容 UTF-8 与中文 Excel 常见 GB18030 编码，清洗千分位与【】括号脏数据并保留原始行号溯源；',
      '按 (日期, 编号) 确定性排序 + 6 级分级匹配与已锁定集合，第 0 步前置拦截“已取消订单仍收款”；',
      '默认零成本离线规则归因，支持可选 API Key 调 Gemini / OpenAI 兼容接口，故障 0 崩溃自动回退。'
    ],
    metrics: [
      { label: '自动核销率', value: '95.0%' },
      { label: '异常风险拦截', value: '¥39,793' },
      { label: '试算平衡误差', value: '0.00' },
      { label: 'Token 节省估算', value: '91.7%' }
    ],
    links: [
      { label: '在本页直接体验', href: '#workbench', primary: true }
    ]
  },
  {
    id: 'prism',
    group: 'enterprise',
    codeTag: '02 · AI PRODUCT · PWA',
    badge: '主线项目 02 · 端到端 AI 产品',
    title: 'PRISM 棱镜英语（Prism 3.0 PWA）',
    shortSummary: '零框架 PWA 双语精读、边缘代理轻量模型与离线词典兜底',
    subtitle: '极简无干扰 AI 双语精读、语境词典与睡前听书应用',
    problem:
      '英文原著与外刊学习常卡在“查词频繁打断阅读心流”“长难句拆不开主干”“生词缺乏复习节奏”三个断点，且持续调用大模型存在成本失控风险。',
    architectureNote:
      '采用零框架单页 Web + PWA 架构，通过 Cloudflare Workers 边缘代理安全注入模型 Key，优先路由轻量高性价比国产模型（默认 glm-4-flash），并内置本地 ECDICT 字母分片词典做离线兜底。',
    highlights: [
      '内置 9 大主题 49 篇双语内容（外刊精选 + 公有领域英文名著章节）与 99 段 edge-tts 双语伴读音频；',
      '阅读中即点即查 AI 语境词典与长难句剖析，结合艾宾浩斯生词本与 BYOC 私人文章导入形成闭环；',
      'API Key 与用户环境隔离不入仓库，弱网/接口异常时无缝降级至本地分片词典保证主阅读流不断档。'
    ],
    metrics: [
      { label: '精选双语内容', value: '49 篇' },
      { label: '伴读音频段落', value: '99 段' },
      { label: '默认边缘模型', value: 'glm-4-flash' },
      { label: '离线查词兜底', value: 'ECDICT' }
    ],
    links: [
      { label: '在线体验', href: 'https://read.prism-english-yin.site', external: true, primary: true },
      { label: 'GitHub 仓库', href: 'https://github.com/2815005231-code/prism-read', external: true }
    ]
  },
  {
    id: 'video',
    group: 'enterprise',
    codeTag: '03 · WORKFLOW ENGINE',
    badge: '主线项目 03 · Workflow 编排',
    title: 'Auto Video Editor — AI 自动剪辑视频工作流',
    shortSummary: 'Gemini 大脑派单 + 本地 Agent 脚本执行与 4 道成片安检门',
    subtitle: '大脑策划派单（Gemini Skill）+ 本地 Agent 脚本执行双边协作',
    problem:
      '个人创作者用 AI 剪片常陷入“素材顺序乱掉、中文字幕缺字方块、音画不同步、本地电脑渲染卡死”等不可复现的翻车问题。',
    architectureNote:
      '坚持“能用确定性 Workflow 绝不硬上无约束 Agent”原则：策划侧锁死文案分镜后分步派单，执行侧通过 Python + Remotion / FFmpeg 固定流水线节点与 4 道本地安检门稳态出片。',
    highlights: [
      '方式 B 素材入库：自动按修改时间生成编号缩略图拼图，花 10 秒核对即可杜绝素材乱序；',
      '内置 4 道本地安检门：思源黑体有效性、SRT 单行字数红线（16:9≤14 / 9:16≤11）、安全区红框与 -14.0 LUFS 响度；',
      'hybrid_colab_first 轻重分离策略：本地轻检预览，重渲染一键打包 colab_bundle.zip 拖入云端跑完。'
    ],
    metrics: [
      { label: '本地安检门', value: '4 道' },
      { label: '目标响度标准', value: '-14 LUFS' },
      { label: '默认配音语速', value: '1.2x' },
      { label: '开源协议', value: 'PolyForm' }
    ],
    links: [
      { label: 'GitHub 仓库', href: 'https://github.com/2815005231-code/auto-video-editor', external: true, primary: true }
    ]
  },
  {
    id: 'distiller',
    group: 'enterprise',
    codeTag: '04 · Python · Streamlit · 双模式 LLM · Obsidian',
    badge: '主线项目 04 · 知识库蒸馏与安全工作流',
    title: 'Knowledge Distiller',
    shortSummary: '本地资料蒸馏与安全知识库助手',
    subtitle: '本地资料蒸馏与安全知识库助手',
    problem:
      '本地散乱资料（Markdown / Word / PDF / HTML / 表格 / 字幕）直接全丢给大模型不仅烧 Token、易因损坏文件卡死，还存在密钥隐私泄密和覆盖污染现有知识库的风险；无 API Key 时也无法零成本试用。',
    architectureNote:
      '采用「只读体检脱敏 → 双模式蒸馏 → 隔离预览 → 零覆写并入」4 层白盒流水线：源目录全程零写入，默认离线规则引擎零成本兜底，可选接入在线大模型并自动校验降级，兼顾隐私安全与端到端可复验性。',
    highlights: [
      '只读扫描与两级脱敏：源目录全程零写入，os.walk 原地剪枝防卡死；文件名黑名单拦截 + 正文 5 类正则内存打码。',
      '离线 / 在线双模式引擎：默认零成本离线规则引擎兜底，可选接入 Gemini / OpenAI 兼容接口；内置 12,000 字符压缩、JSON 围栏清理、字段校验与重试降级。',
      '零覆写并入与评测闭环：先落隔离预览区，二次确认后再增量并入 Obsidian；内置真实双链白名单、新旧观点冲突检测，配合 9 份全场景样本与端到端断言测试。'
    ],
    metrics: [
      { label: '隐私正则打码', value: '5 类' },
      { label: '长文压缩上限', value: '12,000 字' },
      { label: '全场景演示样本', value: '9 份' },
      { label: '开源协议', value: 'MIT' }
    ],
    links: [
      { label: 'GitHub 仓库', href: 'https://github.com/2815005231-code/knowledge-distiller', external: true, primary: true }
    ]
  },
  {
    id: 'claudeWinGuard',
    group: 'enterprise',
    codeTag: '05 · AI SECURITY · POWERSHELL',
    badge: '主线项目 05 · 本地 AI 环境安全治理',
    title: 'claude-win-guard',
    shortSummary: 'Windows 本地 AI 开发环境网络边界防护、防火墙 Kill Switch 与安全加固工具',
    subtitle: 'Windows 本地 AI 开发环境网络边界防护与非破坏式安全加固工具',
    problem:
      '在 Windows 本地使用海外 AI 编程工具（如 Claude Code）时，常面临 WebRTC / IPv6 / DNS 旁路泄露、断线回落直连，以及 AI 代理越权读取桌面或敏感配置目录等安全隐患；而未签名的第三方 .exe 防护工具又易被误报且难以审计。',
    architectureNote:
      '坚持“零依赖、全透明、防锁死、可回滚”系统工程原则：纯原生 PowerShell 5.1 实现无第三方二进制依赖；以 Windows 防火墙默认出站阻断（Kill Switch）先放行后拦截构筑底层网络边界，配 SYSTEM 级开机自动解锁兜底与 4/4 Socket 实弹拦截自检，并对浏览器与 Claude Code 配置采用标记块增量合并。',
    highlights: [
      '确定性防火墙 Kill Switch 与防锁死兜底：严格模式先放行指定通道与 DHCP 续约再阻断物理网卡出站，消除断流窗口；注册 SYSTEM 权限开机计划任务（ClaudeWinGuard-StartupReset），异常关机重启自动解锁绝不锁死断网。',
      '4/4 模拟绕过实弹拦截自检：内置 [4] / -DrillOnly 实弹测试，强绑物理网卡直连外部与国内 TCP 443 / UDP 53 端口并复核代理出口连通性，用真实 Socket 断言替代“凭感觉配置”。',
      'AI 代理最小权限与非破坏式卸载：自动探测本机路径零隐私硬编码（状态保存在忽略入库的 local-config.json）；交互勾选式禁用浏览器 WebRTC/定位，向 ~/.claude/settings.json 合并写入禁遥测与 12 条敏感目录读写黑名单，支持标记块精准卸载零残留。'
    ],
    metrics: [
      { label: '实弹拦截断言', value: '4 / 4' },
      { label: '原生零依赖', value: 'PS 5.1' },
      { label: '可选加固模块', value: '5 项' },
      { label: '开源协议', value: 'MIT' }
    ],
    links: [
      { label: 'GitHub 仓库', href: 'https://github.com/2815005231-code/claude-win-guard', external: true, primary: true }
    ]
  }
];

export const ALL_PROJECTS = [...CORE_PROJECTS];

export const BAD_CASES = [
  {
    id: 'BC-01',
    blueprintType: 'encoding',
    project: '财务 / Excel 对账工具',
    title: 'GB18030 中文乱码与行顺序打乱引发“判重反转”',
    symptom: '直接按 UTF-8 读取 Windows Excel 导出的 CSV 报解码错误；且当重复流水 BNK900153 排在正常流水 BNK900152 前面时，系统会把正常流水误判为重复入账。',
    rootCause: '忽视了中文办公软件默认的 GB18030 编码差异，以及规则引擎在无序遍历时依赖原始表格物理行号先后锁定记录。',
    fix: '在读取层实现 UTF-8 严格模式失败自动回退 GB18030，并强制按字符串解析千分位；在规则层启动核销前先按 (日期, 编号) 升序排序。',
    guardrail: '已固化进自动化评测用例 E01 与 E03，并将“原始 Excel 行号溯源”写入输出报表便于财务复核。'
  },
  {
    id: 'BC-02',
    blueprintType: 'balance',
    project: '财务 / Excel 对账工具',
    title: '浮点尾数误差与需求文档“53 笔 vs 52 笔”口径偏差',
    symptom: '原需求文档估算 1对1 精确核销为 52 笔；且 JS/Python 浮点数加减易出现 0.1+0.2=0.30000000000000004 的一分钱尾数误差。',
    rootCause: 'IEEE-754 二进制浮点数无法精确表示十进制小数；人工口径核查时漏算了同时存在正常流水与重复流水的订单 SO20260055。',
    fix: 'Python 版采用 Decimal 量化到分，本网页版全程采用整数“分”与 BigInt 比例比较；引入试算平衡恒等式强制校验误差精确为 0.00。',
    guardrail: '导出报表时改按“列名”而非硬编码列号设置格式，防止后续增删溯源列导致 Excel 样式错位。'
  },
  {
    id: 'BC-03',
    blueprintType: 'pipeline',
    project: '视频工作流 & 边缘 AI 产品',
    title: '素材乱序、字幕缺字溢出与外部模型调用不稳定',
    symptom: '自动化剪辑中未命名的多张素材易被错排，中文字幕易因缺字变成方块或单行溢出；在线调用大模型时偶发超时、限流或 401 鉴权失败。',
    rootCause: '缺少人机核对的中间检查点，以及过度假设外部 API 和系统默认字体在跨平台环境下始终可用。',
    fix: '增加“10 秒缩略图编号拼图”防乱序环节与 4 道本地安检门（思源黑体显式路径加载、SRT 字数红线、安全区、响度校验）；边缘 AI 与对账归因统一内置离线词典/规则自动回退。',
    guardrail: '核心主流程在零网络或 API 故障场景下依然完整闭合不报错，已固化至评测用例 E10。'
  }
];
