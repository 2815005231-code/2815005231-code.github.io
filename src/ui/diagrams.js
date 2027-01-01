/**
 * Antimetal 风格矢量图形与蓝图插图库：
 * 1. 五大项目暗色曜石面板矢量架构图（1px 工程线条 + 高对比文字）
 * 2. 3 个真实 Bad Case 工程蓝图线框图（浅灰网格底 + 靛蓝制图线）
 */

function darkArrow(x1, y1, x2, y2, markerId) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#6c7078" stroke-width="1.35" marker-end="url(#${markerId})"/>`;
}

function darkNode(x, y, w, h, title, sub, tone = 'default') {
  const fill =
    tone === 'amber'
      ? '#241e14'
      : tone === 'blue'
        ? '#151f2d'
        : tone === 'light'
          ? '#f4f3ee'
          : '#181a1f';
  const stroke =
    tone === 'amber'
      ? '#c88a2b'
      : tone === 'blue'
        ? '#5b86c5'
        : tone === 'light'
          ? '#f4f3ee'
          : 'rgba(244,243,238,0.22)';
  const titleColor = tone === 'light' ? '#141413' : '#f4f3ee';
  const subColor = tone === 'light' ? '#4a4a45' : '#9c9b94';

  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.15"/>
      <text x="${x + w / 2}" y="${y + (sub ? 24 : h / 2 + 4)}" text-anchor="middle" font-size="12" font-weight="600" fill="${titleColor}">${title}</text>
      ${sub ? `<text x="${x + w / 2}" y="${y + 42}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Consolas, monospace" font-size="9.5" fill="${subColor}">${sub}</text>` : ''}
    </g>
  `;
}

function wrapDarkSvg(title, markerId, inner) {
  return `
    <svg class="arch-svg" viewBox="0 0 760 144" role="img" aria-label="${title}白盒架构图" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="${markerId}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c8089"/>
        </marker>
      </defs>
      ${inner}
    </svg>
  `;
}

export function renderArchitectureDiagram(projectId) {
  const markerId = `arr-${projectId}`;

  if (projectId === 'finance') {
    return wrapDarkSvg(
      '财务对账自动化工具',
      markerId,
      [
        darkNode(10, 40, 134, 62, '双表 CSV / XLSX', 'GB18030 · CLEAN', 'default'),
        darkArrow(146, 71, 178, 71, markerId),
        darkNode(180, 32, 168, 78, '6 级确定性规则引擎', 'CENTS · LOCKED SET', 'light'),
        darkArrow(350, 56, 386, 40, markerId),
        darkArrow(350, 86, 386, 102, markerId),
        darkNode(388, 14, 168, 50, '核销成功明细（56条）', 'CROSS-MONTH · 0.00', 'default'),
        darkNode(388, 78, 168, 52, '少数异常 → AI 归因', 'OFFLINE / API FALLBACK', 'amber'),
        darkArrow(558, 39, 594, 60, markerId),
        darkArrow(558, 104, 594, 82, markerId),
        darkNode(596, 40, 154, 62, '3-Sheet 审计报告', 'AUDIT XLSX EXPORT', 'blue')
      ].join('')
    );
  }

  if (projectId === 'prism') {
    return wrapDarkSvg(
      'PRISM 棱镜英语',
      markerId,
      [
        darkNode(10, 40, 140, 62, '零框架单页 PWA', 'READER · AUDIO · SRS', 'default'),
        darkArrow(152, 71, 186, 71, markerId),
        darkNode(188, 32, 164, 78, 'Cloudflare Workers', 'EDGE PROXY · KEY SAFE', 'light'),
        darkArrow(354, 56, 390, 40, markerId),
        darkArrow(354, 86, 390, 102, markerId),
        darkNode(392, 14, 168, 50, 'glm-4-flash 轻模型', 'CONTEXT · GRAMMAR', 'amber'),
        darkNode(392, 78, 168, 52, 'ECDICT 分片词典', 'OFFLINE FALLBACK', 'default'),
        darkArrow(562, 39, 598, 60, markerId),
        darkArrow(562, 104, 598, 82, markerId),
        darkNode(600, 40, 150, 62, 'Python 内容管线', '49 DOCS · 99 MP3', 'blue')
      ].join('')
    );
  }

  if (projectId === 'video') {
    return wrapDarkSvg(
      'Auto Video Editor 自动剪辑工作流',
      markerId,
      [
        darkNode(10, 40, 144, 62, '大脑 Gemini Skill', 'SCRIPT · STEP DISPATCH', 'amber'),
        darkArrow(156, 71, 190, 71, markerId),
        darkNode(192, 40, 144, 62, '素材入库防乱序', '10S CONTACT SHEET', 'default'),
        darkArrow(338, 71, 372, 71, markerId),
        darkNode(374, 32, 168, 78, '双引擎 + 4 道安检门', 'REMOTION · FFMPEG', 'light'),
        darkArrow(544, 56, 580, 40, markerId),
        darkArrow(544, 86, 580, 102, markerId),
        darkNode(582, 14, 168, 50, '本地轻检预览', 'FONT · SRT · -14 LUFS', 'default'),
        darkNode(582, 78, 168, 52, 'Colab 一键重渲染', 'HYBRID COLAB BUNDLE', 'blue')
      ].join('')
    );
  }

  if (projectId === 'distiller') {
    return wrapDarkSvg(
      'Knowledge Distiller 本地资料蒸馏与安全知识库助手',
      markerId,
      [
        darkNode(8, 40, 150, 62, '多格式只读扫描与剪枝', 'OS.WALK · SHA-256', 'default'),
        darkArrow(160, 71, 182, 71, markerId),
        darkNode(184, 40, 144, 62, '两级隐私拦截与脱敏', 'BLACKLIST · 5 REGEX', 'amber'),
        darkArrow(330, 71, 352, 71, markerId),
        darkNode(354, 32, 198, 78, '离线/在线双模式蒸馏与冲突检测', 'OFFLINE · LLM · FALLBACK', 'light'),
        darkArrow(554, 71, 576, 71, markerId),
        darkNode(578, 40, 174, 62, '隔离预览 · 零覆写并入', 'STAGING · ZIP + 量化评测', 'blue')
      ].join('')
    );
  }

  if (projectId === 'claudeWinGuard') {
    return wrapDarkSvg(
      'claude-win-guard 本地 AI 环境安全加固工具',
      markerId,
      [
        darkNode(10, 40, 138, 62, '本机环境自动探测', 'PS 5.1 · ZERO DEPS', 'default'),
        darkArrow(150, 71, 180, 71, markerId),
        darkNode(182, 32, 170, 78, '防火墙出站硬锁引擎', 'KILL SWITCH · 2 MODES', 'light'),
        darkArrow(354, 56, 388, 40, markerId),
        darkArrow(354, 86, 388, 102, markerId),
        darkNode(390, 14, 172, 50, '4/4 Socket 实弹拦截', 'TCP 443 · UDP 53 DRILL', 'amber'),
        darkNode(390, 78, 172, 52, '浏览器 & Agent 加固', 'WEBRTC · DENY RULES', 'default'),
        darkArrow(564, 39, 598, 60, markerId),
        darkArrow(564, 104, 598, 82, markerId),
        darkNode(600, 40, 150, 62, '防锁死自愈 · 卸载', 'SYSTEM TASK · ROLLBACK', 'blue')
      ].join('')
    );
  }

  return '';
}

/**
 * Antimetal 风格的蓝图线框插图（用于 3 张真实 Bad Case 档案卡顶部）。
 */
export function renderBadCaseBlueprint(type) {
  const gridDefs = `
    <defs>
      <pattern id="bp-grid-${type}" width="16" height="16" patternUnits="userSpaceOnUse">
        <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#c8cfdb" stroke-width="0.65"/>
      </pattern>
    </defs>
    <rect width="340" height="132" fill="#e8e7e2"/>
    <rect width="340" height="132" fill="url(#bp-grid-${type})"/>
  `;

  if (type === 'encoding') {
    return `
      <svg class="bp-svg" viewBox="0 0 340 132" role="img" aria-label="编码解码与确定性排序蓝图" xmlns="http://www.w3.org/2000/svg">
        ${gridDefs}
        <g stroke="#3b629b" stroke-width="1.1" fill="none">
          <rect x="24" y="28" width="84" height="76" stroke-dasharray="3 2"/>
          <rect x="34" y="42" width="64" height="14"/>
          <rect x="34" y="64" width="64" height="14"/>
          <rect x="34" y="84" width="46" height="10"/>
          <path d="M 108 49 L 150 49 M 108 71 L 150 71"/>
          <rect x="150" y="34" width="54" height="64" fill="#e8e7e2"/>
          <line x1="158" y1="50" x2="196" y2="50"/>
          <line x1="158" y1="66" x2="196" y2="66"/>
          <line x1="158" y1="82" x2="188" y2="82"/>
          <path d="M 204 66 L 236 46 M 204 66 L 236 86"/>
          <rect x="236" y="32" width="76" height="28"/>
          <rect x="236" y="72" width="76" height="28" stroke-dasharray="2 2"/>
          <text x="274" y="50" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="9" fill="#3b629b">BNK900152</text>
          <text x="274" y="90" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="9" fill="#3b629b">DUP · 153</text>
        </g>
        <circle cx="150" cy="34" r="2.2" fill="#3b629b"/>
        <circle cx="204" cy="98" r="2.2" fill="#3b629b"/>
      </svg>
    `;
  }

  if (type === 'balance') {
    return `
      <svg class="bp-svg" viewBox="0 0 340 132" role="img" aria-label="整数分试算平衡误差校验蓝图" xmlns="http://www.w3.org/2000/svg">
        ${gridDefs}
        <g stroke="#3b629b" stroke-width="1.1" fill="none">
          <line x1="20" y1="66" x2="320" y2="66" stroke-dasharray="4 3"/>
          <polygon points="170,22 214,66 126,66"/>
          <polygon points="170,114 238,66 102,66" stroke-opacity="0.7"/>
          <line x1="170" y1="22" x2="170" y2="114"/>
          <rect x="44" y="42" width="58" height="18" fill="#e8e7e2"/>
          <rect x="238" y="42" width="58" height="18" fill="#e8e7e2"/>
          <text x="73" y="54" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="8.5" fill="#3b629b">CENTS</text>
          <text x="267" y="54" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="8.5" fill="#3b629b">ERR 0.00</text>
          <line x1="102" y1="51" x2="140" y2="51"/>
          <line x1="200" y1="51" x2="238" y2="51"/>
        </g>
        <circle cx="170" cy="66" r="3" fill="#3b629b"/>
      </svg>
    `;
  }

  return `
    <svg class="bp-svg" viewBox="0 0 340 132" role="img" aria-label="多轨工作流安检门与降级分支蓝图" xmlns="http://www.w3.org/2000/svg">
      ${gridDefs}
      <g stroke="#3b629b" stroke-width="1.1" fill="none">
        <path d="M 22 66 C 86 66, 98 30, 168 30 L 316 30"/>
        <path d="M 22 66 L 316 66"/>
        <path d="M 22 66 C 86 66, 98 102, 168 102 L 316 102" stroke-dasharray="3 2"/>
        <rect x="132" y="18" width="22" height="24" fill="#e8e7e2"/>
        <rect x="184" y="54" width="22" height="24" fill="#e8e7e2"/>
        <rect x="236" y="90" width="22" height="24" fill="#e8e7e2"/>
        <circle cx="22" cy="66" r="3.5" fill="#3b629b"/>
        <circle cx="282" cy="30" r="2.8" fill="#3b629b"/>
        <circle cx="282" cy="66" r="2.8" fill="#3b629b"/>
        <circle cx="282" cy="102" r="2.8" fill="#3b629b"/>
        <text x="143" y="33" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="8" fill="#3b629b">G1</text>
        <text x="195" y="69" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="8" fill="#3b629b">G2</text>
        <text x="247" y="105" text-anchor="middle" font-family="ui-monospace, Consolas, monospace" font-size="8" fill="#3b629b">FB</text>
      </g>
    </svg>
  `;
}
