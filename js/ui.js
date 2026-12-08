import { parseIL, splitRungs, PLC } from './engine.js';
import { renderRung, paintRung } from './ladder.js';
import { createPlant } from './plants.js';
import { PROGRAMS, programIL } from './programs.js';
import { STRINGS } from './i18n.js';

const $ = (id) => document.getElementById(id);
const state = {
  lang: localStorage.getItem('plclab-lang') || ((navigator.language || 'en').startsWith('es') ? 'es' : 'en'),
  prog: null, fixed: false, plc: null, plant: null, running: false, speed: 1, held: new Map(),
};
const t = (k) => STRINGS[state.lang][k] || k;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const label = (name) => { const l = state.prog.labels[name]; return l ? (state.lang === 'es' ? l[0] : l[1]) : ''; };
const labelKind = (name) => (state.prog.labels[name] || [])[2] || '';
const title = (x) => (typeof x === 'string' ? x : x[state.lang]);

/* ---------- selector de programa ---------- */
function fillSelect() {
  const sel = $('program');
  const groups = [['idec', t('idec')], ['siemens', t('siemens')]];
  sel.innerHTML = groups.map(([b, name]) => `<optgroup label="${esc(name)}">${PROGRAMS.filter((p) => p.brand === b).map((p) => `<option value="${p.id}">${esc(title(p.title))}</option>`).join('')}</optgroup>`).join('');
  if (state.prog) sel.value = state.prog.id;
}

/* ---------- carga ---------- */
function load(id, { keepFix = false } = {}) {
  stop();
  state.held.clear();
  const p = PROGRAMS.find((x) => x.id === id) || PROGRAMS[0];
  if (!keepFix || state.prog !== p) state.fixed = false;
  state.prog = p;
  const il = parseIL(programIL(p, state.fixed));
  state.plc = new PLC(il);
  document.body.classList.toggle('siemens', p.brand === 'siemens');
  $('codeLink').href = p.brand === 'siemens' ? 'https://github.com/wallerbotics/siemensSTEP7' : 'https://github.com/wallerbotics/plc-ladder';
  $('tabList').hidden = p.brand === 'siemens';
  history.replaceState(null, '', `#${p.id}`);
  renderInfo();
  state.plant = createPlant(p.plant, $('plant'), t);
  if (!state.plant) $('plant').innerHTML = `<p class="empty">${esc(t('noPlant'))}</p>`;
  renderCallButtons();
  renderIO();
  renderLadder();
  renderList();
  tickOnce();
  start();
}

function renderInfo() {
  const p = state.prog;
  $('progTitle').textContent = title(p.title);
  $('progFile').textContent = p.file;
  $('progDesc').textContent = p.desc[state.lang];
  $('brandChip').textContent = p.brand === 'siemens' ? 'SIEMENS S7' : 'IDEC';
  const box = $('fixBox');
  box.hidden = !p.fix;
  if (p.fix) {
    $('fixText').textContent = p.fix[state.lang];
    $('btnFix').textContent = state.fixed ? t('backOriginal') : t('tryFix');
    box.classList.toggle('active', state.fixed);
    box.querySelector('b').textContent = state.fixed ? t('usingFix') : t('fixTitle');
  }
}

/* ---------- pulsadores de la máquina ---------- */
// Un pulsador queda apretado hasta que el PLC lo haya leído en al menos 2 scans,
// aunque se suelte enseguida o el navegador dé pocos cuadros por segundo.
function press(input, on) {
  if (on) { state.held.set(input, { scan: state.plc.scans, released: false }); state.plc.set(input, 1); return; }
  const h = state.held.get(input); if (h) h.released = true;
  releaseIfRead();
}
function releaseIfRead() {
  state.held.forEach((h, input) => {
    if (h.released && state.plc.scans >= h.scan + 2) { state.plc.set(input, 0); state.held.delete(input); }
  });
}

