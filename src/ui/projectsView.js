/**
 * 板块二：Antimetal 风格双栏交互式项目陈列室 + 蓝图 Bad Case 卡片网格。
 * 左侧：4 张带直角角标的堆叠选择卡（一屏尽览 4 个真实项目）
 * 右侧：深曜石暗色画布实时展示所选项目的白盒 SVG 架构图、痛点/抉择与量化指标
 */

import { ALL_PROJECTS, BAD_CASES } from '../data/projects.js';
import { renderArchitectureDiagram, renderBadCaseBlueprint } from './diagrams.js';
import { escapeHtml } from './escape.js';
import { ICONS } from './icons.js';

function renderInspector(project) {
  const linksHtml = project.links
    .map((l) => {
      const attrs = l.external ? 'target="_blank" rel="noopener noreferrer"' : '';
      return `<a class="btn ${l.primary ? 'btn-light' : 'btn-dark-ghost'}" href="${escapeHtml(l.href)}" ${attrs}>
        <span>${escapeHtml(l.label)}</span>
        ${l.external ? ICONS.externalLink : ''}
      </a>`;
    })
    .join('');

  return `
    <div class="inspector-inner">
      <div class="inspector-head">
        <div class="inspector-title-group">
          <span class="mono-eyebrow mono-eyebrow-dark">${escapeHtml(project.codeTag)}</span>
          <h3 class="serif-sub">${escapeHtml(project.title)}</h3>
          <p class="inspector-sub">${escapeHtml(project.subtitle)}</p>
        </div>
        ${linksHtml ? `<div class="inspector-links">${linksHtml}</div>` : ''}
      </div>

      <div class="diagram-box-dark" role="figure" aria-label="${escapeHtml(project.title)}白盒架构图">
        ${renderArchitectureDiagram(project.id)}
      </div>

      <div class="inspector-two-col">
        <div>
          <h4 class="mono-label-dark">PROBLEM · 真实痛点</h4>
          <p>${escapeHtml(project.problem)}</p>
        </div>
        <div>
          <h4 class="mono-label-dark">ARCHITECTURE · 工程抉择</h4>
          <p>${escapeHtml(project.architectureNote)}</p>
        </div>
      </div>

      <ul class="inspector-highlights">
        ${project.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
      </ul>

      <div class="inspector-metrics">
        ${project.metrics
          .map(
            (m) => `
              <div class="im-cell">
                <span class="im-val mono">${escapeHtml(m.value)}</span>
                <span class="im-lab">${escapeHtml(m.label)}</span>
              </div>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

export function renderProjectsSection(container) {
  let activeId = ALL_PROJECTS[0].id;

  container.innerHTML = `
    <div class="projects-showcase">
      <div class="project-selector-list" role="group" aria-label="选择要查看的项目架构">
        ${ALL_PROJECTS.map(
          (p) => `
            <button
              type="button"
              class="selector-card bracket-frame ${p.id === activeId ? 'is-active' : ''}"
              data-project-id="${escapeHtml(p.id)}"
              aria-pressed="${p.id === activeId ? 'true' : 'false'}"
            >
              <span class="sc-tag mono">${escapeHtml(p.codeTag)}</span>
              <span class="sc-title serif-sub">${escapeHtml(p.title)}</span>
              <span class="sc-desc">${escapeHtml(p.shortSummary)}</span>
            </button>
          `
        ).join('')}
      </div>
      <article class="project-inspector" id="projectInspector" aria-live="polite"></article>
    </div>
  `;

  const inspectorEl = container.querySelector('#projectInspector');
  const buttons = [...container.querySelectorAll('.selector-card')];

  function selectProject(id) {
    activeId = id;
    const project = ALL_PROJECTS.find((p) => p.id === id) || ALL_PROJECTS[0];
    inspectorEl.innerHTML = renderInspector(project);
    buttons.forEach((btn) => {
      const isSelected = btn.dataset.projectId === id;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => selectProject(btn.dataset.projectId));
  });

  selectProject(activeId);
}

export function renderBadCases(container) {
  container.innerHTML = BAD_CASES.map(
    (bc) => `
      <article class="badcase-card bracket-frame">
        <div class="bc-blueprint">
          ${renderBadCaseBlueprint(bc.blueprintType)}
        </div>
        <div class="bc-body">
          <div class="bc-meta mono">
            <span>FIELD NOTE · ${escapeHtml(bc.id)}</span>
            <span>${escapeHtml(bc.project)}</span>
          </div>
          <h4 class="serif-sub">${escapeHtml(bc.title)}</h4>
          <dl class="bc-list">
            <div><dt>现象</dt><dd>${escapeHtml(bc.symptom)}</dd></div>
            <div><dt>根因</dt><dd>${escapeHtml(bc.rootCause)}</dd></div>
            <div><dt>修复</dt><dd>${escapeHtml(bc.fix)}</dd></div>
            <div><dt>防呆</dt><dd>${escapeHtml(bc.guardrail)}</dd></div>
          </dl>
        </div>
      </article>
    `
  ).join('');
}
