// Motor de PLC: ejecuta listas de instrucciones (estilo IDEC WindLDR) con ciclo de scan.
// Soporta LOD/LODN, AND/ANDN, OR/ORN, ANDLOD/ORLOD, OUT/OUTN, SET/RST, BPS/BRD/BPP, TIM, CNT y END.

export function parseIL(lines) {
  return lines.map((raw) => {
    const [op, operand, preset] = raw.trim().split(/\s+/);
    return { op: op.toUpperCase(), operand: operand || null, preset: preset !== undefined ? Number(preset) : null };
  });
}

/** Divide el programa en escalones (rungs): empieza uno nuevo con cada LOD/LODN después de una salida. */
export function splitRungs(il) {
  const rungs = []; let cur = []; let sawOutput = false;
  const OUTS = new Set(['OUT', 'OUTN', 'SET', 'RST', 'TIM', 'CNT']);
  il.forEach((ins, i) => {
    if ((ins.op === 'LOD' || ins.op === 'LODN') && sawOutput && cur.length) { rungs.push(cur); cur = []; sawOutput = false; }
    if (ins.op === 'END') { if (cur.length) rungs.push(cur); cur = []; return; }
    cur.push({ ...ins, index: i });
    if (OUTS.has(ins.op)) sawOutput = true;
  });
  if (cur.length) rungs.push(cur);
  return rungs;
}

export class PLC {
  constructor(il, { timerBaseMs = 100 } = {}) {
    this.il = il; this.timerBaseMs = timerBaseMs;
    this.reset();
  }

  reset() {
    this.bits = new Map();        // I/Q/M: nombre → 0/1
    this.timers = new Map();      // T: nombre → { acc(ms), preset(ms), done }
    this.counters = new Map();    // C: nombre → { count, preset, done, lastPulse }
    this.firstScan = true;
    this.scans = 0;
    this.trace = new Array(this.il.length).fill(0); // RLO después de cada instrucción (para la vista)
  }

  get(name) {
    if (!name) return 0;
    if (name === 'M8120') return this.firstScan ? 1 : 0; // pulso de inicialización (solo el primer scan)
    if (name[0] === 'T') return this.timers.get(name)?.done ? 1 : 0;
    if (name[0] === 'C') return this.counters.get(name)?.done ? 1 : 0;
    return this.bits.get(name) ? 1 : 0;
  }
  set(name, v) { this.bits.set(name, v ? 1 : 0); }

  /** Un ciclo de scan completo. dt = milisegundos desde el scan anterior. */
  scan(dt) {
    let rlo = 0; let has = false; const stack = []; const branch = [];
    this.il.forEach((ins, i) => {
      const v = () => this.get(ins.operand);
      switch (ins.op) {
        case 'LOD': if (has) stack.push(rlo); rlo = v(); has = true; break;
        case 'LODN': if (has) stack.push(rlo); rlo = v() ? 0 : 1; has = true; break;
        case 'AND': rlo = rlo & v(); break;
        case 'ANDN': rlo = rlo & (v() ? 0 : 1); break;
        case 'OR': rlo = rlo | v(); break;
        case 'ORN': rlo = rlo | (v() ? 0 : 1); break;
        case 'ANDLOD': rlo = (stack.pop() ?? 0) & rlo; break;
        case 'ORLOD': rlo = (stack.pop() ?? 0) | rlo; break;
        case 'BPS': branch.push(rlo); break;
        case 'BRD': rlo = branch[branch.length - 1] ?? 0; break;
        case 'BPP': rlo = branch.pop() ?? 0; break;
        case 'OUT': this.set(ins.operand, rlo); break;
        case 'OUTN': this.set(ins.operand, !rlo); break;
        case 'SET': if (rlo) this.set(ins.operand, 1); break;
        case 'RST': if (rlo) this.set(ins.operand, 0); break;
        case 'TIM': {
          const preset = ins.preset * this.timerBaseMs;
          const t = this.timers.get(ins.operand) || { acc: 0, preset, done: false };
          t.preset = preset;
          if (rlo) { t.acc = Math.min(preset, t.acc + dt); t.done = t.acc >= preset; } else { t.acc = 0; t.done = false; }
          this.timers.set(ins.operand, t);
          rlo = t.done ? 1 : 0; // lo que sigue al temporizador en el mismo escalón usa su salida
          break;
        }
        case 'CNT': {
          const reset = stack.pop() ?? 0; const pulse = rlo;
          const c = this.counters.get(ins.operand) || { count: 0, preset: ins.preset, done: false, lastPulse: 0 };
          c.preset = ins.preset;
          if (reset) { c.count = 0; } else if (pulse && !c.lastPulse && c.count < c.preset) { c.count += 1; }
          c.done = c.count >= c.preset; c.lastPulse = pulse;
          this.counters.set(ins.operand, c);
          rlo = c.done ? 1 : 0;
          break;
        }
        default: break;
      }
      this.trace[i] = rlo;
      if (['OUT', 'OUTN', 'SET', 'RST'].includes(ins.op)) { /* el RLO sigue disponible para más bobinas */ }
      // Al terminar un escalón (siguiente LOD tras salidas) la pila queda vacía
      const next = this.il[i + 1];
      if (next && (next.op === 'LOD' || next.op === 'LODN') && ['OUT', 'OUTN', 'SET', 'RST', 'TIM', 'CNT'].includes(ins.op)) { has = false; stack.length = 0; branch.length = 0; }
    });
    this.firstScan = false; this.scans += 1;
  }

  /** Operandos usados por el programa, agrupados. */
  operands() {
    const read = new Set(); const written = new Set();
    this.il.forEach((ins) => {
      if (!ins.operand) return;
      if (['OUT', 'OUTN', 'SET', 'RST', 'TIM', 'CNT'].includes(ins.op)) written.add(ins.operand); else read.add(ins.operand);
    });
    const all = [...new Set([...read, ...written])];
    const by = (p) => all.filter((n) => n[0] === p).sort();
    const timers = this.il.filter((i) => i.op === 'TIM').map((i) => ({ name: i.operand, preset: i.preset }));
    const counters = this.il.filter((i) => i.op === 'CNT').map((i) => ({ name: i.operand, preset: i.preset }));
    // Bits internos que el programa lee pero nunca escribe: en WindLDR se forzaban a mano desde el monitor
    const manual = by('M').filter((n) => read.has(n) && !written.has(n) && n !== 'M8120');
    return { inputs: by('I'), outputs: by('Q'), internals: by('M').filter((n) => n !== 'M8120'), timers, counters, manual, usesInit: read.has('M8120') };
  }
}
