import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const rootEl = document.getElementById('app');
const isCliStandalone = Boolean(window.__VISUAL_REPLY_CLI__);

let state = {
  mode: 'empty',
  data: null,
  selectedIndex: 0,
  stepIndex: 0,
  note: '',
  submittedText: '',
  canMessageHost: isCliStandalone,
  canUpdateContext: false,
};

let mcpApp = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizePayload(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.mode && raw.data) return raw;
  if (Array.isArray(raw.options)) return { mode: 'ask_choice', data: raw };
  if (Array.isArray(raw.steps)) return { mode: 'explain_flow', data: raw };
  if (raw.left && raw.right) return { mode: 'compare_diff', data: raw };
  return null;
}

async function sendSelectionToAgent(label, summaryText, structuredChoice) {
  if (isCliStandalone) {
    try {
      const res = await fetch('/api/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          choice: label,
          note: state.note.trim(),
          text: summaryText,
          structured: structuredChoice,
        }),
      });
      if (res.ok) {
        state.submittedText = `Sent "${label}" to CLI agent — you can close this tab.`;
        render();
      }
    } catch (err) {
      state.submittedText = `Error sending to CLI: ${err.message}`;
      render();
    }
    return;
  }

  if (!mcpApp) return;

  try {
    if (state.canMessageHost) {
      await mcpApp.sendMessage({
        role: 'user',
        content: [{ type: 'text', text: summaryText }],
      });
      state.submittedText = `✓ Sent "${label}" to conversation`;
    } else if (state.canUpdateContext) {
      await mcpApp.updateModelContext({
        content: [{ type: 'text', text: summaryText }],
      });
      state.submittedText = `✓ Attached "${label}" to your next message`;
    } else {
      await navigator.clipboard?.writeText(summaryText);
      state.submittedText = `✓ Copied "${label}" to clipboard`;
    }
  } catch (err) {
    state.submittedText = `✓ Selected "${label}" (${err?.message || 'ready'})`;
  }
  render();
}

function renderAskChoice(d) {
  const options = Array.isArray(d.options) ? d.options : [];
  if (!options.length) {
    rootEl.innerHTML = `<div class="vr-empty">No options provided yet…</div>`;
    return;
  }
  if (state.selectedIndex >= options.length) state.selectedIndex = 0;
  const opt = options[state.selectedIndex];
  const optKey = opt.id || String.fromCharCode(65 + state.selectedIndex);

  const tabsHtml = options
    .map((o, idx) => {
      const key = o.id || String.fromCharCode(65 + idx);
      const active = idx === state.selectedIndex ? 'active' : '';
      const rec = o.recommended ? ' ★' : '';
      return `<button type="button" class="vr-tab ${active}" data-opt-idx="${idx}">
        <span>${esc(key)} · ${esc(o.title || `Option ${key}`)}${rec}</span>
      </button>`;
    })
    .join('');

  const pros = (Array.isArray(opt.pros) ? opt.pros : [])
    .map((p) => `<li class="vr-pro">✓ ${esc(p)}</li>`)
    .join('');
  const cons = (Array.isArray(opt.cons) ? opt.cons : [])
    .map((c) => `<li class="vr-con">! ${esc(c)}</li>`)
    .join('');
  const risk = opt.risk ? `<li class="vr-risk">⚠ ${esc(opt.risk)}</li>` : '';

  rootEl.innerHTML = `
    <div class="vr-header">
      <div class="vr-title-row">
        <h2 class="vr-title">${esc(d.question || 'Choose an option')}</h2>
        ${d.recommendation ? `<span class="vr-badge rec">★ ${esc(d.recommendation)}</span>` : ''}
      </div>
      ${d.context ? `<p class="vr-subtitle">${esc(d.context)}</p>` : ''}
    </div>

    <div class="vr-tabs" role="tablist">${tabsHtml}</div>

    <div class="vr-grid two-col">
      <div class="vr-card ${opt.recommended ? 'highlight' : ''}">
        <div class="vr-card-title">
          <span>${esc(optKey)} — ${esc(opt.title || '')}</span>
          ${opt.recommended ? `<span class="vr-badge rec">Recommended</span>` : ''}
        </div>
        ${opt.summary ? `<p class="vr-desc">${esc(opt.summary)}</p>` : ''}
        ${opt.preview ? `<pre class="vr-code">${esc(opt.preview)}</pre>` : ''}
      </div>

      <div class="vr-card">
        <div class="vr-card-title"><span>Trade-offs & Impact</span></div>
        <ul class="vr-list">
          ${pros || '<li class="vr-desc">Select an option to inspect trade-offs</li>'}
          ${cons}
          ${risk}
        </ul>
      </div>
    </div>

    <div class="vr-actions">
      <input id="vr-note" class="vr-input" type="text" placeholder="Optional note or constraint…" value="${esc(state.note)}" />
      <button id="vr-submit" type="button" class="vr-btn">
        Choose ${esc(optKey)}: ${esc(opt.title || '')}
      </button>
      ${state.submittedText ? `<span class="vr-status">${esc(state.submittedText)}</span>` : ''}
    </div>
  `;

  rootEl.querySelectorAll('[data-opt-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedIndex = Number(btn.getAttribute('data-opt-idx'));
      state.submittedText = '';
      render();
    });
  });

  const noteInput = document.getElementById('vr-note');
  noteInput?.addEventListener('input', (e) => {
    state.note = e.target.value;
  });

  document.getElementById('vr-submit')?.addEventListener('click', () => {
    const notePart = state.note.trim() ? ` — Note: ${state.note.trim()}` : '';
    const msg = `Selected ${optKey} (${opt.title || optKey})${notePart}`;
    sendSelectionToAgent(optKey, msg, { id: optKey, title: opt.title, note: state.note.trim() });
  });
}

