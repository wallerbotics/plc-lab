// Dibuja escalones ladder (SVG) a partir de la lista de instrucciones.
const CW = 92;   // ancho de un contacto
const RH = 62;   // alto de una fila
const PAD = 14;

const C = (name, neg) => ({ t: 'c', name, neg });
const S = (a, b) => ({ t: 's', items: [...(a.t === 's' ? a.items : [a]), ...(b.t === 's' ? b.items : [b])] });
const P = (a, b) => ({ t: 'p', items: [...(a.t === 'p' ? a.items : [a]), ...(b.t === 'p' ? b.items : [b])] });

/** Convierte un escalón (lista de instrucciones) en un árbol para dibujar. */
export function buildRung(rung) {
  const stack = []; let cur = null; let reset = null;
  const branches = []; let branch = null; let inBranch = false;
  const newBranch = () => { branch = { conds: [], elems: [] }; branches.push(branch); };
  for (const ins of rung) {
    const { op, operand: n } = ins;
    if (op === 'LOD' || op === 'LODN') { if (cur) stack.push(cur); cur = C(n, op === 'LODN'); }
    else if (op === 'AND' || op === 'ANDN') { if (inBranch) branch.conds.push(C(n, op === 'ANDN')); else cur = S(cur, C(n, op === 'ANDN')); }
    else if (op === 'OR' || op === 'ORN') cur = P(cur, C(n, op === 'ORN'));
    else if (op === 'ANDLOD') { const a = stack.pop(); cur = S(a, cur); }
    else if (op === 'ORLOD') { const a = stack.pop(); cur = P(a, cur); }
    else if (op === 'BPS' || op === 'BRD' || op === 'BPP') { inBranch = true; newBranch(); }
    else if (['OUT', 'OUTN', 'SET', 'RST'].includes(op)) { if (!branch) newBranch(); branch.elems.push({ kind: 'coil', op, name: n }); }
    else if (op === 'TIM') { if (!branch) newBranch(); branch.elems.push({ kind: 'timer', name: n, preset: ins.preset }); }
    else if (op === 'CNT') { reset = stack.pop(); if (!branch) newBranch(); branch.elems.push({ kind: 'counter', name: n, preset: ins.preset }); }
  }
  // Las ramas sin condiciones propias que siguen a BPS ya están en "branches"
  return { left: cur, branches: branches.filter((b) => b.elems.length || b.conds.length), reset };
}

