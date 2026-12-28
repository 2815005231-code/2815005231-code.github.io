/**
 * Antimetal 风格矢量图形与蓝图插图库：
 * 1. Hero 放射状节点拓扑图（暖灰纸面 + 曜石/琥珀/苔藓绿/赤陶橙节点）
 * 2. 四大项目暗色曜石面板矢量架构图（1px 工程线条 + 高对比文字）
 * 3. 3 个真实 Bad Case 工程蓝图线框图（浅灰网格底 + 靛蓝制图线）
 */

export function renderHeroRadialTopology() {
  const cx = 240;
  const cy = 205;
  // 确定性伪随机环状节点（保证每次渲染一致、优雅疏密有致）
  const nodes = [
    [0, 58, 7, '#141413'], [42, 64, 5, '#6c7f3b'], [92, 56, 6, '#c88a2b'], [148, 62, 5, '#141413'],
    [206, 58, 6, '#d46238'], [264, 60, 5, '#141413'], [316, 62, 7, '#6c7f3b'],
    [16, 98, 5, '#c88a2b'], [56, 108, 6, '#141413'], [82, 102, 4, '#6c7f3b'], [114, 112, 8, '#141413'],
    [142, 96, 4, '#c88a2b'], [172, 108, 6, '#d46238'], [196, 98, 4, '#141413'], [228, 110, 7, '#6c7f3b'],
    [258, 96, 5, '#d46238'], [288, 108, 6, '#141413'], [322, 100, 4, '#c88a2b'], [346, 106, 5, '#141413'],
    [8, 146, 5, '#141413'], [28, 152, 8, '#d46238'], [50, 142, 4, '#c88a2b'], [72, 156, 6, '#141413'],
    [98, 144, 5, '#6c7f3b'], [126, 158, 4, '#d46238'], [152, 146, 7, '#c88a2b'], [182, 154, 4, '#141413'],
    [204, 142, 6, '#6c7f3b'], [234, 158, 5, '#141413'], [262, 146, 7, '#c88a2b'], [284, 154, 4, '#d46238'],
    [308, 144, 6, '#141413'], [334, 156, 8, '#6c7f3b'], [352, 140, 4, '#c88a2b'],
    [22, 182, 4, '#6c7f3b'], [66, 176, 5, '#d46238'], [118, 180, 4, '#141413'], [166, 174, 5, '#6c7f3b'],
    [220, 178, 4, '#c88a2b'], [274, 174, 5, '#141413'], [318, 178, 4, '#d46238'], [348, 176, 3, '#141413']
  ];

  const lines = [];
  const circles = [];

  for (const [deg, radius, r, color] of nodes) {
    const rad = (deg * Math.PI) / 180;
    const x = +(cx + Math.cos(rad) * radius).toFixed(1);
    const y = +(cy + Math.sin(rad) * radius).toFixed(1);
    lines.push(`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#141413" stroke-opacity="0.16" stroke-width="0.9"/>`);
    circles.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`);
  }

  return `
    <svg class="hero-topology-svg" viewBox="0 0 480 410" role="img" aria-label="确定性规则引擎与多节点核销拓扑图" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${cx}" cy="${cy}" r="184" fill="none" stroke="#141413" stroke-opacity="0.06" stroke-dasharray="3 4"/>
      <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="#141413" stroke-opacity="0.08"/>
      ${lines.join('')}
      ${circles.join('')}
      <circle cx="${cx}" cy="${cy}" r="15" fill="#141413"/>
      <circle cx="${cx}" cy="${cy}" r="5" fill="#f4f3ee"/>
      <g transform="translate(116, 18)">
        <rect x="0" y="0" width="248" height="28" rx="14" fill="#f6f5f1" stroke="rgba(20,20,19,0.16)" stroke-width="1"/>
        <circle cx="14" cy="14" r="3.5" fill="#c88a2b"/>
        <text x="26" y="18" font-family="ui-monospace, SFMono-Regular, Consolas, monospace" font-size="10.5" font-weight="600" letter-spacing="0.06em" fill="#141413">60 ORDERS · 57 MATCHED · 0.00 ERR</text>
      </g>
    </svg>
  `;
}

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

  return wrapDarkSvg(
    '玻璃方盒 · 月夜仙境海港',
    markerId,
    [
      darkNode(10, 40, 154, 62, '共享 3D 资产层', 'SRC/ASSETS/*.JS · 9', 'light'),
      darkArrow(166, 56, 204, 40, markerId),
      darkArrow(166, 86, 204, 102, markerId),
      darkNode(206, 14, 164, 50, '海港主场景 index', 'GLSL · 6 CAVES', 'blue'),
      darkNode(206, 78, 164, 52, '单品精修管理台', '360° · DIMENSION LAB', 'default'),
      darkArrow(372, 39, 410, 60, markerId),
      darkArrow(372, 104, 410, 82, markerId),
      darkNode(412, 40, 162, 62, '环境与材质状态机', 'PBR · HDRI · 7 WEATHERS', 'amber'),
      darkArrow(576, 71, 608, 71, markerId),
      darkNode(610, 40, 140, 62, 'GitHub Actions', 'MULTI-PAGE DEPLOY', 'default')
    ].join('')
  );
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