function renderCallButtons() {
  const wrap = $('callButtons');
  const list = state.plant ? state.plant.floorButtons : [];
  wrap.innerHTML = list.map((b) => `<button class="callbtn" type="button" data-in="${esc(b.input)}"><i>${esc(b.label)}</i>${esc(state.prog.plant.type === 'elevator' ? t('callFloor') : t('pressHold'))} ${esc(b.label)}</button>`).join('');
  wrap.querySelectorAll('.callbtn').forEach((btn) => {
    const inp = btn.dataset.in;
    const down = (e) => { e.preventDefault(); btn.classList.add('down'); press(inp, true); };
    const up = () => { if (!btn.classList.contains('down')) return; btn.classList.remove('down'); press(inp, false); };
    btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', up); btn.addEventListener('pointercancel', up);
    btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { btn.classList.add('down'); press(inp, true); } });
    btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') up(); });
  });
}

/* ---------- panel de E/S ---------- */
function plantDriven() {
  const c = state.prog.plant; if (!c) return new Set();
  const s = new Set();
  if (c.type === 'elevator') c.sensors.forEach((x) => s.add(x));
  if (c.type === 'crane') [c.bottom, c.left, c.top, c.right].forEach((x) => s.add(x));
  if (c.type === 'bottling') s.add(c.sensor);
  return s;
}
function plantButtons() {
  const c = state.prog.plant; if (!c) return new Set();
  if (c.type === 'elevator') return new Set(c.buttons);
  if (c.type === 'crane') return new Set([c.btnA, c.btnB]);
  return new Set();
}

function pointRow(name, kind, ctrl) {
  const l = label(name); const k = labelKind(name);
  return `<div class="pt ${kind}" data-op="${esc(name)}"><span class="lamp"></span><span class="nm"><b>${esc(name)}</b>${l ? `<small class="${k === 'ded' ? 'ded' : ''}" title="${esc(k === 'ded' ? t('labelDed') : t('labelSym'))}">${esc(l)}</small>` : ''}</span>${ctrl || ''}</div>`;
}

function renderIO() {
  const ops = state.plc.operands(); const driven = plantDriven(); const btns = plantButtons();
  let html = '';
  html += `<div><h3>${t('inputs')}</h3><div class="pts">${ops.inputs.map((n) => {
    let ctrl;
    if (driven.has(n)) ctrl = `<span class="auto">${t('sensor')}</span>`;
    else if (btns.has(n)) ctrl = `<span class="auto">${t('pressHold')}</span>`;
    else ctrl = `<button class="sw" type="button" role="switch" aria-checked="false" aria-label="${esc(n)}" data-sw="${esc(n)}"></button>`;
    return pointRow(n, 'in', ctrl);
  }).join('')}</div></div>`;
  if (ops.manual.length) html += `<div><h3>${t('manual')}</h3><p class="hint">${t('manualHint')}</p><div class="pts">${ops.manual.map((n) => pointRow(n, 'in', `<button class="sw" type="button" role="switch" aria-checked="false" aria-label="${esc(n)}" data-sw="${esc(n)}"></button>`)).join('')}</div></div>`;
  html += `<div><h3>${t('outputs')}</h3><div class="pts">${ops.outputs.map((n) => pointRow(n, 'out')).join('')}</div></div>`;
  const ints = ops.internals.filter((n) => !ops.manual.includes(n));
  if (ints.length) html += `<div><h3>${t('internals')}</h3><div class="bitgrid">${ints.map((n) => `<span class="bit" data-op="${esc(n)}" title="${esc(label(n))}"><i></i>${esc(n)}</span>`).join('')}</div></div>`;
  if (ops.timers.length) html += `<div><h3>${t('timers')}</h3><div class="pts">${ops.timers.map((x) => `<div class="tc" data-t="${esc(x.name)}"><div class="row"><b>${esc(x.name)}</b><span data-v>0.0 s</span></div>${label(x.name) ? `<small class="legend">${esc(label(x.name))}</small>` : ''}<div class="track"><span></span></div></div>`).join('')}</div></div>`;
  if (ops.counters.length) html += `<div><h3>${t('counters')}</h3><div class="pts">${ops.counters.map((x) => `<div class="tc" data-c="${esc(x.name)}"><div class="row"><b>${esc(x.name)}</b><span data-v>0 / ${x.preset}</span></div>${label(x.name) ? `<small class="legend">${esc(label(x.name))}</small>` : ''}<div class="track"><span></span></div></div>`).join('')}</div></div>`;
  if (Object.values(state.prog.labels).some((l) => l[2] === 'ded')) html += `<p class="legend">* ${t('labelDed')}</p>`;
  const io = $('io'); io.innerHTML = html;
  io.querySelectorAll('[data-sw]').forEach((b) => b.addEventListener('click', () => {
    const n = b.dataset.sw; const v = state.plc.get(n) ? 0 : 1; state.plc.set(n, v); b.setAttribute('aria-checked', v ? 'true' : 'false');
  }));
}

