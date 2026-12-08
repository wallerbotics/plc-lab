// Plantas animadas en SVG. Cada planta lee las salidas del PLC, actualiza su física
// y escribe los sensores en las entradas. Los pulsadores se manejan desde la interfaz.

const NS = 'http://www.w3.org/2000/svg';

export function createPlant(cfg, root, t) {
  if (!cfg) return null;
  if (cfg.type === 'elevator') return elevator(cfg, root, t);
  if (cfg.type === 'crane') return crane(cfg, root, t);
  if (cfg.type === 'bottling') return bottling(cfg, root, t);
  return null;
}

/* ---------------- Ascensor ---------------- */
function elevator(cfg, root, t) {
  const floors = cfg.floors; const FH = 112; const W = 330; const H = floors * FH + 40;
  const names = ['A', 'B', 'C'];
  let pos = 0; // en pisos (0 = A)
  root.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="plant-svg" role="img" aria-label="${t('plantElevator')}">
    <defs><linearGradient id="cab" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f6f8fb"/><stop offset="1" stop-color="#d7dde6"/></linearGradient>
    <pattern id="brick" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="16" height="10" fill="#e9edf2"/><path d="M0 9.5H16M8 0V5M0 5H16M16 5V10" stroke="#dde3ea" stroke-width="1"/></pattern></defs>
    <rect x="0" y="0" width="${W}" height="${H}" fill="url(#brick)" rx="10"/>
    <rect x="96" y="14" width="124" height="${floors * FH + 6}" fill="#2a3242" rx="6"/>
    <line x1="158" y1="14" x2="158" y2="${floors * FH + 20}" stroke="#5b667a" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${Array.from({ length: floors }, (_, i) => { const y = 20 + (floors - 1 - i) * FH; return `
      <line x1="10" y1="${y + FH - 2}" x2="${W - 10}" y2="${y + FH - 2}" stroke="#9aa6b8" stroke-width="3"/>
      <text x="26" y="${y + FH / 2 + 8}" class="floor-name">${names[i]}</text>
      <circle cx="80" cy="${y + FH / 2 - 14}" r="5" class="sensor" data-s="${i}"/>
      <text x="80" y="${y + FH / 2 + 6}" class="tiny" text-anchor="middle">${t('sensor')}</text>`; }).join('')}
    <g id="cabin"><rect x="104" y="0" width="108" height="${FH - 16}" rx="5" fill="url(#cab)" stroke="#8b96a8" stroke-width="2"/>
      <rect x="114" y="10" width="88" height="${FH - 36}" rx="3" fill="#c7d0dc"/><line x1="158" y1="10" x2="158" y2="${FH - 26}" stroke="#aab5c4" stroke-width="2"/>
      <circle cx="158" cy="${(FH - 16) / 2}" r="12" fill="#ffd45e" opacity=".0" id="cabLight"/></g>
    <g class="motor" transform="translate(${W - 66},${H / 2 - 40})">
      <rect width="52" height="80" rx="10" fill="#fff" stroke="#c9d1dc"/>
      <path id="arrUp" d="M26 12 l12 14 h-24z" class="arrow"/><path id="arrDn" d="M26 68 l12 -14 h-24z" class="arrow"/>
      <text x="26" y="45" text-anchor="middle" class="tiny">${t('motor')}</text></g>
  </svg>`;
  const svg = root.querySelector('svg'); const cabin = svg.querySelector('#cabin');
  const sensors = [...svg.querySelectorAll('.sensor')]; const up = svg.querySelector('#arrUp'); const dn = svg.querySelector('#arrDn');
  const yFor = (p) => 20 + (floors - 1 - p) * FH + 6;
  return {
    reset() { pos = 0; },
    update(plc, dt) {
      const u = plc.get(cfg.up); const d = plc.get(cfg.down);
      pos += (u - d) * (dt / 1000) * 0.45; pos = Math.max(0, Math.min(floors - 1, pos));
      cfg.sensors.forEach((s, i) => plc.set(s, Math.abs(pos - i) < 0.03 ? 1 : 0));
    },
    draw(plc) {
      cabin.setAttribute('transform', `translate(0,${yFor(pos)})`);
      sensors.forEach((s, i) => s.classList.toggle('on', !!plc.get(cfg.sensors[i])));
      up.classList.toggle('on', !!plc.get(cfg.up)); dn.classList.toggle('on', !!plc.get(cfg.down));
    },
    floorButtons: cfg.buttons.map((b, i) => ({ input: b, label: names[i] })),
  };
}

/* ---------------- Grúa ---------------- */
function crane(cfg, root, t) {
  const W = 360; const H = 260; const xL = 70; const xR = 290; const yTop = 70; const yBot = 196;
  let x = 0; let y = 0; let load = { at: 'left', attached: false };
  root.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="plant-svg" role="img" aria-label="${t('plantCrane')}">
    <rect width="${W}" height="${H}" rx="10" fill="#eef2f6"/>
    <rect x="14" y="${yBot + 30}" width="${W - 28}" height="20" rx="4" fill="#c9d1dc"/>
    <g fill="#ffb200" stroke="#a87400" stroke-width="1.5"><rect x="24" y="30" width="14" height="${yBot}"/><rect x="${W - 38}" y="30" width="14" height="${yBot}"/><rect x="20" y="26" width="${W - 40}" height="16"/></g>
    <g stroke="#a87400" stroke-width="1.2">${Array.from({ length: 18 }, (_, i) => `<line x1="${38 + i * 16}" y1="26" x2="${46 + i * 16}" y2="42"/>`).join('')}</g>
    <rect x="${xL - 30}" y="${yBot + 22}" width="60" height="8" rx="2" fill="#8b96a8"/><rect x="${xR - 30}" y="${yBot + 22}" width="60" height="8" rx="2" fill="#8b96a8"/>
    <text x="${xL}" y="${yBot + 44}" class="tiny" text-anchor="middle">${t('origin')}</text><text x="${xR}" y="${yBot + 44}" class="tiny" text-anchor="middle">${t('destination')}</text>
    <g id="trolley"><rect x="-20" y="38" width="40" height="16" rx="3" fill="#3b4558"/><line id="cable" x1="0" y1="54" x2="0" y2="100" stroke="#3b4558" stroke-width="2"/>
      <g id="hook"><rect x="-22" y="0" width="44" height="12" rx="3" fill="#56607a"/><rect id="mag" x="-18" y="12" width="36" height="6" rx="2" fill="#9aa6b8"/></g></g>
    <g id="load"><rect x="-22" y="0" width="44" height="30" rx="3" fill="#8d6e63" stroke="#5d4037"/><path d="M-22 10H22M-22 20H22" stroke="#6d4c41"/></g>
    <g class="sens"><circle cx="${xL}" cy="${H - 8}" r="0"/></g>
  </svg>`;
  const svg = root.querySelector('svg'); const trolley = svg.querySelector('#trolley'); const cable = svg.querySelector('#cable'); const hook = svg.querySelector('#hook'); const mag = svg.querySelector('#mag'); const loadEl = svg.querySelector('#load');
  const hookY = () => yTop + (1 - y) * (yBot - yTop) - 12; const px = () => xL + x * (xR - xL);
  return {
    reset() { x = 0; y = 0; load = { at: 'left', attached: false }; },
    update(plc, dt) {
      const s = (dt / 1000) * 0.32;
      y += (plc.get(cfg.up) - plc.get(cfg.down)) * s; x += (plc.get(cfg.moveRight) - plc.get(cfg.moveLeft)) * s;
      x = Math.max(0, Math.min(1, x)); y = Math.max(0, Math.min(1, y));
      plc.set(cfg.bottom, y < 0.02 ? 1 : 0); plc.set(cfg.top, y > 0.98 ? 1 : 0); plc.set(cfg.left, x < 0.02 ? 1 : 0); plc.set(cfg.right, x > 0.98 ? 1 : 0);
      const magnet = plc.get(cfg.magnet);
      if (magnet && !load.attached && y < 0.03 && ((load.at === 'left' && x < 0.03) || (load.at === 'right' && x > 0.97))) load.attached = true;
      if (!magnet && load.attached) { load.attached = false; load.at = x > 0.5 ? 'right' : 'left'; }
    },
    draw(plc) {
      const hy = hookY();
      trolley.setAttribute('transform', `translate(${px()},0)`); cable.setAttribute('y2', hy); hook.setAttribute('transform', `translate(0,${hy})`);
      mag.setAttribute('fill', plc.get(cfg.magnet) ? '#e5484d' : '#9aa6b8');
      const lx = load.attached ? px() : load.at === 'left' ? xL : xR; const ly = load.attached ? hy + 18 : yBot - 8 + 30 - 30;
      loadEl.setAttribute('transform', `translate(${lx},${ly})`);
    },
    floorButtons: [{ input: cfg.btnA, label: 'A' }, { input: cfg.btnB, label: 'B' }],
  };
}

