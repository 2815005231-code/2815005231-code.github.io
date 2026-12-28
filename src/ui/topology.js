/**
 * Hero 右侧交互式数据驱动对账雷达（Reconciliation Radar）。
 *
 * 与财务对账工作台实时双向联动：
 * - 上传新账表或拖动参数滑块后，节点与顶部状态胶囊实时重算更新；
 * - 悬停/聚焦任意节点，顶部状态胶囊实时显示该笔订单/异常真实摘要，其余节点柔化降噪；
 * - 点击高/中风险异常节点，直接弹出审计溯源详情弹窗；
 * - 点击跨月/核销节点，平滑跳转至工作台「核销明细」并自动激活跨月或类型筛选；
 * - 点击底部 4 类图例按钮（或中心黑核），切换分类高亮与径向脉冲重置。
 */

import { formatCents } from '../core/money.js';
import {
  EXC_CANCELLED_PAID,
  EXC_DUPLICATE,
  MATCH_COMBINED,
  MATCH_EXACT
} from '../core/reconciler.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 240;
const CY = 236;
const OUTER_R = 166;
const INNER_R = 104;

const CATEGORIES = [
  { key: 'exact', label: '精确核销', color: '#141413' },
  { key: 'special', label: '特殊/跨月', color: '#6c7f3b' },
  { key: 'midRisk', label: '中风险异常', color: '#c88a2b' },
  { key: 'highRisk', label: '高风险拦截', color: '#d46238' }
];

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function shorten(text, maxLen = 28) {
  const s = String(text || '');
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function buildNodesFromResult(result) {
  if (!result) return { nodes: [], counts: { exact: 0, special: 0, midRisk: 0, highRisk: 0 } };

  const highRisk = [];
  const midRisk = [];
  for (const exc of result.exceptions || []) {
    if (exc.exceptionType === EXC_CANCELLED_PAID || exc.exceptionType === EXC_DUPLICATE) {
      highRisk.push({
        category: 'highRisk',
        color: '#d46238',
        radius: 8.5,
        kind: 'exception',
        data: exc,
        idLabel: exc.orderId || exc.flowId || '异常',
        summary: `${exc.exceptionType} · ${exc.orderId || exc.flowId} · ¥${formatCents(exc.riskAmountCents)} · 点击溯源`
      });
    } else {
      midRisk.push({
        category: 'midRisk',
        color: '#c88a2b',
        radius: 7.5,
        kind: 'exception',
        data: exc,
        idLabel: exc.orderId || exc.flowId || '异常',
        summary: `${exc.exceptionType} · ${exc.orderId || exc.flowId} · ¥${formatCents(exc.riskAmountCents)} · 点击溯源`
      });
    }
  }

  const special = [];
  const exactAll = [];
  for (const m of result.matches || []) {
    const isSpecial = m.matchType !== MATCH_EXACT || m.isCrossMonth;
    if (isSpecial) {
      const tag = m.isCrossMonth ? '跨月到账' : m.matchType;
      special.push({
        category: 'special',
        color: '#6c7f3b',
        radius: 6.5,
        kind: 'match',
        data: m,
        idLabel: m.orderIdDisplay,
        summary: `${tag} · ${m.orderIdDisplay} · ¥${formatCents(m.receivedCents)} · 点击查看`
      });
    } else {
      exactAll.push({
        category: 'exact',
        color: '#141413',
        radius: 5.2,
        kind: 'match',
        data: m,
        idLabel: m.orderIdDisplay,
        summary: `精确核销 · ${m.orderIdDisplay} · ¥${formatCents(m.receivedCents)} · 点击查看`
      });
    }
  }

  // 精确核销笔数较多时均匀抽样最多 26 个点，避免雷达过于拥挤，统计数量仍用真实全量
  const maxExact = 26;
  const sampledExact = [];
  if (exactAll.length <= maxExact) {
    sampledExact.push(...exactAll);
  } else {
    const step = exactAll.length / maxExact;
    for (let i = 0; i < maxExact; i += 1) {
      sampledExact.push(exactAll[Math.floor(i * step)]);
    }
  }

  // 高风险、中风险、特殊/跨月全部展示，按黄金角均匀排布，绝不与顶部状态胶囊重叠
  const combined = [...highRisk, ...midRisk, ...special, ...sampledExact];
  const goldenAngle = 137.508;
  const nodes = combined.map((item, idx) => {
    // 角度避开正上方 255°~285° 狭窄区域，进一步保证视觉清爽
    let deg = (idx * goldenAngle + 28) % 360;
    if (deg > 255 && deg < 285) {
      deg = deg < 270 ? 248 : 292;
    }
    const rad = (deg * Math.PI) / 180;
    const dist =
      item.category === 'highRisk'
        ? 118 + ((idx * 17) % 34)
        : item.category === 'midRisk'
          ? 84 + ((idx * 23) % 62)
          : item.category === 'special'
            ? 74 + ((idx * 19) % 68)
            : 50 + ((idx * 29) % 102);

    return {
      ...item,
      x: +(CX + Math.cos(rad) * dist).toFixed(1),
      y: +(CY + Math.sin(rad) * dist).toFixed(1)
    };
  });

  return {
    nodes,
    counts: {
      exact: exactAll.length,
      special: special.length,
      midRisk: midRisk.length,
      highRisk: highRisk.length
    }
  };
}

export function initHeroTopology({ container, onSelectException, onSelectMatch }) {
  let currentResult = null;
  let activeFilter = null; // null 或 'exact' | 'special' | 'midRisk' | 'highRisk'
  let hoveredCategory = null;
  let hoveredNodeSummary = null;
  let hoveredNodeColor = '#c88a2b';
  let nodeElements = [];
  let legendButtons = new Map();

  container.innerHTML = `
    <div class="topo-wrap">
      <div class="topo-status-pill" id="topoStatusPill" role="status" aria-live="polite">
        <span class="topo-status-dot" id="topoStatusDot"></span>
        <span class="topo-status-text mono" id="topoStatusText">LOADING · RECONCILIATION RADAR</span>
      </div>
      <div class="topo-stage" id="topoStage"></div>
      <div class="topo-legend" id="topoLegend" role="group" aria-label="按对账类型筛选雷达节点"></div>
      <p class="topo-closure" id="topoClosure"></p>
      <p class="topo-hint">悬停预览单笔 · 点击节点溯源 · 点中心重置</p>
    </div>
  `;

  const statusDot = container.querySelector('#topoStatusDot');
  const statusText = container.querySelector('#topoStatusText');
  const stageEl = container.querySelector('#topoStage');
  const legendEl = container.querySelector('#topoLegend');
  const closureEl = container.querySelector('#topoClosure');

  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getDefaultSummary() {
    if (!currentResult) {
      return { text: '60 ORDERS · 57 MATCHED · 0.00 ERR', color: '#c88a2b' };
    }
    const s = currentResult.summary;
    const errYuan = (s.balanceCheckErrorCents / 100).toFixed(2);
    if (activeFilter) {
      const cat = CATEGORIES.find((c) => c.key === activeFilter);
      const count = currentCounts[activeFilter] ?? 0;
      return {
        text: `筛选：${cat.label}（${count} 条）· 点击中心或再次点击重置`,
        color: cat.color
      };
    }
    return {
      text: `${s.totalOrders} ORDERS · ${s.matchedOrderCount} MATCHED · ${errYuan} ERR`,
      color: s.balanceCheckErrorCents === 0 ? '#6c7f3b' : '#d46238'
    };
  }

  let currentCounts = { exact: 0, special: 0, midRisk: 0, highRisk: 0 };

  function updateStatusPill() {
    if (hoveredNodeSummary) {
      statusDot.style.background = hoveredNodeColor;
      statusText.textContent = shorten(hoveredNodeSummary, 40);
      return;
    }
    if (hoveredCategory && !activeFilter) {
      const cat = CATEGORIES.find((c) => c.key === hoveredCategory);
      statusDot.style.background = cat.color;
      statusText.textContent = `预览：${cat.label}（${currentCounts[hoveredCategory]} 条）`;
      return;
    }
    const def = getDefaultSummary();
    statusDot.style.background = def.color;
    statusText.textContent = def.text;
  }

  function applyHighlightState(focusedNode = null) {
    const filterKey = hoveredCategory || activeFilter;
    for (const entry of nodeElements) {
      const isFocused = focusedNode && entry.el === focusedNode;
      const inCategory = !filterKey || entry.category === filterKey;
      const dimmed = focusedNode ? !isFocused : !inCategory;
      entry.el.classList.toggle('is-dimmed', dimmed);
      entry.el.classList.toggle('is-focused', Boolean(isFocused));
    }

    for (const [key, btn] of legendButtons.entries()) {
      const selected = activeFilter === key;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
    updateStatusPill();
  }

  function renderSvg(nodes) {
    const svg = createSvgEl('svg', {
      class: 'hero-topology-svg',
      viewBox: '0 0 480 420',
      role: 'group',
      'aria-label': '交互式财务对账节点雷达图'
    });

    const parallaxGroup = createSvgEl('g', { class: 'topo-parallax' });
    const ringsGroup = createSvgEl('g', { class: 'topo-rings' });
    ringsGroup.appendChild(
      createSvgEl('circle', {
        cx: CX,
        cy: CY,
        r: OUTER_R,
        fill: 'none',
        stroke: '#141413',
        'stroke-opacity': '0.1',
        'stroke-dasharray': '3 4'
      })
    );
    ringsGroup.appendChild(
      createSvgEl('circle', {
        cx: CX,
        cy: CY,
        r: INNER_R,
        fill: 'none',
        stroke: '#141413',
        'stroke-opacity': '0.12'
      })
    );

    const pulseRing = createSvgEl('circle', {
      cx: CX,
      cy: CY,
      r: '16',
      fill: 'none',
      stroke: '#141413',
      'stroke-opacity': '0.28',
      'stroke-width': '1.2',
      class: 'topo-pulse-ring'
    });
    ringsGroup.appendChild(pulseRing);
    parallaxGroup.appendChild(ringsGroup);

    nodeElements = [];
    const spokesLayer = createSvgEl('g', { class: 'topo-spokes' });
    const dotsLayer = createSvgEl('g', { class: 'topo-dots' });

    for (const node of nodes) {
      const nodeGroup = createSvgEl('g', {
        class: 'topo-node',
        tabindex: '0',
        role: 'button',
        'aria-label': node.summary,
        'data-category': node.category
      });

      const spoke = createSvgEl('line', {
        x1: CX,
        y1: CY,
        x2: node.x,
        y2: node.y,
        class: 'topo-spoke'
      });

      const hit = createSvgEl('circle', {
        cx: node.x,
        cy: node.y,
        r: node.radius + 7,
        fill: 'transparent'
      });

      const dot = createSvgEl('circle', {
        cx: node.x,
        cy: node.y,
        r: node.radius,
        fill: node.color,
        class: 'topo-dot'
      });

      // 把连接线也挂在同一个节点组内方便联动高亮
      spokesLayer.appendChild(spoke);
      nodeGroup.appendChild(hit);
      nodeGroup.appendChild(dot);

      const handleEnter = () => {
        spoke.classList.add('is-focused');
        hoveredNodeSummary = node.summary;
        hoveredNodeColor = node.color;
        applyHighlightState(nodeGroup);
      };
      const handleLeave = () => {
        spoke.classList.remove('is-focused');
        hoveredNodeSummary = null;
        applyHighlightState(null);
      };
      const handleActivate = () => {
        if (node.kind === 'exception' && onSelectException) {
          onSelectException(node.data);
        } else if (node.kind === 'match' && onSelectMatch) {
          onSelectMatch(node.data);
        }
      };

      nodeGroup.addEventListener('pointerenter', handleEnter);
      nodeGroup.addEventListener('pointerleave', handleLeave);
      nodeGroup.addEventListener('focus', handleEnter);
      nodeGroup.addEventListener('blur', handleLeave);
      nodeGroup.addEventListener('click', handleActivate);
      nodeGroup.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleActivate();
        }
      });

      dotsLayer.appendChild(nodeGroup);
      nodeElements.push({ el: nodeGroup, spoke, category: node.category });
    }

    parallaxGroup.appendChild(spokesLayer);
    parallaxGroup.appendChild(dotsLayer);

    // 中心规则引擎核心：点击可清空筛选并触发脉冲
    const core = createSvgEl('g', {
      class: 'topo-core',
      tabindex: '0',
      role: 'button',
      'aria-label': '重置对账雷达筛选'
    });
    core.appendChild(createSvgEl('circle', { cx: CX, cy: CY, r: '18', fill: 'transparent' }));
    core.appendChild(createSvgEl('circle', { cx: CX, cy: CY, r: '15', fill: '#141413' }));
    core.appendChild(createSvgEl('circle', { cx: CX, cy: CY, r: '5', fill: '#f4f3ee' }));

    const resetFilter = () => {
      activeFilter = null;
      hoveredCategory = null;
      hoveredNodeSummary = null;
      pulseRing.classList.remove('is-pulsing');
      void pulseRing.getBoundingClientRect();
      pulseRing.classList.add('is-pulsing');
      applyHighlightState(null);
    };
    core.addEventListener('click', resetFilter);
    core.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        resetFilter();
      }
    });
    parallaxGroup.appendChild(core);
    svg.appendChild(parallaxGroup);

    // 轻柔指针微视差（遵循 prefers-reduced-motion）
    if (!prefersReduced) {
      svg.addEventListener('pointermove', (e) => {
        const rect = svg.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        ringsGroup.style.transform = `translate(${(nx * -4).toFixed(1)}px, ${(ny * -4).toFixed(1)}px)`;
        dotsLayer.style.transform = `translate(${(nx * 3.5).toFixed(1)}px, ${(ny * 3.5).toFixed(1)}px)`;
      });
      svg.addEventListener('pointerleave', () => {
        ringsGroup.style.transform = '';
        dotsLayer.style.transform = '';
      });
    }

    stageEl.innerHTML = '';
    stageEl.appendChild(svg);
  }

  function updateClosureText(result) {
    if (!closureEl || !result?.summary) return;
    const s = result.summary;
    const combinedMatches = (result.matches || []).filter((m) => m.matchType === MATCH_COMBINED);
    const combinedOrdersCount = combinedMatches.reduce((sum, m) => sum + m.orderIds.length, 0);
    const extraOrders = s.matchedOrderCount - s.matchedFlowCount;
    const orderSideExc = (result.exceptions || []).filter(
      (e) => e.orderId && e.exceptionType !== EXC_DUPLICATE
    ).length;
    const flowOnlyExc = (result.exceptions || []).length - orderSideExc;
    const cancelledUnpaid = Math.max(0, s.totalOrders - s.matchedOrderCount - orderSideExc);

    const mergePart =
      combinedMatches.length > 0 && extraOrders > 0
        ? `（含 ${combinedMatches.length} 笔 ${combinedOrdersCount} 单合并）`
        : '';
    const unpaidCancelPart = cancelledUnpaid > 0 ? ` + ${cancelledUnpaid} 笔取消未收` : '';
    const flowOnlyPart = flowOnlyExc > 0 ? `；另 ${flowOnlyExc} 条为重复/未知流水` : '';

    closureEl.textContent =
      `口径闭环：${s.matchedFlowCount} 条核销${mergePart}= ${s.matchedOrderCount} 单 + ${orderSideExc} 单异常${unpaidCancelPart} = ${s.totalOrders} 笔订单${flowOnlyPart}`;
  }

  function renderLegend() {
    legendEl.innerHTML = '';
    legendButtons = new Map();
    CATEGORIES.forEach((cat, idx) => {
      if (idx === 2) {
        const sep = document.createElement('span');
        sep.className = 'topo-legend-sep';
        sep.setAttribute('aria-hidden', 'true');
        legendEl.appendChild(sep);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'topo-legend-btn mono';
      btn.setAttribute('aria-pressed', String(activeFilter === cat.key));
      btn.dataset.category = cat.key;

      const dot = document.createElement('span');
      dot.className = 'topo-legend-dot';
      dot.style.background = cat.color;

      const label = document.createElement('span');
      label.textContent = `${cat.label} (${currentCounts[cat.key] ?? 0})`;

      btn.appendChild(dot);
      btn.appendChild(label);

      btn.addEventListener('pointerenter', () => {
        hoveredCategory = cat.key;
        applyHighlightState(null);
      });
      btn.addEventListener('pointerleave', () => {
        hoveredCategory = null;
        applyHighlightState(null);
      });
      btn.addEventListener('click', () => {
        activeFilter = activeFilter === cat.key ? null : cat.key;
        applyHighlightState(null);
      });

      legendEl.appendChild(btn);
      legendButtons.set(cat.key, btn);
    });
  }

  function update(result) {
    currentResult = result;
    const built = buildNodesFromResult(result);
    currentCounts = built.counts;
    renderSvg(built.nodes);
    renderLegend();
    updateClosureText(result);
    applyHighlightState(null);
  }

  return { update };
}