function paintIO() {
  const plc = state.plc; const io = $('io');
  io.querySelectorAll('.pt').forEach((el) => el.classList.toggle('on', !!plc.get(el.dataset.op)));
  io.querySelectorAll('.bit').forEach((el) => el.classList.toggle('on', !!plc.get(el.dataset.op)));
  io.querySelectorAll('[data-sw]').forEach((b) => b.setAttribute('aria-checked', plc.get(b.dataset.sw) ? 'true' : 'false'));
  io.querySelectorAll('[data-t]').forEach((el) => {
    const tm = plc.timers.get(el.dataset.t); const acc = tm ? tm.acc : 0; const pre = tm ? tm.preset : 0;
    el.querySelector('[data-v]').textContent = `${(acc / 1000).toFixed(1)} / ${(pre / 1000).toFixed(1)} s`;
    el.querySelector('.track span').style.width = pre ? `${(100 * acc) / pre}%` : '0';
    el.classList.toggle('on', !!(tm && tm.done));
  });
  io.querySelectorAll('[data-c]').forEach((el) => {
    const c = plc.counters.get(el.dataset.c); const n = c ? c.count : 0; const pre = c ? c.preset : Number(el.querySelector('[data-v]').textContent.split('/')[1]);
    el.querySelector('[data-v]').textContent = `${n} / ${pre}`;
    el.querySelector('.track span').style.width = pre ? `${(100 * n) / pre}%` : '0';
    el.classList.toggle('on', !!(c && c.done));
  });
}

/* ---------- ladder y lista ---------- */
function renderLadder() {
  const p = state.prog; const root = $('ladder');
  const labelOf = (n) => label(n);
  if (p.networks) {
    root.innerHTML = p.networks.map((n, i) => {
      const rungs = splitRungs(parseIL(n.il));
      return `<div class="net"><div class="net-head"><b>${t('network')} ${i + 1}</b><span>${esc(title(n.title))}</span>${n.added ? `<span class="tag">${esc(t('added'))}</span>` : ''}${n.comment ? `<em>${esc(n.comment)}</em>` : ''}</div>${rungs.map((r) => renderRung(r, labelOf)).join('')}</div>`;
    }).join('');
  } else {
    const rungs = splitRungs(state.plc.il);
    root.innerHTML = rungs.map((r, i) => `<div class="net"><div class="net-head"><b>${t('rung')} ${i + 1}</b></div>${renderRung(r, labelOf)}</div>`).join('');
  }
}

function renderList() {
  if (state.prog.networks) { $('list').innerHTML = ''; return; }
  const rungs = splitRungs(state.plc.il);
  $('list').innerHTML = `<table>${rungs.map((r) => r.map((ins, k) => `<tr data-i="${ins.index}" class="${k === 0 ? 'sep' : ''}"><td class="i">${ins.index}</td><td class="op">${ins.op}</td><td>${esc(ins.operand || '')}${ins.preset !== null ? ' ' + ins.preset : ''}</td><td class="v"></td><td class="sym">${esc(label(ins.operand || ''))}</td></tr>`).join('')).join('')}</table>`;
}