function renderExplainFlow(d) {
  const steps = Array.isArray(d.steps) ? d.steps : [];
  if (!steps.length) {
    rootEl.innerHTML = `<div class="vr-empty">Building architecture flow…</div>`;
    return;
  }
  if (state.stepIndex >= steps.length) state.stepIndex = 0;
  const step = steps[state.stepIndex];

  const stepsStrip = steps
    .map((s, idx) => {
      const active = idx === state.stepIndex ? 'active' : '';
      return `<button type="button" class="vr-step-btn ${active}" data-step-idx="${idx}">
        <span class="vr-step-num">STEP ${idx + 1}/${steps.length}</span>
        <span class="vr-step-label">${esc(s.title || `Step ${idx + 1}`)}</span>
      </button>`;
    })
    .join('');

  rootEl.innerHTML = `
    <div class="vr-header">
      <div class="vr-title-row">
        <h2 class="vr-title">${esc(d.title || 'Interactive Flow')}</h2>
        <span class="vr-badge">Step ${state.stepIndex + 1} of ${steps.length}</span>
      </div>
      ${d.summary ? `<p class="vr-subtitle">${esc(d.summary)}</p>` : ''}
    </div>

    <div class="vr-steps">${stepsStrip}</div>

    <div class="vr-card highlight">
      <div class="vr-card-title">
        <span>${state.stepIndex + 1}. ${esc(step.title || '')}</span>
        ${step.tag ? `<span class="vr-badge">${esc(step.tag)}</span>` : ''}
      </div>
      ${step.description ? `<p class="vr-desc">${esc(step.description)}</p>` : ''}
      <div class="vr-kv">
        ${step.input ? `<span class="vr-k">Input</span><span class="vr-v">${esc(step.input)}</span>` : ''}
        ${step.action ? `<span class="vr-k">Action</span><span class="vr-v">${esc(step.action)}</span>` : ''}
        ${step.output ? `<span class="vr-k">Output</span><span class="vr-v">${esc(step.output)}</span>` : ''}
      </div>
      ${step.code ? `<pre class="vr-code">${esc(step.code)}</pre>` : ''}
    </div>

    <div class="vr-actions">
      <button id="vr-prev" type="button" class="vr-btn secondary" ${state.stepIndex === 0 ? 'disabled' : ''}>← Prev</button>
      <button id="vr-next" type="button" class="vr-btn secondary" ${state.stepIndex >= steps.length - 1 ? 'disabled' : ''}>Next →</button>
      <button id="vr-ask-step" type="button" class="vr-btn">Ask about Step ${state.stepIndex + 1}</button>
      ${state.submittedText ? `<span class="vr-status">${esc(state.submittedText)}</span>` : ''}
    </div>
  `;

  rootEl.querySelectorAll('[data-step-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.stepIndex = Number(btn.getAttribute('data-step-idx'));
      state.submittedText = '';
      render();
    });
  });

  document.getElementById('vr-prev')?.addEventListener('click', () => {
    if (state.stepIndex > 0) { state.stepIndex--; render(); }
  });
  document.getElementById('vr-next')?.addEventListener('click', () => {
    if (state.stepIndex < steps.length - 1) { state.stepIndex++; render(); }
  });
  document.getElementById('vr-ask-step')?.addEventListener('click', () => {
    const label = `Step ${state.stepIndex + 1}: ${step.title}`;
    sendSelectionToAgent(label, `Explain more or adjust ${label}`, { step: state.stepIndex + 1, title: step.title });
  });
}

