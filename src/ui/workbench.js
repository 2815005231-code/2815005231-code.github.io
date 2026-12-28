/**
 * 板块一：浏览器端企业级财务对账 AI 在线工作台（嵌在深曜石舞台里的纯白应用窗口）。
 * 100% 保留原有核心交互、控件 ID 与 Modern Web Guidance 无障碍规范。
 */

import { explainExceptions } from '../core/aiExplainer.js';
import { downloadExcelReport } from '../core/exporter.js';
import { loadBankFlows, loadOrders } from '../core/loader.js';
import { formatCents } from '../core/money.js';
import {
  DEFAULT_RECONCILE_CONFIG,
  EXC_CANCELLED_PAID,
  MATCH_COMBINED,
  reconcile
} from '../core/reconciler.js';
import { escapeHtml } from './escape.js';
import { ICONS } from './icons.js';

export function initWorkbench({
  container,
  aiConfigDialog,
  detailDialog,
  onSampleBytesLoaded,
  onResultUpdated
}) {
  const state = {
    sourceLabel: '尚未加载账表',
    orders: [],
    flows: [],
    config: { ...DEFAULT_RECONCILE_CONFIG },
    aiConfig: {
      enabled: false,
      simulateFailure: false,
      provider: 'gemini',
      apiKey: '',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gemini-3.6-flash'
    },
    result: null,
    activeTab: 'exceptions',
    excFilter: 'ALL',
    matchFilter: 'ALL',
    onlyCrossMonth: false,
    errorText: '',
    busy: false,
    cachedSampleBytes: null
  };

  container.innerHTML = `
    <div class="app-window">
      <div class="window-chrome">
        <div class="window-dots" aria-hidden="true"><span></span><span></span><span></span></div>
        <div class="window-title mono">YIN · FINANCIAL RECONCILIATION WORKBENCH</div>
        <div class="window-pill mono">CLIENT-SIDE · ZERO UPLOAD</div>
      </div>

      <div class="wb-shell">
        <div class="wb-toolbar">
          <div class="wb-toolbar-primary">
            <button type="button" class="btn btn-primary" id="wbLoadSampleBtn">
              ${ICONS.refresh}
              <span>加载 60+60 笔内置账表</span>
            </button>
            <button type="button" class="btn" id="wbOpenAiBtn">
              ${ICONS.settings}
              <span>配置在线大模型 API</span>
            </button>
            <button type="button" class="btn" id="wbSimFailBtn">
              ${ICONS.shield}
              <span>模拟 AI 故障降级</span>
            </button>
          </div>
          <div class="wb-toolbar-links">
            <a class="text-link" href="./sample-data/orders.csv" download="orders.csv">
              ${ICONS.download}<span>测试订单表 CSV</span>
            </a>
            <a class="text-link" href="./sample-data/bank_flow.csv" download="bank_flow.csv">
              ${ICONS.download}<span>测试流水表 CSV</span>
            </a>
          </div>
        </div>

        <div class="wb-upload-grid">
          <label class="upload-zone" for="ordersFileInput">
            <input id="ordersFileInput" type="file" accept=".csv,.xlsx" />
            <span class="upload-icon">${ICONS.upload}</span>
            <span class="upload-copy">
              <strong>表 A · 业务订单应收表</strong>
              <span id="ordersFileHint">点击上传 .csv / .xlsx（自动兼容 UTF-8 / GB18030）</span>
            </span>
          </label>
          <label class="upload-zone" for="flowsFileInput">
            <input id="flowsFileInput" type="file" accept=".csv,.xlsx" />
            <span class="upload-icon">${ICONS.upload}</span>
            <span class="upload-copy">
              <strong>表 B · 银行收款流水表</strong>
              <span id="flowsFileHint">点击上传 .csv / .xlsx（数据纯本地处理，不上传服务器）</span>
            </span>
          </label>
        </div>

        <details class="wb-params">
          <summary>规则引擎参数微调（修改立即重算）</summary>
          <div class="param-grid">
            <label class="param-field">
              <span>跨日匹配窗口：<strong id="paramWindowVal">±3 天</strong></span>
              <input type="range" id="paramWindow" min="1" max="7" step="1" value="3" />
            </label>
            <label class="param-field">
              <span>手续费率下限：<strong id="paramFeeMinVal">0.1%</strong></span>
              <input type="range" id="paramFeeMin" min="0" max="50" step="5" value="10" />
            </label>
            <label class="param-field">
              <span>手续费率上限：<strong id="paramFeeMaxVal">1.0%</strong></span>
              <input type="range" id="paramFeeMax" min="50" max="300" step="10" value="100" />
            </label>
          </div>
        </details>

        <div id="wbStatusArea" aria-live="polite"></div>
        <div id="wbResultsArea"></div>
      </div>
    </div>
  `;

  const loadSampleBtn = container.querySelector('#wbLoadSampleBtn');
  const openAiBtn = container.querySelector('#wbOpenAiBtn');
  const simFailBtn = container.querySelector('#wbSimFailBtn');
  const ordersFileInput = container.querySelector('#ordersFileInput');
  const flowsFileInput = container.querySelector('#flowsFileInput');
  const ordersFileHint = container.querySelector('#ordersFileHint');
  const flowsFileHint = container.querySelector('#flowsFileHint');
  const paramWindow = container.querySelector('#paramWindow');
  const paramFeeMin = container.querySelector('#paramFeeMin');
  const paramFeeMax = container.querySelector('#paramFeeMax');
  const paramWindowVal = container.querySelector('#paramWindowVal');
  const paramFeeMinVal = container.querySelector('#paramFeeMinVal');
  const paramFeeMaxVal = container.querySelector('#paramFeeMaxVal');
  const statusArea = container.querySelector('#wbStatusArea');
  const resultsArea = container.querySelector('#wbResultsArea');

  let pendingOrdersFile = null;
  let pendingFlowsFile = null;

  async function runReconciliation() {
    if (state.orders.length === 0 && state.flows.length === 0) return;
    state.busy = true;
    state.errorText = '';
    renderStatus();
    try {
      const base = reconcile(state.orders, state.flows, state.config);
      state.result = await explainExceptions(base, state.aiConfig);
    } catch (err) {
      state.errorText = err?.message || String(err);
    } finally {
      state.busy = false;
      renderStatus();
      renderResults();
      if (state.result && onResultUpdated) onResultUpdated(state.result);
    }
  }

  async function loadBuiltInSample() {
    state.busy = true;
    state.errorText = '';
    state.aiConfig.simulateFailure = false;
    simFailBtn.classList.remove('btn-active');
    renderStatus();
    try {
      if (!state.cachedSampleBytes) {
        const [oResp, fResp] = await Promise.all([
          fetch('./sample-data/orders.csv'),
          fetch('./sample-data/bank_flow.csv')
        ]);
        if (!oResp.ok || !fResp.ok) {
          throw new Error('无法加载内置测试账表，请确认站点通过本地或 HTTP 服务访问。');
        }
        const [oBuf, fBuf] = await Promise.all([oResp.arrayBuffer(), fResp.arrayBuffer()]);
        state.cachedSampleBytes = {
          ordersCsvBytes: new Uint8Array(oBuf),
          flowsCsvBytes: new Uint8Array(fBuf)
        };
        if (onSampleBytesLoaded) onSampleBytesLoaded(state.cachedSampleBytes);
      }

      state.orders = await loadOrders(state.cachedSampleBytes.ordersCsvBytes, 'orders.csv');
      state.flows = await loadBankFlows(state.cachedSampleBytes.flowsCsvBytes, 'bank_flow.csv');
      state.sourceLabel = '内置企业脱敏样本（GB18030，60 笔订单 + 60 笔流水）';
      state.excFilter = 'ALL';
      state.matchFilter = 'ALL';
      state.onlyCrossMonth = false;
      ordersFileHint.textContent = '已加载内置 orders.csv（60 笔，GB18030）';
      flowsFileHint.textContent = '已加载内置 bank_flow.csv（60 笔，GB18030）';
      await runReconciliation();
    } catch (err) {
      state.busy = false;
      state.errorText = err?.message || String(err);
      renderStatus();
    }
  }

  async function handleCustomFiles() {
    if (!pendingOrdersFile && !pendingFlowsFile) return;
    state.busy = true;
    state.errorText = '';
    renderStatus();
    try {
      if (pendingOrdersFile) {
        state.orders = await loadOrders(pendingOrdersFile, pendingOrdersFile.name);
        ordersFileHint.textContent = `已读取 ${pendingOrdersFile.name}（${state.orders.length} 笔）`;
      }
      if (pendingFlowsFile) {
        state.flows = await loadBankFlows(pendingFlowsFile, pendingFlowsFile.name);
        flowsFileHint.textContent = `已读取 ${pendingFlowsFile.name}（${state.flows.length} 笔）`;
      }
      state.sourceLabel = '自定义上传账表（纯浏览器本地解析）';
      state.excFilter = 'ALL';
      state.matchFilter = 'ALL';
      state.onlyCrossMonth = false;
      await runReconciliation();
    } catch (err) {
      state.busy = false;
      state.errorText = err?.message || String(err);
      renderStatus();
    }
  }

  function renderStatus() {
    const parts = [];
    if (state.busy) {
      parts.push(`<div class="banner banner-info"><span>正在执行整数分规则对账与归因分析…</span></div>`);
    }
    if (state.errorText) {
      parts.push(
        `<div class="banner banner-danger">${ICONS.alertTriangle}<span>${escapeHtml(state.errorText)}</span></div>`
      );
    }
    if (state.result?.aiNotice) {
      const cls = state.result.aiFallbackCount > 0 ? 'banner-warn' : 'banner-info';
      const icon = state.result.aiFallbackCount > 0 ? ICONS.alertTriangle : ICONS.checkCircle;
      parts.push(`<div class="banner ${cls}">${icon}<span>${escapeHtml(state.result.aiNotice)}</span></div>`);
    }
    statusArea.innerHTML = parts.join('');
  }

  function openExceptionDetail(exc) {
    const body = detailDialog.querySelector('#detailDialogBody');
    const title = detailDialog.querySelector('#detailDialogTitle');
    title.textContent = `${exc.exceptionType} · 审计溯源详情`;
    body.innerHTML = `
      <dl class="detail-grid">
        <div><dt>订单号</dt><dd class="mono">${escapeHtml(exc.orderId || '无')}</dd></div>
        <div><dt>订单原始行号</dt><dd class="mono">${escapeHtml(exc.orderSourceRow || '—')}</dd></div>
        <div><dt>流水号</dt><dd class="mono">${escapeHtml(exc.flowId || '无')}</dd></div>
        <div><dt>流水原始行号</dt><dd class="mono">${escapeHtml(exc.flowSourceRow || '—')}</dd></div>
        <div><dt>客户名 / 对方户名</dt><dd>${escapeHtml(exc.customerName || '—')}</dd></div>
        <div><dt>归因置信度</dt><dd><span class="chip chip-conf-${exc.confidence === '高' ? 'high' : 'mid'}">${escapeHtml(exc.confidence || '中')}</span></dd></div>
        <div><dt>应收金额</dt><dd class="mono">¥${formatCents(exc.receivableCents)}</dd></div>
        <div><dt>实收金额</dt><dd class="mono">¥${formatCents(exc.receivedCents)}</dd></div>
        <div><dt>差额（实收-应收）</dt><dd class="mono">¥${formatCents(exc.diffCents, { showSign: true })}</dd></div>
        <div><dt>关联已核销流水</dt><dd class="mono">${escapeHtml(exc.relatedFlowId || '无')}</dd></div>
      </dl>
      <div class="detail-block">
        <strong>原始银行摘要</strong>
        <p class="mono">${escapeHtml(exc.rawSummary || '（无原始摘要）')}</p>
      </div>
      <div class="detail-block">
        <strong>建议归因与核查动作</strong>
        <p>${escapeHtml(exc.explanation)}</p>
      </div>
    `;
    detailDialog.showModal();
  }

  function renderResults() {
    const res = state.result;
    if (!res) {
      resultsArea.innerHTML = `<div class="empty-state">点击上方「加载 60+60 笔内置账表」或上传自己的 CSV / XLSX 双表开始对账。</div>`;
      return;
    }

    const s = res.summary;
    const balanceOk = s.balanceCheckErrorCents === 0;
    const excTypes = ['ALL', ...Object.keys(s.exceptionTypeCounts)];
    const matchTypes = ['ALL', ...Object.keys(s.matchTypeCounts)];

    const filteredExc =
      state.excFilter === 'ALL'
        ? res.exceptions
        : res.exceptions.filter((e) => e.exceptionType === state.excFilter);

    const filteredMatches = res.matches.filter((m) => {
      if (state.matchFilter !== 'ALL' && m.matchType !== state.matchFilter) return false;
      if (state.onlyCrossMonth && !m.isCrossMonth) return false;
      return true;
    });

    const combinedMatches = res.matches.filter((m) => m.matchType === MATCH_COMBINED);
    const combinedOrdersCount = combinedMatches.reduce((sum, m) => sum + m.orderIds.length, 0);
    const parityNoteHtml =
      combinedMatches.length > 0 && s.matchedOrderCount !== s.matchedFlowCount
        ? `<p class="wb-parity-note">注：含 ${combinedMatches.length} 笔合并付款覆盖 ${combinedOrdersCount} 笔订单，故 ${s.matchedFlowCount} 条核销明细对应 ${s.matchedOrderCount} 笔订单</p>`
        : '';

    const excRowsHtml = filteredExc
      .map((exc, idx) => {
        const isHigh = exc.exceptionType === EXC_CANCELLED_PAID;
        return `
          <tr class="${isHigh ? 'row-danger' : ''}">
            <th scope="row" data-label="异常类型">
              <span class="chip ${isHigh ? 'chip-danger' : 'chip-warn'}">${escapeHtml(exc.exceptionType)}</span>
            </th>
            <td data-label="客户名/对方户名">${escapeHtml(exc.customerName)}</td>
            <td data-label="差额" class="num mono">
              <span class="diff-cell-stack">
                <span>${formatCents(exc.diffCents, { showSign: true })}</span>
                ${isHigh ? `<span class="diff-sub-note" title="已取消订单仍实收 ¥${formatCents(exc.receivedCents)}">已取消仍实收</span>` : ''}
              </span>
            </td>
            <td data-label="置信度">
              <span class="chip ${exc.confidence === '高' ? 'chip-conf-high' : 'chip-conf-mid'}">${escapeHtml(exc.confidence || '中')}</span>
            </td>
            <td data-label="AI建议归因" class="col-explain">${escapeHtml(exc.explanation)}</td>
            <td data-label="行号溯源" class="num">
              <button type="button" class="link-btn" data-exc-idx="${idx}">查看详情</button>
            </td>
          </tr>
        `;
      })
      .join('');

    const matchRowsHtml = filteredMatches
      .map(
        (m) => `
          <tr>
            <th scope="row" data-label="核销类型">
              <span>${escapeHtml(m.matchType)}</span>
              ${m.isCrossMonth ? '<span class="chip chip-blue">跨月到账</span>' : ''}
            </th>
            <td data-label="订单号" class="mono">${escapeHtml(m.orderIdDisplay)}</td>
            <td data-label="流水号" class="mono">${escapeHtml(m.flowId)}</td>
            <td data-label="客户名">${escapeHtml(m.customerName)}</td>
            <td data-label="实收金额" class="num mono">${formatCents(m.receivedCents)}</td>
            <td data-label="差额" class="num mono">${formatCents(m.diffCents, { showSign: true })}</td>
            <td data-label="原始行号" class="mono">${escapeHtml(m.orderSourceRows)} / ${escapeHtml(m.flowSourceRow)}</td>
          </tr>
        `
      )
      .join('');

    resultsArea.innerHTML = `
      <div class="wb-source-line">
        <span>当前数据源：<strong>${escapeHtml(state.sourceLabel)}</strong></span>
        <span class="chip chip-neutral mono">MODE · ${escapeHtml(res.aiModeLabel)}</span>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label mono">ORDERS / FLOWS</div>
          <div class="kpi-value mono">${s.totalOrders} / ${s.totalFlows}</div>
          <div class="kpi-micro" aria-hidden="true"><span style="width:100%"></span></div>
          <div class="kpi-sub">已核销订单 ${s.matchedOrderCount} 笔</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label mono">AUTO MATCH RATE</div>
          <div class="kpi-value mono">${s.autoMatchRatePct}%</div>
          <div class="kpi-micro" aria-hidden="true"><span style="width:${Math.min(100, Number(s.autoMatchRatePct))}%; background:#1e6b3a"></span></div>
          <div class="kpi-sub">含跨月到账 ${s.crossMonthCount} 笔</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label mono">EXCEPTIONS</div>
          <div class="kpi-value mono ${s.exceptionCount > 0 ? 'text-danger' : 'text-ok'}">${s.exceptionCount} 笔</div>
          <div class="kpi-micro" aria-hidden="true"><span style="width:${Math.min(100, s.totalOrders ? (s.exceptionCount / s.totalOrders) * 100 : 0)}%; background:#b42318"></span></div>
          <div class="kpi-sub">高风险拦截已锁定</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label mono">RISK EXPOSURE</div>
          <div class="kpi-value mono">¥${formatCents(s.exceptionRiskAmountCents)}</div>
          <div class="kpi-micro" aria-hidden="true"><span style="width:42%; background:#c88a2b"></span></div>
          <div class="kpi-sub">100% 整数分核算</div>
        </div>
      </div>

      ${parityNoteHtml}

      <div class="balance-strip ${balanceOk ? 'balance-ok' : 'balance-fail'}">
        <div class="balance-title">
          ${balanceOk ? ICONS.checkCircle : ICONS.alertTriangle}
          <strong>${balanceOk ? '试算平衡校验通过（误差 0.00 元）' : `试算平衡异常（误差 ${formatCents(s.balanceCheckErrorCents)} 元）`}</strong>
        </div>
        <div class="balance-nums mono">
          <span>应收 ¥${formatCents(s.totalReceivableCents)}</span>
          <span>实收 ¥${formatCents(s.totalReceivedCents)}</span>
          <span>净差 ¥${formatCents(s.netDiffCents, { showSign: true })}</span>
        </div>
      </div>

      <div class="tabs-shell">
        <div class="tablist" role="tablist" aria-label="对账结果视图">
          <button type="button" role="tab" id="tab-exceptions" aria-selected="${state.activeTab === 'exceptions'}" tabindex="${state.activeTab === 'exceptions' ? '0' : '-1'}" data-tab="exceptions">
            异常清单（${s.exceptionCount}）
          </button>
          <button type="button" role="tab" id="tab-matches" aria-selected="${state.activeTab === 'matches'}" tabindex="${state.activeTab === 'matches' ? '0' : '-1'}" data-tab="matches">
            核销明细（${s.matchedFlowCount}）
          </button>
          <button type="button" role="tab" id="tab-export" aria-selected="${state.activeTab === 'export'}" tabindex="${state.activeTab === 'export' ? '0' : '-1'}" data-tab="export">
            导出报告
          </button>
        </div>

        <div role="tabpanel" aria-labelledby="tab-exceptions" ${state.activeTab === 'exceptions' ? '' : 'hidden'}>
          <div class="panel-inner">
            <div class="filter-bar">
              <label>
                <span>筛选异常类型：</span>
                <select id="excFilterSelect">
                  ${excTypes
                    .map(
                      (t) =>
                        `<option value="${escapeHtml(t)}" ${t === state.excFilter ? 'selected' : ''}>${
                          t === 'ALL' ? `全部异常（${s.exceptionCount}）` : `${escapeHtml(t)}（${s.exceptionTypeCounts[t]}）`
                        }</option>`
                    )
                    .join('')}
                </select>
              </label>
            </div>
            <div class="table-wrapper" tabindex="0" role="region" aria-labelledby="excTableCaption">
              <table class="data-table">
                <caption id="excTableCaption" class="sr-only">待人工核查异常明细</caption>
                <thead>
                  <tr>
                    <th>异常类型</th>
                    <th>客户名 / 对方户名</th>
                    <th class="num">差额（元）</th>
                    <th>置信度</th>
                    <th>AI 建议归因</th>
                    <th class="num">操作</th>
                  </tr>
                </thead>
                <tbody>
                  ${excRowsHtml || '<tr><td colspan="6" class="empty-cell">当前筛选下无异常记录</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div role="tabpanel" aria-labelledby="tab-matches" ${state.activeTab === 'matches' ? '' : 'hidden'}>
          <div class="panel-inner">
            <div class="filter-bar">
              <label>
                <span>筛选核销类型：</span>
                <select id="matchFilterSelect">
                  ${matchTypes
                    .map(
                      (t) =>
                        `<option value="${escapeHtml(t)}" ${t === state.matchFilter ? 'selected' : ''}>${
                          t === 'ALL' ? `全部类型（${s.matchedFlowCount}）` : `${escapeHtml(t)}（${s.matchTypeCounts[t]}）`
                        }</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="checkbox-pill">
                <input type="checkbox" id="crossMonthOnly" ${state.onlyCrossMonth ? 'checked' : ''} />
                <span>仅看跨月到账（${s.crossMonthCount} 笔）</span>
              </label>
            </div>
            <div class="table-wrapper" tabindex="0" role="region" aria-labelledby="matchTableCaption">
              <table class="data-table">
                <caption id="matchTableCaption" class="sr-only">已锁定核销成功明细</caption>
                <thead>
                  <tr>
                    <th>核销类型</th>
                    <th>订单号</th>
                    <th>流水号</th>
                    <th>客户名</th>
                    <th class="num">实收金额</th>
                    <th class="num">差额</th>
                    <th>原始行号（单/流）</th>
                  </tr>
                </thead>
                <tbody>
                  ${matchRowsHtml || '<tr><td colspan="7" class="empty-cell">当前筛选下无核销记录</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div role="tabpanel" aria-labelledby="tab-export" ${state.activeTab === 'export' ? '' : 'hidden'}>
          <div class="panel-inner export-panel">
            <div class="export-meta">
              <h3 class="serif-sub">带完整审计线索的 3-Sheet Excel 对账报告</h3>
              <p>在你的浏览器本地即时生成 <code>.xlsx</code> 文件（按需懒加载 Excel 引擎，不经过任何后端服务器）：</p>
              <ul class="clean-list">
                <li><strong>Sheet 1 · 对账汇总</strong>：参数、核心指标、试算平衡绿牌结论、分类风险统计；</li>
                <li><strong>Sheet 2 · 异常明细</strong>：15 列含原始行号溯源、AI 建议归因、置信度与空白预留“人工复核确认”列（高风险整行浅红高亮）；</li>
                <li><strong>Sheet 3 · 核销成功明细</strong>：14 列含“跨月到账”浅蓝高亮与自动筛选。</li>
              </ul>
            </div>
            <button type="button" class="btn btn-primary btn-lg" id="exportExcelBtn">
              ${ICONS.table}
              <span>一键下载 Excel 对账报告 (.xlsx)</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const tabs = [...resultsArea.querySelectorAll('[role="tab"]')];
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        state.activeTab = tab.dataset.tab;
        renderResults();
        resultsArea.querySelector(`[data-tab="${state.activeTab}"]`)?.focus();
      });
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
          state.activeTab = tabs[nextIdx].dataset.tab;
          renderResults();
          resultsArea.querySelector(`[data-tab="${state.activeTab}"]`)?.focus();
        }
      });
    });

    resultsArea.querySelector('#excFilterSelect')?.addEventListener('change', (e) => {
      state.excFilter = e.target.value;
      renderResults();
    });
    resultsArea.querySelector('#matchFilterSelect')?.addEventListener('change', (e) => {
      state.matchFilter = e.target.value;
      renderResults();
    });
    resultsArea.querySelector('#crossMonthOnly')?.addEventListener('change', (e) => {
      state.onlyCrossMonth = e.target.checked;
      renderResults();
    });

    resultsArea.querySelectorAll('[data-exc-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exc = filteredExc[Number(btn.dataset.excIdx)];
        if (exc) openExceptionDetail(exc);
      });
    });

    resultsArea.querySelector('#exportExcelBtn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const originHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span>正在生成 Excel 文件…</span>';
      try {
        await downloadExcelReport(state.result);
      } catch (err) {
        state.errorText = `导出失败：${err?.message || String(err)}`;
        renderStatus();
      } finally {
        btn.disabled = false;
        btn.innerHTML = originHtml;
      }
    });
  }

  loadSampleBtn.addEventListener('click', loadBuiltInSample);

  simFailBtn.addEventListener('click', async () => {
    if (!state.result) {
      await loadBuiltInSample();
    }
    state.aiConfig.simulateFailure = !state.aiConfig.simulateFailure;
    simFailBtn.classList.toggle('btn-active', state.aiConfig.simulateFailure);
    await runReconciliation();
  });

  openAiBtn.addEventListener('click', () => {
    aiConfigDialog.querySelector('#aiEnabledToggle').checked = state.aiConfig.enabled;
    aiConfigDialog.querySelector('#aiProviderSelect').value = state.aiConfig.provider;
    aiConfigDialog.querySelector('#aiBaseUrlInput').value = state.aiConfig.baseUrl;
    aiConfigDialog.querySelector('#aiModelInput').value = state.aiConfig.model;
    aiConfigDialog.querySelector('#aiKeyInput').value = state.aiConfig.apiKey;
    aiConfigDialog.showModal();
  });

  aiConfigDialog.addEventListener('close', async () => {
    const action = aiConfigDialog.returnValue;
    aiConfigDialog.returnValue = '';
    if (action !== 'save') return;

    state.aiConfig.enabled = aiConfigDialog.querySelector('#aiEnabledToggle').checked;
    state.aiConfig.simulateFailure = false;
    simFailBtn.classList.remove('btn-active');
    state.aiConfig.provider = aiConfigDialog.querySelector('#aiProviderSelect').value;
    state.aiConfig.baseUrl = aiConfigDialog.querySelector('#aiBaseUrlInput').value.trim();
    state.aiConfig.model = aiConfigDialog.querySelector('#aiModelInput').value.trim();
    state.aiConfig.apiKey = aiConfigDialog.querySelector('#aiKeyInput').value.trim();
    await runReconciliation();
  });

  ordersFileInput.addEventListener('change', (e) => {
    pendingOrdersFile = e.target.files?.[0] || null;
    handleCustomFiles();
  });
  flowsFileInput.addEventListener('change', (e) => {
    pendingFlowsFile = e.target.files?.[0] || null;
    handleCustomFiles();
  });

  function syncParamLabels() {
    paramWindowVal.textContent = `±${state.config.dateWindowDays} 天`;
    paramFeeMinVal.textContent = `${(state.config.feeRateMinBps / 100).toFixed(1)}%`;
    paramFeeMaxVal.textContent = `${(state.config.feeRateMaxBps / 100).toFixed(1)}%`;
  }

  paramWindow.addEventListener('input', (e) => {
    state.config.dateWindowDays = Number(e.target.value);
    syncParamLabels();
    runReconciliation();
  });
  paramFeeMin.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.config.feeRateMinBps = Math.min(val, state.config.feeRateMaxBps);
    syncParamLabels();
    runReconciliation();
  });
  paramFeeMax.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.config.feeRateMaxBps = Math.max(val, state.config.feeRateMinBps);
    syncParamLabels();
    runReconciliation();
  });

  loadBuiltInSample();

  return {
    openExceptionDetail,
    focusMatch(match) {
      if (!state.result) return;
      state.activeTab = 'matches';
      if (match?.isCrossMonth) {
        state.onlyCrossMonth = true;
        state.matchFilter = 'ALL';
      } else {
        state.onlyCrossMonth = false;
        state.matchFilter = match?.matchType || 'ALL';
      }
      renderResults();
      document.getElementById('workbench')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
}
