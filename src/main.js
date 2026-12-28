/**
 * 应用主入口：装配暖灰纸面 Hero 拓扑图、深曜石工作台、四大项目陈列室与评测档案。
 */

import { PROFILE } from './config/profile.js';
import { escapeHtml } from './ui/escape.js';
import { initEvalView } from './ui/evalView.js';
import { ICONS } from './ui/icons.js';
import { renderBadCases, renderProjectsSection } from './ui/projectsView.js';
import { initHeroTopology } from './ui/topology.js';
import { initWorkbench } from './ui/workbench.js';

function initHeroAndFooter() {
  document.querySelector('#brandName').textContent = PROFILE.name;
  document.querySelector('#heroTitle').textContent = PROFILE.name;
  document.querySelector('#heroBadge').textContent = PROFILE.availabilityBadge;
  document.querySelector('#heroHeadline').textContent = PROFILE.roleHeadline;
  document.querySelector('#heroSummary').textContent = PROFILE.heroSummary;
  document.querySelector('#heroTargetRole').textContent = `${PROFILE.targetCity} · ${PROFILE.targetRoles}`;

  const metricsEl = document.querySelector('#heroMetrics');
  metricsEl.innerHTML = PROFILE.heroMetrics
    .map(
      (m) => `
        <div class="hero-metric">
          <div class="hm-num mono">${escapeHtml(m.value)}<span>${escapeHtml(m.unit)}</span></div>
          <div class="hm-label">${escapeHtml(m.label)}</div>
          <div class="hm-note">${escapeHtml(m.note)}</div>
        </div>
      `
    )
    .join('');

  const emailPart =
    PROFILE.emailConfigured && PROFILE.emailValue
      ? `<span class="footer-sep" aria-hidden="true">|</span><span>求职邮箱：<a href="mailto:${escapeHtml(PROFILE.emailValue)}">${escapeHtml(PROFILE.emailValue)}</a></span>`
      : '';

  document.querySelector('#footerContact').innerHTML = `
    <div class="footer-links">
      <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer">
        GitHub · ${escapeHtml(PROFILE.githubHandle)} ${ICONS.externalLink}
      </a>
      ${emailPart}
    </div>
    <p class="footer-privacy">
      隐私与安全声明：本页财务对账引擎 100% 在你的浏览器本地运行，上传的 CSV/XLSX 不会离开你的设备；可选填写的 API Key 仅存当前内存，关闭页面即清除。
    </p>
  `;
}

function setupDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;

  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) dialog.close();
    });
  }
}

initHeroAndFooter();
renderProjectsSection(document.querySelector('#projectsContainer'));
renderBadCases(document.querySelector('#badCasesContainer'));

const evalController = initEvalView(document.querySelector('#evalContainer'));

let workbenchController = null;
const topologyController = initHeroTopology({
  container: document.querySelector('#heroVisual'),
  onSelectException: (exc) => workbenchController?.openExceptionDetail(exc),
  onSelectMatch: (match) => workbenchController?.focusMatch(match)
});

workbenchController = initWorkbench({
  container: document.querySelector('#workbenchContainer'),
  aiConfigDialog: document.querySelector('#aiConfigDialog'),
  detailDialog: document.querySelector('#detailDialog'),
  onSampleBytesLoaded: (bytes) => evalController.updateSampleBytes(bytes),
  onResultUpdated: (result) => topologyController.update(result)
});

const providerSelect = document.querySelector('#aiProviderSelect');
const baseUrlRow = document.querySelector('#openaiBaseUrlRow');
const modelInput = document.querySelector('#aiModelInput');
providerSelect?.addEventListener('change', () => {
  const isOpenAI = providerSelect.value === 'openai';
  baseUrlRow.hidden = !isOpenAI;
  if (isOpenAI && modelInput.value === 'gemini-3.6-flash') {
    modelInput.value = 'gpt-4o-mini';
  } else if (!isOpenAI && modelInput.value === 'gpt-4o-mini') {
    modelInput.value = 'gemini-3.6-flash';
  }
});

document.querySelectorAll('[data-close-dialog]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-close-dialog');
    document.getElementById(id)?.close('cancel');
  });
});

setupDialogLightDismissFallback();
