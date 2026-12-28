/**
 * 板块三：10 组边界压力评测台（Antimetal × Saturn 极简细横线表格）。
 */

import { runEvalSuite } from '../core/evalSuite.js';
import { escapeHtml } from './escape.js';
import { ICONS } from './icons.js';

export function initEvalView(container) {
  let latestSampleBytes = null;

  container.innerHTML = `
    <div class="eval-shell bracket-frame">
      <div class="eval-head">
        <div>
          <span class="mono-eyebrow">EVAL SUITE · 10 DETERMINISTIC ASSERTIONS</span>
          <h3 class="serif-sub">10 组财务边界压力评测台</h3>
          <p>拒绝“凭感觉说 AI 变好了”——每条关键规则与降级链路均固化为可现场复验的自动化断言。</p>
        </div>
        <button type="button" class="btn btn-primary" id="runEvalBtn">
          ${ICONS.play}
          <span>一键现场重跑 10 组评测</span>
        </button>
      </div>

      <div id="evalSummaryStrip" class="eval-summary"></div>

      <div class="token-bar-card">
        <div class="token-bar-head">
          <strong>成本控制实证 · 规则前置过滤 vs 全量送入大模型</strong>
          <span class="mono text-ok">估算节省 91.7% Token</span>
        </div>
        <div class="token-compare">
          <div class="tc-row">
            <span class="tc-label">全量 60 笔进 AI</span>
            <div class="tc-track"><div class="tc-fill tc-full" style="width: 100%;"></div></div>
            <span class="tc-num mono">60 笔（100%）</span>
          </div>
          <div class="tc-row">
            <span class="tc-label">规则层后仅异常进 AI</span>
            <div class="tc-track"><div class="tc-fill tc-saved" style="width: 8.3%;"></div></div>
            <span class="tc-num mono">5 笔（8.3%）</span>
          </div>
        </div>
      </div>

      <div class="table-wrapper" tabindex="0" role="region" aria-labelledby="evalTableCaption">
        <table class="data-table">
          <caption id="evalTableCaption" class="sr-only">10 组财务边界压力评测结果</caption>
          <thead>
            <tr>
              <th>用例</th>
              <th>维度</th>
              <th>测试场景与断言结果</th>
              <th>状态</th>
              <th class="num">耗时</th>
            </tr>
          </thead>
          <tbody id="evalTableBody"></tbody>
        </table>
      </div>
    </div>
  `;

  const runBtn = container.querySelector('#runEvalBtn');
  const summaryEl = container.querySelector('#evalSummaryStrip');
  const tbodyEl = container.querySelector('#evalTableBody');

  async function execute() {
    runBtn.disabled = true;
    const report = await runEvalSuite(latestSampleBytes || {});
    runBtn.disabled = false;

    summaryEl.innerHTML = `
      <div class="eval-stat">
        <span class="es-value mono ${report.allPassed ? 'text-ok' : 'text-danger'}">${report.passedCount} / ${report.total}</span>
        <span class="es-label">${report.allPassed ? '全部断言通过' : '存在未通过用例'}</span>
      </div>
      <div class="eval-stat">
        <span class="es-value mono">${report.totalDurationMs} ms</span>
        <span class="es-label">浏览器端全量耗时</span>
      </div>
      <div class="eval-stat">
        <span class="es-value mono">${report.tokenSavingsPct}%</span>
        <span class="es-label">规则前置过滤省流</span>
      </div>
    `;

    tbodyEl.innerHTML = report.cases
      .map(
        (c) => `
          <tr>
            <th scope="row" data-label="用例" class="mono">${escapeHtml(c.id)}</th>
            <td data-label="维度"><span class="chip chip-neutral">${escapeHtml(c.category)}</span></td>
            <td data-label="测试场景">
              <strong>${escapeHtml(c.name)}</strong>
              <div class="eval-detail">${escapeHtml(c.assertionDetail)}</div>
            </td>
            <td data-label="状态">
              <span class="chip ${c.passed ? 'chip-ok' : 'chip-danger'}">${c.passed ? 'PASS' : 'FAIL'}</span>
            </td>
            <td data-label="耗时" class="num mono">${c.durationMs} ms</td>
          </tr>
        `
      )
      .join('');
  }

  runBtn.addEventListener('click', execute);
  execute();

  return {
    updateSampleBytes(bytes) {
      latestSampleBytes = bytes;
      execute();
    }
  };
}