/* ---------------- Planta de envasado ---------------- */
function bottling(cfg, root, t) {
  const W = 380; const H = 240; const station = 200; const beltY = 170;
  let bottles = []; let offset = 0; let spawnIn = 0; let id = 0;
  root.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="plant-svg" role="img" aria-label="${t('plantBottling')}">
    <rect width="${W}" height="${H}" rx="10" fill="#eef2f6"/>
    <g id="tank"><rect x="${station - 46}" y="18" width="92" height="58" rx="10" fill="#fff" stroke="#9aa6b8" stroke-width="2"/>
      <rect x="${station - 40}" y="40" width="80" height="30" rx="6" fill="#5cc8ff" opacity=".55"/>
      <text x="${station}" y="34" class="tiny" text-anchor="middle">${t('tank')}</text></g>
    <g id="pump" transform="translate(${station + 80},48)"><circle r="18" fill="#fff" stroke="#9aa6b8" stroke-width="2"/><g id="impeller"><path d="M0 -12 L4 0 L0 12 L-4 0z M-12 0 L0 4 L12 0 L0 -4z" fill="#56607a"/></g><text y="32" class="tiny" text-anchor="middle">${t('pump')}</text></g>
    <path d="M${station + 62} 48 H${station + 46}" stroke="#9aa6b8" stroke-width="5"/>
    <rect x="${station - 7}" y="76" width="14" height="24" fill="#8b96a8"/>
    <g id="valve" transform="translate(${station},106)"><path d="M-14 -8 L14 8 L14 -8 L-14 8z" fill="#c9d1dc" stroke="#56607a" stroke-width="1.5"/><text x="24" y="4" class="tiny">${t('valve')}</text></g>
    <rect id="stream" x="${station - 3}" y="114" width="6" height="0" fill="#5cc8ff"/>
    <g id="belt"><rect x="10" y="${beltY}" width="${W - 20}" height="16" rx="8" fill="#3b4558"/><line id="beltLine" x1="18" y1="${beltY + 8}" x2="${W - 18}" y2="${beltY + 8}" stroke="#8b96a8" stroke-width="2" stroke-dasharray="10 8"/>
      <circle cx="18" cy="${beltY + 8}" r="8" fill="#56607a"/><circle cx="${W - 18}" cy="${beltY + 8}" r="8" fill="#56607a"/></g>
    <rect x="${station + 30}" y="${beltY - 34}" width="10" height="18" rx="2" fill="#56607a"/><circle id="sensorLed" cx="${station + 35}" cy="${beltY - 42}" r="5" class="sensor"/>
    <line x1="${station + 30}" y1="${beltY - 25}" x2="${station - 30}" y2="${beltY - 25}" stroke="#e5484d" stroke-width="1.2" stroke-dasharray="3 3" id="beam" opacity=".25"/>
    <text x="${station + 46}" y="${beltY - 38}" class="tiny">I0001</text>
    <g id="bottles"></g>
    <text x="16" y="${H - 14}" class="tiny" id="sizeTxt"></text>
  </svg>`;
  const svg = root.querySelector('svg'); const g = svg.querySelector('#bottles'); const beltLine = svg.querySelector('#beltLine'); const imp = svg.querySelector('#impeller');
  const stream = svg.querySelector('#stream'); const led = svg.querySelector('#sensorLed'); const beam = svg.querySelector('#beam'); const valve = svg.querySelector('#valve path'); const sizeTxt = svg.querySelector('#sizeTxt');
  let rot = 0;
  const atStation = (b) => Math.abs(b.x - station) < 6;
  return {
    reset() { bottles = []; offset = 0; spawnIn = 0; },
    update(plc, dt) {
      const run = plc.get(cfg.conveyor); const v = run ? 70 : 0; const dx = (v * dt) / 1000;
      offset = (offset + dx) % 18;
      spawnIn -= dx;
      if (run && spawnIn <= 0 && !bottles.some((b) => b.x < 60)) { bottles.push({ id: id++, x: 10, fill: 0, big: !!plc.get(cfg.selector) }); spawnIn = 150; }
      bottles.forEach((b) => { b.x += dx; });
      bottles = bottles.filter((b) => b.x < W + 20);
      const here = bottles.find(atStation);
      if (here && plc.get(cfg.valve)) here.fill = Math.min(1, here.fill + dt / 6000);
      plc.set(cfg.sensor, here ? 1 : 0);
      rot += plc.get(cfg.pump) ? dt * 0.6 : 0;
    },
    draw(plc) {
      beltLine.setAttribute('stroke-dashoffset', -offset);
      imp.setAttribute('transform', `rotate(${rot % 360})`);
      const open = plc.get(cfg.valve); valve.setAttribute('fill', open ? '#5cc8ff' : '#c9d1dc');
      const here = bottles.find(atStation);
      stream.setAttribute('height', open ? (here ? 22 : 54) : 0);
      led.classList.toggle('on', !!plc.get(cfg.sensor)); beam.setAttribute('opacity', plc.get(cfg.sensor) ? '.9' : '.25');
      sizeTxt.textContent = `${t('selector')}: ${plc.get(cfg.selector) ? 'I0002 = 1' : 'I0002 = 0'}`;
      g.innerHTML = bottles.map((b) => { const h = b.big ? 52 : 40; const y = beltY - h; return `<g transform="translate(${b.x},0)"><rect x="-11" y="${y}" width="22" height="${h}" rx="5" fill="#fff" fill-opacity=".85" stroke="#7c8aa0" stroke-width="1.5"/><rect x="-9" y="${y + 2 + (h - 4) * (1 - b.fill)}" width="18" height="${(h - 4) * b.fill}" rx="3" fill="#2f9bd6"/><rect x="-5" y="${y - 6}" width="10" height="7" rx="2" fill="#7c8aa0"/></g>`; }).join('');
    },
    floorButtons: [],
  };
}