function paintAll() {
  const plc = state.plc;
  $('ladder').querySelectorAll('svg.rung').forEach((s) => paintRung(s, plc));
  if (!$('list').hidden) $('list').querySelectorAll('tr[data-i]').forEach((tr) => { const v = plc.trace[Number(tr.dataset.i)]; tr.className = `${tr.classList.contains('sep') ? 'sep ' : ''}${v ? 'r1' : 'r0'}`; });
  paintIO();
  if (state.plant) state.plant.draw(plc);
  $('scans').textContent = plc.scans.toLocaleString(state.lang === 'es' ? 'es-AR' : 'en-US');
}

/* ---------- ciclo de scan ---------- */
const SCAN = 10;
let raf = null; let last = 0; let acc = 0;
function tickOnce() { state.plc.scan(SCAN); if (state.plant) state.plant.update(state.plc, SCAN); paintAll(); }
function loop(ts) {
  if (!state.running) return;
  const dt = Math.min(1000, ts - (last || ts)); last = ts;
  acc += dt * state.speed;
  let n = 0;
  while (acc >= SCAN && n < 2000) {
    // Los sensores de la máquina se leen al principio del scan
    if (state.plant) state.plant.update(state.plc, SCAN);
    state.plc.scan(SCAN);
    if (state.held.size) releaseIfRead();
    acc -= SCAN; n += 1;
  }
  paintAll();
  raf = requestAnimationFrame(loop);
}
function start() {
  if (state.running) return;
  state.running = true; last = 0; acc = 0;
  $('btnRun').setAttribute('aria-pressed', 'true'); $('btnStop').setAttribute('aria-pressed', 'false');
  raf = requestAnimationFrame(loop);
}
function stop() {
  state.running = false; cancelAnimationFrame(raf);
  $('btnRun').setAttribute('aria-pressed', 'false'); $('btnStop').setAttribute('aria-pressed', 'true');
}

/* ---------- textos ---------- */
function applyLang() {
  document.documentElement.lang = state.lang;
  document.title = t('title');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $('lang').textContent = t('lang');
  fillSelect();
  if (state.prog) {
    const was = state.running;
    renderInfo(); renderCallButtons(); renderIO(); renderLadder(); renderList();
    // la máquina guarda su estado: solo se redibujan los textos fijos al recrearla
    const keep = state.plant; state.plant = createPlant(state.prog.plant, $('plant'), t); if (!state.plant) $('plant').innerHTML = `<p class="empty">${esc(t('noPlant'))}</p>`;
    if (keep && state.plant) state.plant.reset();
    renderCallButtons();
    paintAll(); if (was) start();
  }
}

/* ---------- eventos ---------- */
$('program').addEventListener('change', (e) => load(e.target.value));
$('btnRun').addEventListener('click', start);
$('btnStop').addEventListener('click', stop);
$('btnReset').addEventListener('click', () => { const was = state.running; stop(); state.held.clear(); state.plc.reset(); if (state.plant) state.plant.reset(); renderIO(); tickOnce(); if (was) start(); });
$('btnFix').addEventListener('click', () => { state.fixed = !state.fixed; load(state.prog.id, { keepFix: true }); });
document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.seg button').forEach((x) => x.classList.toggle('on', x === b)); state.speed = Number(b.dataset.speed);
}));
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === b));
  $('ladder').hidden = b.dataset.tab !== 'ladder'; $('list').hidden = b.dataset.tab !== 'list';
  paintAll();
}));
$('lang').addEventListener('click', () => { state.lang = state.lang === 'en' ? 'es' : 'en'; localStorage.setItem('plclab-lang', state.lang); applyLang(); });

window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && (!state.prog || id !== state.prog.id) && PROGRAMS.some((p) => p.id === id)) { load(id); $('program').value = id; } });
applyLang();
load((location.hash || '').slice(1) || 'elevador3');
$('program').value = state.prog.id;
