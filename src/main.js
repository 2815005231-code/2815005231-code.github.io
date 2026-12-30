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

  const githubPart =
    PROFILE.githubUrl && PROFILE.githubHandle
      ? `
        <a href="${escapeHtml(PROFILE.githubUrl)}" target="_blank" rel="noopener noreferrer">
          GitHub · ${escapeHtml(PROFILE.githubHandle)} ${ICONS.externalLink}
        </a>
      `
      : '';

  const emailPart =
    PROFILE.emailConfigured && PROFILE.emailValue
      ? `
        <span class="footer-email-group">
          <span>求职邮箱：<a id="footerEmailLink" href="mailto:${escapeHtml(PROFILE.emailValue)}">${escapeHtml(PROFILE.emailValue)}</a></span>
          <button type="button" class="footer-copy-btn" id="copyEmailBtn" data-copy-text="${escapeHtml(PROFILE.emailValue)}">
            <span class="copy-btn-icon">${ICONS.copy}</span>
            <span class="copy-btn-label">复制邮箱</span>
          </button>
          <span class="sr-only" id="copyEmailStatus" role="status" aria-live="polite"></span>
        </span>
      `
      : '';

  const footerLinkItems = [githubPart, emailPart].filter(Boolean);
  const footerLinksHtml = footerLinkItems.length
    ? `<div class="footer-links">${footerLinkItems.join('<span class="footer-sep" aria-hidden="true">|</span>')}</div>`
    : '';

  document.querySelector('#footerContact').innerHTML = `
    ${footerLinksHtml}
    <p class="footer-privacy">
      隐私与安全声明：本页财务对账引擎 100% 在你的浏览器本地运行，上传的 CSV/XLSX 不会离开你的设备；可选填写的 API Key 仅存当前内存，关闭页面即清除。
    </p>
  `;

  setupCopyEmailButton();
}

function legacyCopyText(text) {
  const previousFocus = document.activeElement;
  const field = Object.assign(document.createElement('textarea'), { value: text });
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

function setupCopyEmailButton() {
  const btn = document.querySelector('#copyEmailBtn');
  const statusEl = document.querySelector('#copyEmailStatus');
  if (!btn || !statusEl) return;

  const iconEl = btn.querySelector('.copy-btn-icon');
  const labelEl = btn.querySelector('.copy-btn-label');
  let copyTimer = null;
  let lastMessage = '';

  const showFeedback = (ok) => {
    clearTimeout(copyTimer);
    delete btn.dataset.copied;
    delete btn.dataset.failed;
    let message = ok ? '已复制' : '复制失败';
    if (message === lastMessage) message += '\u00A0';
    lastMessage = message;

    btn.dataset[ok ? 'copied' : 'failed'] = '';
    iconEl.innerHTML = ok ? ICONS.check : ICONS.copy;
    labelEl.textContent = ok ? '已复制' : '复制失败';
    statusEl.textContent = '';
    requestAnimationFrame(() => {
      statusEl.textContent = message;
    });

    copyTimer = setTimeout(() => {
      delete btn.dataset.copied;
      delete btn.dataset.failed;
      iconEl.innerHTML = ICONS.copy;
      labelEl.textContent = '复制邮箱';
      statusEl.textContent = '';
    }, 2000);
  };

  btn.addEventListener('click', async () => {
    const text = btn.getAttribute('data-copy-text') || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showFeedback(true);
    } catch {
      showFeedback(legacyCopyText(text));
    }
  });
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
