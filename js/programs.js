import { IDEC_IL } from './idec-programs.js';

// Etiquetas: "sym" = sacadas del archivo .SYM de WindLDR o de los comentarios del proyecto STEP 7;
// "ded" = deducidas leyendo la lógica del programa (se marcan así en la interfaz).

const fixElevador3 = (lines) => {
  const out = [...lines];
  const iBpp = out.indexOf('BPP'); out.splice(iBpp + 1, 0, 'AND I0003');
  const i = out.findIndex((l, k) => l === 'LOD M0010' && out[k + 1] === 'AND I0000' && out[k + 3] === 'RST M0002');
  out[i + 3] = 'RST M0010';
  return out;
};
const fixEnvasado = (lines) => {
  const out = [...lines];
  const i = out.findIndex((l, k) => l === 'LOD M0003' && out[k + 1] === 'ANDN I0001' && out[k + 3] === 'RST M0010');
  out[i + 3] = 'RST M0003';
  return out;
};

export const PROGRAMS = [
  {
    id: 'elevador3', brand: 'idec', file: 'Elevador 3 pisos.LDR', il: IDEC_IL['Elevador 3 pisos.LDR'],
    title: { es: 'Elevador de 3 pisos', en: '3-floor elevator' },
    desc: {
      es: 'Programa original de WindLDR. Cada piso tiene un sensor (SA, SB, SC) y un pulsador (PA, PB, PC). Pulsá un piso y el ascensor va hasta ahí. M0301 es el bit de arranque que en WindLDR se activaba a mano desde el monitor.',
      en: 'Original WindLDR program. Each floor has a sensor (SA, SB, SC) and a call button (PA, PB, PC). Press a floor and the car goes there. M0301 is the start bit that was set by hand from the WindLDR monitor.',
    },
    labels: {
      I0000: ['SA · sensor piso A', 'SA · floor A sensor', 'sym'], I0001: ['PB · pulsador piso B', 'PB · floor B button', 'sym'],
      I0002: ['SB · sensor piso B', 'SB · floor B sensor', 'sym'], I0003: ['PC · pulsador piso C', 'PC · floor C button', 'sym'],
      I0004: ['SC · sensor piso C', 'SC · floor C sensor', 'sym'], I0005: ['PA · pulsador piso A', 'PA · floor A button', 'sym'],
      Q0000: ['Motor sube', 'Motor up', 'sym'], Q0001: ['Motor baja', 'Motor down', 'sym'],
      M0001: ['P1 · en piso A', 'P1 · at floor A', 'sym'], M0002: ['Sube a P2', 'Up to P2', 'sym'], M0003: ['P2 · en piso B', 'P2 · at floor B', 'sym'],
      M0004: ['Sube a P3', 'Up to P3', 'sym'], M0005: ['P3 · en piso C', 'P3 · at floor C', 'sym'], M0006: ['Sube a P3 (desde P2)', 'Up to P3 (from P2)', 'sym'],
      M0007: ['Baja a P1 (desde P2)', 'Down to P1 (from P2)', 'sym'], M0010: ['Baja a P1 (desde P3)', 'Down to P1 (from P3)', 'sym'], M0011: ['Baja a P2 (desde P3)', 'Down to P2 (from P3)', 'sym'],
      M0301: ['Arranque (manual)', 'Start (manual)', 'ded'],
    },
    plant: { type: 'elevator', floors: 3, sensors: ['I0000', 'I0002', 'I0004'], buttons: ['I0005', 'I0001', 'I0003'], up: 'Q0000', down: 'Q0001', start: 'M0301' },
    buttons: ['I0001', 'I0003', 'I0005'],
    fix: {
      apply: fixElevador3,
      es: 'Encontré dos detalles al simularlo: en el escalón del piso A, después de BPP falta la condición del pulsador C (AND I0003), así que al llegar a A el ascensor vuelve a subir solo hasta C. Y al llegar a A desde C se resetea M0002 en vez de M0010.',
      en: 'Two details showed up in the simulation: in the floor A rung, the floor C button condition (AND I0003) is missing after BPP, so on reaching A the car goes back up to C by itself. And arriving at A from C resets M0002 instead of M0010.',
    },
  },
  {
    id: 'elevador2', brand: 'idec', file: 'Elevador 2 pisos.LDR', il: IDEC_IL['Elevador 2 pisos.LDR'],
    title: { es: 'Elevador de 2 pisos', en: '2-floor elevator' },
    desc: {
      es: 'Programa original de WindLDR con dos enclavamientos: subir hasta el sensor del piso B y bajar hasta el sensor del piso A. El archivo no trae tabla de símbolos, así que los nombres de las entradas están deducidos de la lógica.',
      en: 'Original WindLDR program with two latches: go up until the floor B sensor and go down until the floor A sensor. The file has no symbol table, so input names are inferred from the logic.',
    },
    labels: {
      I0000: ['Pulsador subir (B)', 'Call button up (B)', 'ded'], I0002: ['Sensor piso A', 'Floor A sensor', 'ded'],
      I0003: ['Sensor piso B', 'Floor B sensor', 'ded'], I0004: ['Pulsador bajar (A)', 'Call button down (A)', 'ded'],
      Q0001: ['Motor sube', 'Motor up', 'ded'], Q0002: ['Motor baja', 'Motor down', 'ded'],
      M0001: ['Subiendo', 'Going up', 'ded'], M0002: ['Bajando', 'Going down', 'ded'],
    },
    plant: { type: 'elevator', floors: 2, sensors: ['I0002', 'I0003'], buttons: ['I0004', 'I0000'], up: 'Q0001', down: 'Q0002' },
    buttons: ['I0000', 'I0004'],
  },
  {
    id: 'envasado', brand: 'idec', file: 'Planta de Envasado..LDR', il: IDEC_IL['Planta de Envasado..LDR'],
    title: { es: 'Planta de envasado', en: 'Bottling plant' },
    desc: {
      es: 'Programa original de WindLDR. La cinta trae botellas; cuando el sensor detecta una, la cinta se detiene y la electroválvula llena durante T001 (7 s) o T002 (5 s) según el selector de tamaño. Los contadores C003 y C004 cuentan botellas llenas de cada tamaño.',
      en: 'Original WindLDR program. The conveyor brings bottles; when the sensor detects one, the conveyor stops and the valve fills for T001 (7 s) or T002 (5 s) depending on the size selector. Counters C003 and C004 count filled bottles of each size.',
    },
    labels: {
      I0001: ['Sensor de botella', 'Bottle sensor', 'sym'], I0002: ['Selector de tamaño', 'Size selector', 'ded'],
      Q0000: ['Cinta', 'Conveyor', 'sym'], Q0001: ['Bomba', 'Pump', 'sym'], Q0002: ['Electroválvula', 'Solenoid valve', 'sym'],
      M0001: ['Esperando botella', 'Waiting for bottle', 'ded'], M0002: ['Llenando (T001)', 'Filling (T001)', 'ded'], M0003: ['Llena · sale', 'Full · leaving', 'ded'],
      M0010: ['Llenando (T002)', 'Filling (T002)', 'ded'], M0011: ['Llena · sale', 'Full · leaving', 'ded'], M0301: ['Paro (manual)', 'Stop (manual)', 'ded'],
      T001: ['Llenado grande · 7 s', 'Large fill · 7 s', 'ded'], T002: ['Llenado chico · 5 s', 'Small fill · 5 s', 'ded'],
      C003: ['Botellas grandes', 'Large bottles', 'ded'], C004: ['Botellas chicas', 'Small bottles', 'ded'],
    },
    plant: { type: 'bottling', sensor: 'I0001', selector: 'I0002', conveyor: 'Q0000', pump: 'Q0001', valve: 'Q0002' },
    switches: ['I0002'],
    fix: {
      apply: fixEnvasado,
      es: 'Al simularlo aparece un detalle: en el escalón 6 se resetea M0010 en vez de M0003. Con el selector en botella grande (I0002 = 1), la primera botella se llena 7 s, pero desde la segunda la cinta sigue andando y cada botella recibe apenas 1 s; además C003 se queda en 1. Con botellas chicas funciona bien.',
      en: 'The simulation shows a detail: rung 6 resets M0010 instead of M0003. With the selector on large bottle (I0002 = 1), the first bottle gets 7 s, but from the second one on the conveyor keeps moving and each bottle gets only about 1 s; C003 also stays at 1. Small bottles work fine.',
    },
  },
  {
    id: 'apiladora', brand: 'idec', file: 'Apiladora.LDR', il: IDEC_IL['Apiladora.LDR'],
    title: { es: 'Apiladora', en: 'Stacker' },
    desc: {
      es: 'Programa original de WindLDR: una secuencia de pasos M0000 → M0010 que avanza con las entradas I0000 a I0010 y maneja tres salidas. El archivo no trae tabla de símbolos, así que la simulación muestra las direcciones tal cual.',
      en: 'Original WindLDR program: a step sequence M0000 → M0010 that advances with inputs I0000 to I0010 and drives three outputs. The file has no symbol table, so the simulation shows the raw addresses.',
    },
    labels: {}, plant: null,
  },
  {
    id: 'puerta', brand: 'idec', file: 'Puerta Automática.LDR', il: IDEC_IL['Puerta Automática.LDR'],
    title: { es: 'Puerta automática', en: 'Automatic door' },
    desc: {
      es: 'Programa original de WindLDR: con I0000 e I0001 activos pasa de M0000 a M0001, y si I0002 no se activa, el temporizador T000 la devuelve al estado inicial a los 50 s (preset 500 × 0,1 s). Usá ×10 para no esperar tanto.',
      en: 'Original WindLDR program: with I0000 and I0001 on it moves from M0000 to M0001, and if I0002 stays off, timer T000 brings it back after 50 s (preset 500 × 0.1 s). Use ×10 to speed it up.',
    },
    labels: {}, plant: null,
  },

  // ---------- Siemens STEP 7 (proyecto "ASCENSORES Y GRUA") ----------
  {
    id: 's7-ascensor2', brand: 'siemens', file: 'ASCENSORES Y GRUA.s7p · OB1',
    title: { es: 'Ascensor de 2 pisos', en: '2-floor elevator' },
    desc: {
      es: 'Reconstruido a partir de los títulos y comentarios de red del proyecto STEP 7. Las entradas son las del proyecto; las salidas Q0.0 y Q0.1 se asignaron para la simulación porque el proyecto no las documenta.',
      en: 'Rebuilt from the network titles and comments of the STEP 7 project. Inputs are the project\'s own; outputs Q0.0 and Q0.1 were assigned for the simulation because the project does not document them.',
    },
    networks: [
      { title: 'ASCENSOR DE DOS PISOS (SUBE)', comment: 'I0.0 = sensor del piso A, I0.1 = pulsador del piso B', il: ['LOD I0.0', 'AND I0.1', 'OR Q0.0', 'ANDN I0.2', 'ANDN Q0.1', 'OUT Q0.0'] },
      { title: 'ASCENSOR DE DOS PISOS (BAJA)', comment: 'I0.2 = sensor del piso B, I0.3 = pulsador del piso A', il: ['LOD I0.2', 'AND I0.3', 'OR Q0.1', 'ANDN I0.0', 'ANDN Q0.0', 'OUT Q0.1'] },
    ],
    labels: {
      'I0.0': ['Sensor piso A', 'Floor A sensor', 'sym'], 'I0.1': ['Pulsador piso B', 'Floor B button', 'sym'],
      'I0.2': ['Sensor piso B', 'Floor B sensor', 'sym'], 'I0.3': ['Pulsador piso A', 'Floor A button', 'sym'],
      'Q0.0': ['Motor sube', 'Motor up', 'ded'], 'Q0.1': ['Motor baja', 'Motor down', 'ded'],
    },
    plant: { type: 'elevator', floors: 2, sensors: ['I0.0', 'I0.2'], buttons: ['I0.3', 'I0.1'], up: 'Q0.0', down: 'Q0.1' },
    buttons: ['I0.1', 'I0.3'],
  },
  {
    id: 's7-ascensor3', brand: 'siemens', file: 'ASCENSORES Y GRUA.s7p · OB1',
    title: { es: 'Ascensor de 3 pisos', en: '3-floor elevator' },
    desc: {
      es: 'Reconstruido a partir de las seis redes del proyecto STEP 7 (A→B, A→C, B→A, B→C, C→A, C→B). Cada red enclava un movimiento; la última red, agregada para la simulación, junta los movimientos en las salidas del motor.',
      en: 'Rebuilt from the six networks of the STEP 7 project (A→B, A→C, B→A, B→C, C→A, C→B). Each network latches one move; the last network, added for the simulation, combines the moves into the motor outputs.',
    },
    networks: [
      { title: 'ASCENSOR DE 3 PISOS (PISO A HASTA PISO B)', comment: '', il: ['LOD I0.0', 'AND I0.1', 'OR M1.0', 'ANDN I0.2', 'OUT M1.0'] },
      { title: 'ASCENSOR DE 3 PISOS (PISO A HASTA PISO C)', comment: 'I0.4 - pulsador del piso C, I0.5 = sensor del piso C', il: ['LOD I0.0', 'AND I0.4', 'OR M1.1', 'ANDN I0.5', 'OUT M1.1'] },
      { title: 'ASCENSOR DE 3 PISOS (PISO B A PISO A)', comment: '', il: ['LOD I0.2', 'AND I0.3', 'OR M1.2', 'ANDN I0.0', 'OUT M1.2'] },
      { title: 'ASCENSOR DE 3 PISOS (PISO B A PISO C)', comment: '', il: ['LOD I0.2', 'AND I0.4', 'OR M1.3', 'ANDN I0.5', 'OUT M1.3'] },
      { title: 'ASCENSOR DE 3 PISOS (PISO C A PISO A)', comment: '', il: ['LOD I0.5', 'AND I0.3', 'OR M1.4', 'ANDN I0.0', 'OUT M1.4'] },
      { title: 'ASCENSOR DE 3 PISOS (PISO C A PISO B)', comment: '', il: ['LOD I0.5', 'AND I0.1', 'OR M1.5', 'ANDN I0.2', 'OUT M1.5'] },
      { title: { es: 'SALIDAS DEL MOTOR (agregada para la simulación)', en: 'MOTOR OUTPUTS (added for the simulation)' }, comment: '', added: true, il: ['LOD M1.0', 'OR M1.1', 'OR M1.3', 'OUT Q0.0', 'LOD M1.2', 'OR M1.4', 'OR M1.5', 'OUT Q0.1'] },
    ],
    labels: {
      'I0.0': ['Sensor piso A', 'Floor A sensor', 'sym'], 'I0.1': ['Pulsador piso B', 'Floor B button', 'sym'], 'I0.2': ['Sensor piso B', 'Floor B sensor', 'sym'],
      'I0.3': ['Pulsador piso A', 'Floor A button', 'sym'], 'I0.4': ['Pulsador piso C', 'Floor C button', 'sym'], 'I0.5': ['Sensor piso C', 'Floor C sensor', 'sym'],
      'M1.0': ['A → B', 'A → B', 'ded'], 'M1.1': ['A → C', 'A → C', 'ded'], 'M1.2': ['B → A', 'B → A', 'ded'], 'M1.3': ['B → C', 'B → C', 'ded'], 'M1.4': ['C → A', 'C → A', 'ded'], 'M1.5': ['C → B', 'C → B', 'ded'],
      'Q0.0': ['Motor sube', 'Motor up', 'ded'], 'Q0.1': ['Motor baja', 'Motor down', 'ded'],
    },
    plant: { type: 'elevator', floors: 3, sensors: ['I0.0', 'I0.2', 'I0.5'], buttons: ['I0.3', 'I0.1', 'I0.4'], up: 'Q0.0', down: 'Q0.1' },
    buttons: ['I0.1', 'I0.3', 'I0.4'],
  },
  {
    id: 's7-grua', brand: 'siemens', file: 'ASCENSORES Y GRUA.s7p · FC',
    title: { es: 'Grúa con electroimán', en: 'Crane with electromagnet' },
    desc: {
      es: 'Reconstruida a partir de las redes "GRUA" del proyecto STEP 7. Ciclo 1 (pulsador A): sube, va a la derecha y baja llevando la carga con el electroimán. Ciclo 2 (pulsador B): sube, vuelve a la izquierda y baja a la posición inicial. Las salidas de los motores se asignaron para la simulación.',
      en: 'Rebuilt from the "GRUA" networks of the STEP 7 project. Cycle 1 (button A): it goes up, right and down carrying the load with the magnet. Cycle 2 (button B): up, back left and down to the start position. Motor outputs were assigned for the simulation.',
    },
    networks: [
      { title: 'PRIMER MOVIMIENTO DEL CICLO 1', comment: 'I0.0 = pulsador A, I0.1 = sensor abajo, I0.2 = sensor izquierda', il: ['LOD I0.0', 'AND I0.1', 'AND I0.2', 'SET M2.0', 'RST M2.5'] },
      { title: 'SEGUNDO MOVIMIENTO DEL CICLO 1', comment: 'I0.3 = sensor arriba, en esta etapa se posiciona a la izquierda aun', il: ['LOD M2.0', 'AND I0.3', 'SET M2.1', 'RST M2.0'] },
      { title: 'TERCER MOVIMIENTO DEL CICLO 1', comment: 'I0.4 = sensor derecha', il: ['LOD M2.1', 'AND I0.4', 'SET M2.2', 'RST M2.1'] },
      { title: 'COMIENZA EL CICLO 2', comment: 'I0.5 = pulsador B, parte de la posicion de reposo de abajo-derecha', il: ['LOD I0.5', 'AND I0.1', 'AND I0.4', 'SET M2.3', 'RST M2.2'] },
      { title: 'SEGUNDO MOVIMIENTO DEL CICLO 2', comment: 'se desplaza desde arriba-derecha hacia arriba-izquierda', il: ['LOD M2.3', 'AND I0.3', 'SET M2.4', 'RST M2.3'] },
      { title: 'ULTIMO MOVIMIENTO DEL CICLO 2: RETORNA POSICION INICIAL', comment: '', il: ['LOD M2.4', 'AND I0.2', 'SET M2.5', 'RST M2.4'] },
      { title: 'MEMORIAS DEL CICLO 1 CONECTADAS AL ELECTROIMAN', comment: 'Q0 = salida del PLC que representa el electroiman que se activa en ciclo 1', il: ['LOD M2.0', 'OR M2.1', 'OR M2.2', 'OUT Q0.0'] },
      { title: { es: 'SALIDAS DE LOS MOTORES (agregada para la simulación)', en: 'MOTOR OUTPUTS (added for the simulation)' }, comment: '', added: true,
        il: ['LOD M2.0', 'OR M2.3', 'ANDN I0.3', 'OUT Q0.1', 'LOD M2.2', 'OR M2.5', 'ANDN I0.1', 'OUT Q0.2', 'LOD M2.1', 'ANDN I0.4', 'OUT Q0.4', 'LOD M2.4', 'ANDN I0.2', 'OUT Q0.3'] },
    ],
    labels: {
      'I0.0': ['Pulsador A', 'Button A', 'sym'], 'I0.1': ['Sensor abajo', 'Bottom sensor', 'sym'], 'I0.2': ['Sensor izquierda', 'Left sensor', 'sym'],
      'I0.3': ['Sensor arriba', 'Top sensor', 'sym'], 'I0.4': ['Sensor derecha', 'Right sensor', 'sym'], 'I0.5': ['Pulsador B', 'Button B', 'sym'],
      'Q0.0': ['Electroimán', 'Electromagnet', 'sym'], 'Q0.1': ['Subir', 'Up', 'ded'], 'Q0.2': ['Bajar', 'Down', 'ded'], 'Q0.3': ['Izquierda', 'Left', 'ded'], 'Q0.4': ['Derecha', 'Right', 'ded'],
      'M2.0': ['C1 · sube', 'C1 · up', 'ded'], 'M2.1': ['C1 · derecha', 'C1 · right', 'ded'], 'M2.2': ['C1 · baja', 'C1 · down', 'ded'],
      'M2.3': ['C2 · sube', 'C2 · up', 'ded'], 'M2.4': ['C2 · izquierda', 'C2 · left', 'ded'], 'M2.5': ['C2 · baja', 'C2 · down', 'ded'],
    },
    plant: { type: 'crane', btnA: 'I0.0', btnB: 'I0.5', bottom: 'I0.1', left: 'I0.2', top: 'I0.3', right: 'I0.4', magnet: 'Q0.0', up: 'Q0.1', down: 'Q0.2', moveLeft: 'Q0.3', moveRight: 'Q0.4' },
    buttons: ['I0.0', 'I0.5'],
  },
];

/** Lista de instrucciones completa de un programa (las redes de Siemens se concatenan). */
export function programIL(p, fixed = false) {
  if (p.networks) return p.networks.flatMap((n) => n.il);
  return fixed && p.fix ? p.fix.apply(p.il) : p.il;
}