function size(node) {
  if (!node) return { w: 0, h: 1 };
  if (node.t === 'c') return { w: 1, h: 1 };
  const parts = node.items.map(size);
  if (node.t === 's') return { w: parts.reduce((a, p) => a + p.w, 0), h: Math.max(...parts.map((p) => p.h)) };
  return { w: Math.max(...parts.map((p) => p.w)), h: parts.reduce((a, p) => a + p.h, 0) };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const short = (s, n = 15) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const symText = (x, y, label, n) => `<text class="sym" x="${x}" y="${y}"><title>${esc(label)}</title>${esc(short(label, n))}</text>`;

function contact(x, y, node, label) {
  const cx = x + CW / 2; const yy = y + RH / 2;
  return `<g class="ct" data-op="${esc(node.name)}" data-neg="${node.neg ? 1 : 0}">
    <line class="w" x1="${x}" y1="${yy}" x2="${cx - 11}" y2="${yy}"/><line class="w" x1="${cx + 11}" y1="${yy}" x2="${x + CW}" y2="${yy}"/>
    <rect class="hit" x="${cx - 11}" y="${yy - 13}" width="22" height="26" rx="3"/>
    <line class="bar" x1="${cx - 11}" y1="${yy - 13}" x2="${cx - 11}" y2="${yy + 13}"/><line class="bar" x1="${cx + 11}" y1="${yy - 13}" x2="${cx + 11}" y2="${yy + 13}"/>
    ${node.neg ? `<line class="bar" x1="${cx - 9}" y1="${yy + 11}" x2="${cx + 9}" y2="${yy - 11}"/>` : ''}
    <text class="addr" x="${cx}" y="${yy - 19}">${esc(node.name)}</text>
    ${label ? symText(cx, yy + 28, label) : ''}
  </g>`;
}

function drawNode(node, x, y, wUnits, labelOf) {
  if (!node) return `<line class="w" x1="${x}" y1="${y + RH / 2}" x2="${x + wUnits * CW}" y2="${y + RH / 2}"/>`;
  const sz = size(node);
  let out = '';
  if (node.t === 'c') {
    out += contact(x, y, node, labelOf(node.name));
  } else if (node.t === 's') {
    let cx = x;
    node.items.forEach((it) => { const s = size(it); out += drawNode(it, cx, y, s.w, labelOf); cx += s.w * CW; });
  } else {
    let cy = y; const rows = [];
    node.items.forEach((it) => { out += drawNode(it, x, cy, sz.w, labelOf); rows.push(cy); cy += size(it).h * RH; });
    const y1 = rows[0] + RH / 2; const y2 = rows[rows.length - 1] + RH / 2;
    out += `<line class="w" x1="${x}" y1="${y1}" x2="${x}" y2="${y2}"/><line class="w" x1="${x + sz.w * CW}" y1="${y1}" x2="${x + sz.w * CW}" y2="${y2}"/>`;
  }
  // Rellenar con cable si el espacio asignado es mayor
  if (wUnits > sz.w) out += `<line class="w" x1="${x + sz.w * CW}" y1="${y + RH / 2}" x2="${x + wUnits * CW}" y2="${y + RH / 2}"/>`;
  return out;
}

function coil(x, y, el, label, rightX) {
  const yy = y + RH / 2; const cx = rightX - CW / 2;
  const letter = el.op === 'SET' ? 'S' : el.op === 'RST' ? 'R' : el.op === 'OUTN' ? '/' : '';
  return `<g class="cl" data-op="${esc(el.name)}" data-kind="${el.op}">
    <line class="w" x1="${x}" y1="${yy}" x2="${cx - 14}" y2="${yy}"/><line class="w" x1="${cx + 14}" y1="${yy}" x2="${rightX}" y2="${yy}"/>
    <circle class="hit" cx="${cx}" cy="${yy}" r="13"/>
    <path class="bar" d="M${cx - 8} ${yy - 13} q-8 13 0 26 M${cx + 8} ${yy - 13} q8 13 0 26" fill="none"/>
    ${letter ? `<text class="letter" x="${cx}" y="${yy + 4.5}">${letter}</text>` : ''}
    <text class="addr" x="${cx}" y="${yy - 19}">${esc(el.name)}</text>
    ${label ? symText(cx, yy + 28, label) : ''}
  </g>`;
}

function box(x, y, el, label, kind) {
  const w = CW * 1.5; const yy = y + RH / 2;
  return `<g class="bx" data-op="${esc(el.name)}" data-kind="${kind}">
    <rect class="hit" x="${x + 8}" y="${y + 6}" width="${w - 16}" height="${RH - 12}" rx="6"/>
    <text class="bxt" x="${x + w / 2}" y="${y + 22}">${kind === 'timer' ? 'TIM' : 'CNT'} ${esc(el.name)}</text>
    <text class="bxv" x="${x + w / 2}" y="${y + 38}" data-val="1">—</text>
    <rect class="track" x="${x + 16}" y="${y + 44}" width="${w - 32}" height="4" rx="2"/><rect class="fill" x="${x + 16}" y="${y + 44}" width="0" height="4" rx="2" data-w="${w - 32}"/>
    ${label ? symText(x + w / 2, yy + 32, label, 22) : ''}
  </g>`;
}

/** SVG de un escalón. labelOf(nombre) → nombre simbólico o ''. */
export function renderRung(rung, labelOf) {
  const r = buildRung(rung);
  const L = size(r.left);
  const leftW = Math.max(1, L.w);
  // Medir ramas de salida
  const bInfo = r.branches.map((b) => {
    const condW = b.conds.length;
    const box = b.elems.find((e) => e.kind !== 'coil');
    const coils = b.elems.filter((e) => e.kind === 'coil');
    const h = Math.max(1, coils.length);
    return { b, condW, box, coils, h };
  });
  const outW = Math.max(1, ...bInfo.map((i) => i.condW + (i.box ? 1.5 : 0) + 1));
  const outH = bInfo.reduce((a, i) => a + i.h, 0) || 1;
  const resetH = r.reset ? size(r.reset).h : 0;
  const H = Math.max(L.h, outH) + resetH;
  const width = PAD * 2 + (leftW + outW + 0.4) * CW; const height = H * RH + 8;
  const x0 = PAD; const rightX = PAD + (leftW + outW + 0.4) * CW;
  let svg = `<line class="rail" x1="${x0}" y1="2" x2="${x0}" y2="${height - 2}"/><line class="rail" x1="${rightX}" y1="2" x2="${rightX}" y2="${height - 2}"/>`;
  svg += drawNode(r.left, x0, 0, leftW, labelOf);
  // Contador: entrada de reset en la fila de abajo
  if (r.reset) svg += drawNode(r.reset, x0, Math.max(L.h, outH) * RH, leftW, labelOf);
  // Bus de salida
  let by = 0; const xb = x0 + leftW * CW; const rows = [];
  bInfo.forEach((i) => {
    rows.push(by);
    let cx = xb;
    i.b.conds.forEach((c) => { svg += contact(cx, by, c, labelOf(c.name)); cx += CW; });
    if (i.box) {
      svg += `<line class="w" x1="${cx}" y1="${by + RH / 2}" x2="${cx + 8}" y2="${by + RH / 2}"/>` + box(cx, by, i.box, labelOf(i.box.name), i.box.kind);
      if (i.box.kind === 'counter' && r.reset) {
        const ry = Math.max(L.h, outH) * RH + RH / 2;
        svg += `<path class="w" d="M${xb} ${ry} H${cx + CW * 0.75} V${by + RH - 6}"/><text class="pin" x="${cx + CW * 0.75 + 6}" y="${by + RH - 9}">R</text>`;
      }
      cx += CW * 1.5;
    }
    if (!i.coils.length) svg += `<line class="w" x1="${i.box ? cx - 8 : cx}" y1="${by + RH / 2}" x2="${rightX}" y2="${by + RH / 2}"/>`;
    i.coils.forEach((el, k) => { svg += coil(i.box && k === 0 ? cx - 8 : cx, by + k * RH, el, labelOf(el.name), rightX); });
    if (i.coils.length > 1) svg += `<line class="w" x1="${cx}" y1="${by + RH / 2}" x2="${cx}" y2="${by + (i.coils.length - 1) * RH + RH / 2}"/>`;
    by += i.h * RH;
  });
  if (rows.length > 1) svg += `<line class="w" x1="${xb}" y1="${rows[0] + RH / 2}" x2="${xb}" y2="${rows[rows.length - 1] + RH / 2}"/>`;
  return `<svg class="rung" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">${svg}</svg>`;
}

/** Actualiza colores de un escalón ya dibujado según el estado del PLC. */
export function paintRung(svgEl, plc) {
  svgEl.querySelectorAll('.ct').forEach((g) => {
    const v = plc.get(g.dataset.op); const closed = g.dataset.neg === '1' ? !v : !!v;
    g.classList.toggle('on', closed);
  });
  svgEl.querySelectorAll('.cl').forEach((g) => g.classList.toggle('on', !!plc.get(g.dataset.op)));
  svgEl.querySelectorAll('.bx').forEach((g) => {
    const name = g.dataset.op; const val = g.querySelector('[data-val]'); const fill = g.querySelector('.fill'); const full = Number(fill.dataset.w);
    if (g.dataset.kind === 'timer') {
      const t = plc.timers.get(name);
      const acc = t ? t.acc : 0; const pre = t ? t.preset : 0;
      val.textContent = `${(acc / 1000).toFixed(1)} / ${(pre / 1000).toFixed(1)} s`;
      fill.setAttribute('width', pre ? (full * acc) / pre : 0);
      g.classList.toggle('on', !!(t && t.done)); g.classList.toggle('run', !!(t && t.acc > 0 && !t.done));
    } else {
      const c = plc.counters.get(name);
      const n = c ? c.count : 0; const pre = c ? c.preset : 0;
      val.textContent = `${n} / ${pre}`;
      fill.setAttribute('width', pre ? (full * n) / pre : 0);
      g.classList.toggle('on', !!(c && c.done));
    }
  });
}