function renderCompareDiff(d) {
  const left = d.left || { title: 'Current / Option A' };
  const right = d.right || { title: 'Proposed / Option B' };

  const renderSide = (side, sideKey, highlight) => {
    const points = (Array.isArray(side.points) ? side.points : [])
      .map((pt) => `<li>• ${esc(pt)}</li>`)
      .join('');
    return `
      <div class="vr-card ${highlight ? 'highlight' : ''}">
        <div class="vr-card-title">
          <span>${esc(side.title || sideKey)}</span>
          ${side.badge ? `<span class="vr-badge ${highlight ? 'rec' : ''}">${esc(side.badge)}</span>` : ''}
        </div>
        ${side.summary ? `<p class="vr-desc">${esc(side.summary)}</p>` : ''}
        ${points ? `<ul class="vr-list">${points}</ul>` : ''}
        ${side.code ? `<pre class="vr-code">${esc(side.code)}</pre>` : ''}
        ${d.selectable !== false ? `<button type="button" class="vr-btn ${highlight ? '' : 'secondary'}" data-pick-side="${esc(side.title || sideKey)}">Choose ${esc(side.title || sideKey)}</button>` : ''}
      </div>
    `;
  };

  rootEl.innerHTML = `
    <div class="vr-header">
      <div class="vr-title-row">
        <h2 class="vr-title">${esc(d.title || 'Visual Comparison')}</h2>
        ${d.verdict ? `<span class="vr-badge rec">${esc(d.verdict)}</span>` : ''}
      </div>
      ${d.summary ? `<p class="vr-subtitle">${esc(d.summary)}</p>` : ''}
    </div>

    <div class="vr-grid equal-col">
      ${renderSide(left, 'Left', false)}
      ${renderSide(right, 'Right', true)}
    </div>
    ${state.submittedText ? `<div class="vr-status">${esc(state.submittedText)}</div>` : ''}
  `;

  rootEl.querySelectorAll('[data-pick-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.getAttribute('data-pick-side');
      sendSelectionToAgent(picked, `Selected: ${picked}`, { picked });
    });
  });
}

function render() {
  if (!state.data) {
    rootEl.innerHTML = `<div class="vr-empty">Waiting for visual data…</div>`;
    return;
  }
  if (state.mode === 'ask_choice') return renderAskChoice(state.data);
  if (state.mode === 'explain_flow') return renderExplainFlow(state.data);
  if (state.mode === 'compare_diff') return renderCompareDiff(state.data);
  rootEl.innerHTML = `<div class="vr-empty">Unsupported visual mode: ${esc(state.mode)}</div>`;
}

function applyPayload(raw) {
  const normalized = normalizePayload(raw);
  if (!normalized) return;
  state.mode = normalized.mode;
  state.data = normalized.data;
  const recIdx = Array.isArray(normalized.data?.options)
    ? normalized.data.options.findIndex((o) => o.recommended)
    : -1;
  state.selectedIndex = recIdx >= 0 ? recIdx : 0;
  state.stepIndex = 0;
  state.submittedText = '';
  render();
}

window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (state.mode === 'ask_choice' && Array.isArray(state.data?.options)) {
    const n = Number(e.key);
    if (n >= 1 && n <= state.data.options.length) {
      state.selectedIndex = n - 1;
      render();
    }
  } else if (state.mode === 'explain_flow' && Array.isArray(state.data?.steps)) {
    if (e.key === 'ArrowRight' && state.stepIndex < state.data.steps.length - 1) {
      state.stepIndex++;
      render();
    } else if (e.key === 'ArrowLeft' && state.stepIndex > 0) {
      state.stepIndex--;
      render();
    }
  }
});

async function boot() {
  if (isCliStandalone) {
    document.body.classList.add('standalone-cli');
    applyPayload(window.__VISUAL_REPLY_PAYLOAD__);
    return;
  }

  mcpApp = new App({ name: 'Visual Reply', version: '0.1.0' }, {});

  mcpApp.ontoolinput = ({ arguments: args }) => {
    if (args) applyPayload(args);
  };

  mcpApp.ontoolresult = (result) => {
    if (result?.structuredContent) {
      applyPayload(result.structuredContent);
    }
  };

  mcpApp.onhostcontextchanged = (ctx) => {
    if (ctx?.theme) applyDocumentTheme(ctx.theme);
    if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  };

  await mcpApp.connect();
  const caps = mcpApp.getHostCapabilities?.() || {};
  state.canMessageHost = Boolean(caps.message);
  state.canUpdateContext = Boolean(caps.updateModelContext);

  const ctx = mcpApp.getHostContext?.();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

boot().catch((err) => {
  rootEl.innerHTML = `<div class="vr-empty">Visual Reply UI ready (${esc(err?.message || 'standalone')})</div>`;
});
