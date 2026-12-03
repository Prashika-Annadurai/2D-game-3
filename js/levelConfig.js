import {
  ACTIVATION_BEHAVIOURS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CISTERN_DEFAULTS,
  MECHANISM_LINK_TYPES,
  OPTICS_DEFAULTS,
  PUMP_DEFAULTS,
  TOKEN_DEFAULTS,
  TOTAL_LEVELS,
  WATER_DEFAULTS,
  WIND_DEFAULTS,
} from './config.js';

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const prop of Object.values(value)) {
      deepFreeze(prop);
    }
  }
  return value;
}

function deepClone(value) {
  if (Array.isArray(value)) {
    return value.map((item) => deepClone(item));
  }
  if (value && typeof value === 'object') {
    const copy = {};
    for (const [k, v] of Object.entries(value)) {
      copy[k] = deepClone(v);
    }
    return copy;
  }
  return value;
}

function getPumpEndpoints(pump) {
  const halfLen = (pump.length ?? PUMP_DEFAULTS.defaultLength) / 2;
  const tilt = pump.tiltAngle ?? PUMP_DEFAULTS.defaultTiltAngle;
  const ux = Math.cos(tilt);
  const uy = Math.sin(tilt);
  return {
    intakeX: pump.x - ux * halfLen,
    intakeY: pump.y - uy * halfLen,
    exitX: pump.x + ux * halfLen,
    exitY: pump.y + uy * halfLen,
  };
}

function makeParcelsAtPump(pump, count, prefix = pump.id) {
  const { intakeX, intakeY } = getPumpEndpoints(pump);
  const offsets = [
    [-12, 10],
    [4, 14],
    [-24, 18],
    [-4, 24],
    [12, 20],
    [-16, 28],
  ];
  const parcels = [];
  for (let i = 0; i < count; i++) {
    const [ox, oy] = offsets[i % offsets.length];
    parcels.push({
      id: `${prefix}-parcel-${i + 1}`,
      x: Math.round(intakeX + ox),
      y: Math.round(intakeY + oy),
      radius: WATER_DEFAULTS.defaultRadius,
    });
  }
  return parcels;
}

function makeCisternAtExit(id, name, pump, capacity, enabled = true, offsetX = 2) {
  const { exitX, exitY } = getPumpEndpoints(pump);
  return {
    id,
    name,
    x: Math.round(exitX + offsetX),
    y: Math.round(exitY - 22),
    width: CISTERN_DEFAULTS.defaultWidth,
    height: CISTERN_DEFAULTS.defaultHeight,
    capacity,
    enabled,
  };
}

function makeCascadeChain({
  pump1Id,
  pump1Label,
  pump1X,
  pump1Y,
  pump1Speed = 3.8,
  pump1Enabled = true,
  basinId,
  basinName,
  basinCapacity = 3,
  pump2Id,
  pump2Label,
  pump2Speed = 3.8,
  pump2Enabled = true,
  cisternId,
  cisternName,
  cisternCapacity = 3,
  cisternEnabled = true,
}) {
  const pump1 = {
    id: pump1Id,
    label: pump1Label,
    x: pump1X,
    y: pump1Y,
    length: 170,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: pump1Speed,
    enabled: pump1Enabled,
  };
  const { exitX: exitX1, exitY: exitY1 } = getPumpEndpoints(pump1);
  const basin = {
    id: basinId,
    name: basinName,
    x: Math.round(exitX1 - 8),
    y: Math.round(exitY1 - 12),
    width: 76,
    height: 48,
    capacity: basinCapacity,
    enabled: true,
  };
  const pump2 = {
    id: pump2Id,
    label: pump2Label,
    x: basin.x + 115,
    y: basin.y - 12,
    length: 170,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: pump2Speed,
    enabled: pump2Enabled,
  };
  const cistern = makeCisternAtExit(
    cisternId,
    cisternName,
    pump2,
    cisternCapacity,
    cisternEnabled
  );
  return { pump1, basin, pump2, cistern };
}

/** LEVEL 1 — First Light (Easy): Single pump, direct lift, calm weather. */
function buildLevel1() {
  const pump = {
    id: 'pump-west',
    label: 'SCREW-PUMP A',
    x: 440,
    y: 310,
    length: 190,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.8,
    enabled: true,
  };
  return {
    id: 'level-01',
    number: 1,
    name: 'First Light',
    description: 'Select the Archimedes screw-pump and lift water into the upper cistern.',
    difficulty: 'Easy',
    objective: {
      requiredDeliveries: 3,
      requiredLitPrisms: 0,
      description: 'Lift 3 water parcels into Cistern A.',
    },
    pumps: [pump],
    prisms: [],
    parcels: makeParcelsAtPump(pump, 3),
    cisterns: [makeCisternAtExit('cistern-a', 'CISTERN A', pump, 3)],
    wind: {
      enabled: false,
      direction: 1,
      calmDuration: 4.0,
      warningDuration: 1.5,
      gustDuration: 2.0,
      maxStrength: 0,
      rampTime: 0.4,
      waterDriftFactor: 0,
    },
    ledges: [],
    tokens: [],
  };
}

/** LEVEL 2 — The Storm Warning (Easy-Med): Strong westbound wind drifts discharged water. */
function buildLevel2() {
  const pump = {
    id: 'pump-west',
    label: 'SCREW-PUMP A',
    x: 430,
    y: 315,
    length: 190,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.6,
    enabled: true,
  };
  return {
    id: 'level-02',
    number: 2,
    name: 'The Storm Warning',
    description: 'Westbound gusts blow airborne water backward. Time discharges during calm windows!',
    difficulty: 'Easy',
    objective: {
      requiredDeliveries: 3,
      requiredLitPrisms: 0,
      description: 'Deliver 3 parcels while avoiding westbound gust drift.',
    },
    pumps: [pump],
    prisms: [],
    parcels: makeParcelsAtPump(pump, 5),
    cisterns: [makeCisternAtExit('cistern-a', 'CISTERN A', pump, 3, true, 2)],
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.8,
      warningDuration: 1.4,
      gustDuration: 2.2,
      maxStrength: 235,
      rampTime: 0.35,
      waterDriftFactor: 0.95,
    },
    ledges: [
      { id: 'ledge-watch', x: 270, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 1.0 },
    ],
    tokens: [
      { id: 'token-watch', label: 'T1', x: 315, y: 88, width: 24, height: 24, mass: 1.0, windResistance: 1.0, respawnDelay: 1.6, ledgeId: 'ledge-watch', draggable: false },
    ],
  };
}

/** LEVEL 3 — Turning Tides (Medium): Two-stage pump cascade via intermediate basin. */
function buildLevel3() {
  const { pump1, basin, pump2, cistern } = makeCascadeChain({
    pump1Id: 'pump-lower',
    pump1Label: 'LOWER PUMP',
    pump1X: 365,
    pump1Y: 365,
    pump1Speed: 3.8,
    basinId: 'basin-mid',
    basinName: 'RELAY BASIN',
    basinCapacity: 4,
    pump2Id: 'pump-upper',
    pump2Label: 'UPPER PUMP',
    pump2Speed: 3.8,
    cisternId: 'cistern-high',
    cisternName: 'HIGH CISTERN',
    cisternCapacity: 4,
  });
  return {
    id: 'level-03',
    number: 3,
    name: 'Turning Tides',
    description: 'Two-stage water relay: lift sea water into the Relay Basin, then pump it higher.',
    difficulty: 'Medium',
    objective: {
      requiredDeliveries: 4,
      requiredLitPrisms: 0,
      description: 'Route 4 parcels through the Relay Basin into High Cistern.',
    },
    pumps: [pump1, pump2],
    prisms: [],
    parcels: makeParcelsAtPump(pump1, 4),
    cisterns: [cistern],
    intermediateBasins: [basin],
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 3.5,
      warningDuration: 1.5,
      gustDuration: 2.0,
      maxStrength: 140,
      rampTime: 0.45,
      waterDriftFactor: 0,
    },
    ledges: [],
    tokens: [],
  };
}

/** LEVEL 4 — Prism Passage (Medium): Optical relay activates a locked screw-pump. */
function buildLevel4() {
  const pump = {
    id: 'pump-gated',
    label: 'SOLAR PUMP',
    x: 560,
    y: 335,
    length: 190,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.8,
    enabled: false,
  };
  return {
    id: 'level-04',
    number: 4,
    name: 'Prism Passage',
    description: 'Align the 2-prism optical relay onto the Receiver to unlock the Solar Pump.',
    difficulty: 'Medium',
    objective: {
      requiredDeliveries: 3,
      requiredLitPrisms: 2,
      description: 'Bounce the beam to Receiver A, then deliver 3 water parcels.',
    },
    pumps: [pump],
    prisms: [
      { id: 'prism-alpha', label: 'PRISM A', x: 370, y: OPTICS_DEFAULTS.sourceY, angle: 0.45, enabled: true },
      { id: 'prism-beta', label: 'PRISM B', x: 560, y: 210, angle: 0.9, enabled: true },
    ],
    opticalReceivers: [
      {
        id: 'rec-solar',
        label: 'REC A',
        x: 780,
        y: 210,
        radius: 22,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-gated', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
    parcels: makeParcelsAtPump(pump, 3),
    cisterns: [makeCisternAtExit('cistern-a', 'CISTERN A', pump, 3)],
    wind: {
      enabled: false,
      direction: 1,
      calmDuration: 4.0,
      warningDuration: 1.5,
      gustDuration: 2.0,
      maxStrength: 0,
      rampTime: 0.4,
      waterDriftFactor: 0,
    },
    ledges: [],
    tokens: [],
  };
}

/** LEVEL 5 — Rising Reservoir (Hard): Two independent cascades with tight cistern capacities. */
function buildLevel5() {
  const chainA = makeCascadeChain({
    pump1Id: 'pump-a1',
    pump1Label: 'PUMP A1',
    pump1X: 345,
    pump1Y: 365,
    pump1Speed: 3.6,
    basinId: 'basin-a',
    basinName: 'BASIN A',
    basinCapacity: 2,
    pump2Id: 'pump-a2',
    pump2Label: 'PUMP A2',
    pump2Speed: 3.6,
    cisternId: 'cistern-a',
    cisternName: 'CISTERN A',
    cisternCapacity: 2,
  });
  const chainB = makeCascadeChain({
    pump1Id: 'pump-b1',
    pump1Label: 'PUMP B1',
    pump1X: 605,
    pump1Y: 425,
    pump1Speed: 3.2,
    basinId: 'basin-b',
    basinName: 'BASIN B',
    basinCapacity: 3,
    pump2Id: 'pump-b2',
    pump2Label: 'PUMP B2',
    pump2Speed: 3.2,
    cisternId: 'cistern-b',
    cisternName: 'CISTERN B',
    cisternCapacity: 3,
  });
  return {
    id: 'level-05',
    number: 5,
    name: 'Rising Reservoir',
    description: 'Manage dual reservoir cascades and split capacity limits (2 + 3 parcels).',
    difficulty: 'Hard',
    objective: {
      requiredDeliveries: 5,
      requiredLitPrisms: 0,
      description: 'Fill Cistern A (2) and Cistern B (3) across both basin lines.',
    },
    pumps: [chainA.pump1, chainA.pump2, chainB.pump1, chainB.pump2],
    prisms: [],
    parcels: [
      ...makeParcelsAtPump(chainA.pump1, 2, 'lineA'),
      ...makeParcelsAtPump(chainB.pump1, 3, 'lineB'),
    ],
    cisterns: [chainA.cistern, chainB.cistern],
    intermediateBasins: [chainA.basin, chainB.basin],
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 3.0,
      warningDuration: 1.4,
      gustDuration: 2.0,
      maxStrength: 165,
      rampTime: 0.4,
      waterDriftFactor: 0.45,
    },
    ledges: [],
    tokens: [],
  };
}

/** LEVEL 6 — Fogbound Coast (Hard): Optical receiver + strong wind drift on water. */
function buildLevel6() {
  const pump = {
    id: 'pump-coast',
    label: 'COAST PUMP',
    x: 470,
    y: 340,
    length: 190,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.5,
    enabled: false,
  };
  return {
    id: 'level-06',
    number: 6,
    name: 'Fogbound Coast',
    description: 'Route the beacon to Receiver A to unlock the pump, then time lifts between gales.',
    difficulty: 'Hard',
    objective: {
      requiredDeliveries: 4,
      requiredLitPrisms: 2,
      description: 'Activate Receiver A and deliver 4 parcels between gusts.',
    },
    pumps: [pump],
    prisms: [
      { id: 'prism-alpha', label: 'PRISM A', x: 360, y: OPTICS_DEFAULTS.sourceY, angle: -0.35, enabled: true },
      { id: 'prism-beta', label: 'PRISM B', x: 590, y: 148, angle: 0.85, enabled: true },
    ],
    opticalReceivers: [
      {
        id: 'rec-coast',
        label: 'REC A',
        x: 780,
        y: 220,
        radius: 22,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-coast', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
    parcels: makeParcelsAtPump(pump, 5),
    cisterns: [makeCisternAtExit('cistern-a', 'CISTERN A', pump, 4, true, 2)],
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.4,
      warningDuration: 1.3,
      gustDuration: 2.3,
      maxStrength: 230,
      rampTime: 0.35,
      waterDriftFactor: 0.9,
    },
    ledges: [],
    tokens: [],
  };
}

/** LEVEL 7 — Unsteady Ledges (Hard): Drag two tokens onto an unguarded pressure switch in wind. */
function buildLevel7() {
  const pump = {
    id: 'pump-main',
    label: 'GATE PUMP',
    x: 540,
    y: 335,
    length: 190,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.6,
    enabled: false,
  };
  return {
    id: 'level-07',
    number: 7,
    name: 'Unsteady Ledges',
    description: 'Drag both counterweight tokens (0.7 + 0.7) onto Switch A while gusts sweep the ledge.',
    difficulty: 'Hard',
    objective: {
      requiredDeliveries: 4,
      requiredLitPrisms: 0,
      description: 'Hold Switch A (1.2 wt) to power Gate Pump and deliver 4 parcels.',
    },
    pumps: [pump],
    prisms: [],
    parcels: makeParcelsAtPump(pump, 4),
    cisterns: [makeCisternAtExit('cistern-a', 'CISTERN A', pump, 4)],
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 2.6,
      warningDuration: 1.4,
      gustDuration: 2.2,
      maxStrength: 205,
      rampTime: 0.4,
      waterDriftFactor: 0,
    },
    ledges: [
      { id: 'ledge-safe', x: 260, y: 190, width: 120, height: 14, guardLeft: true, guardRight: true, windExposure: 0.8 },
      { id: 'ledge-switch', x: 350, y: 112, width: 165, height: 14, guardLeft: false, guardRight: false, windExposure: 1.1 },
    ],
    tokens: [
      { id: 'tok-1', label: 'T1', x: 280, y: 166, width: 24, height: 24, mass: 0.7, windResistance: 1.0, respawnDelay: 1.5, ledgeId: 'ledge-safe', draggable: true },
      { id: 'tok-2', label: 'T2', x: 325, y: 166, width: 24, height: 24, mass: 0.7, windResistance: 1.0, respawnDelay: 1.5, ledgeId: 'ledge-safe', draggable: true },
    ],
    pressureSwitches: [
      {
        id: 'sw-gate',
        label: 'SW A',
        x: 395,
        y: 102,
        width: 64,
        height: 12,
        minimumWeight: 1.2,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-main', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
  };
}

/** LEVEL 8 — Twin Cisterns (Very Hard): Two cisterns gated separately by optical receiver & switch. */
function buildLevel8() {
  const chainA = makeCascadeChain({
    pump1Id: 'pump-a1',
    pump1Label: 'PUMP A1',
    pump1X: 355,
    pump1Y: 365,
    pump1Speed: 3.6,
    basinId: 'basin-a',
    basinName: 'BASIN A',
    basinCapacity: 3,
    pump2Id: 'pump-a2',
    pump2Label: 'OPTIC PUMP',
    pump2Speed: 3.6,
    pump2Enabled: false,
    cisternId: 'cistern-a',
    cisternName: 'CISTERN A',
    cisternCapacity: 3,
  });
  const pumpB = {
    id: 'pump-b',
    label: 'WEIGHT PUMP',
    x: 745,
    y: 385,
    length: 170,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.5,
    enabled: false,
  };
  return {
    id: 'level-08',
    number: 8,
    name: 'Twin Cisterns',
    description: 'Unlock Optic Pump via Prism Relay and Weight Pump via Switch A to fill both cisterns.',
    difficulty: 'Very Hard',
    objective: {
      requiredDeliveries: 6,
      requiredLitPrisms: 2,
      description: 'Fill Cistern A (3) & Cistern B (3) using optical and switch routes.',
    },
    pumps: [chainA.pump1, chainA.pump2, pumpB],
    prisms: [
      { id: 'prism-alpha', label: 'PRISM A', x: 370, y: OPTICS_DEFAULTS.sourceY, angle: 0.35, enabled: true },
      { id: 'prism-beta', label: 'PRISM B', x: 610, y: 148, angle: -0.6, enabled: true },
    ],
    opticalReceivers: [
      {
        id: 'rec-optic',
        label: 'REC A',
        x: 825,
        y: 148,
        radius: 20,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-a2', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
    parcels: [
      ...makeParcelsAtPump(chainA.pump1, 3, 'west'),
      ...makeParcelsAtPump(pumpB, 3, 'east'),
    ],
    cisterns: [
      chainA.cistern,
      makeCisternAtExit('cistern-b', 'CISTERN B', pumpB, 3),
    ],
    intermediateBasins: [chainA.basin],
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.6,
      warningDuration: 1.3,
      gustDuration: 2.2,
      maxStrength: 185,
      rampTime: 0.4,
      waterDriftFactor: 0.5,
    },
    ledges: [
      { id: 'ledge-sw', x: 265, y: 108, width: 150, height: 14, guardLeft: true, guardRight: true, windExposure: 0.9 },
    ],
    tokens: [
      { id: 'tok-1', label: 'T1', x: 280, y: 84, width: 24, height: 24, mass: 1.0, windResistance: 1.0, respawnDelay: 1.5, ledgeId: 'ledge-sw', draggable: true },
    ],
    pressureSwitches: [
      {
        id: 'sw-b',
        label: 'SW B',
        x: 345,
        y: 98,
        width: 56,
        height: 12,
        minimumWeight: 1.0,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-b', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
  };
}

/** LEVEL 9 — The Lighthouse Network (Very Hard): Gated cistern + 3-prism relay + cascade + wind. */
function buildLevel9() {
  const { pump1, basin, pump2, cistern } = makeCascadeChain({
    pump1Id: 'pump-net-1',
    pump1Label: 'SEA PUMP',
    pump1X: 355,
    pump1Y: 365,
    pump1Speed: 3.6,
    basinId: 'basin-net',
    basinName: 'CENTRAL BASIN',
    basinCapacity: 5,
    pump2Id: 'pump-net-2',
    pump2Label: 'TOWER PUMP',
    pump2Speed: 3.4,
    pump2Enabled: false,
    cisternId: 'cistern-net',
    cisternName: 'MAIN CISTERN',
    cisternCapacity: 5,
    cisternEnabled: false,
  });
  return {
    id: 'level-09',
    number: 9,
    name: 'The Lighthouse Network',
    description: 'Align all 3 prisms to power Tower Pump, place T1 on Switch A to open Main Cistern, and beat the gusts.',
    difficulty: 'Very Hard',
    objective: {
      requiredDeliveries: 5,
      requiredLitPrisms: 3,
      description: 'Power Tower Pump (3 prisms), open Main Cistern (Switch A), and deliver 5 parcels.',
    },
    pumps: [pump1, pump2],
    prisms: [
      { id: 'prism-alpha', label: 'PRISM A', x: 350, y: OPTICS_DEFAULTS.sourceY, angle: 0.3, enabled: true },
      { id: 'prism-beta', label: 'PRISM B', x: 540, y: 148, angle: -0.45, enabled: true },
      { id: 'prism-gamma', label: 'PRISM C', x: 720, y: 148, angle: 0.7, enabled: true },
    ],
    opticalReceivers: [
      {
        id: 'rec-net',
        label: 'REC NET',
        x: 865,
        y: 148,
        radius: 20,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-net-2', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
    parcels: makeParcelsAtPump(pump1, 6),
    cisterns: [cistern],
    intermediateBasins: [basin],
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.3,
      warningDuration: 1.2,
      gustDuration: 2.3,
      maxStrength: 215,
      rampTime: 0.35,
      waterDriftFactor: 0.75,
    },
    ledges: [
      { id: 'ledge-net', x: 260, y: 108, width: 155, height: 14, guardLeft: false, guardRight: true, windExposure: 1.0 },
    ],
    tokens: [
      { id: 'tok-1', label: 'T1', x: 375, y: 84, width: 24, height: 24, mass: 1.5, windResistance: 1.8, respawnDelay: 1.5, ledgeId: 'ledge-net', draggable: true },
    ],
    pressureSwitches: [
      {
        id: 'sw-cistern',
        label: 'CISTERN SW',
        x: 260,
        y: 98,
        width: 72,
        height: 12,
        minimumWeight: 1.0,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.CISTERN, targetId: 'cistern-net', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
  };
}

/** LEVEL 10 — Beacon & Brine (Expert): Full multi-stage synthesis of all systems. */
function buildLevel10() {
  const chainA = makeCascadeChain({
    pump1Id: 'pump-10-a1',
    pump1Label: 'WEST INTAKE',
    pump1X: 350,
    pump1Y: 365,
    pump1Speed: 3.5,
    basinId: 'basin-10',
    basinName: 'SURGE BASIN',
    basinCapacity: 3,
    pump2Id: 'pump-10-a2',
    pump2Label: 'BEACON PUMP',
    pump2Speed: 3.4,
    pump2Enabled: false,
    cisternId: 'cistern-10-a',
    cisternName: 'WEST CISTERN',
    cisternCapacity: 3,
  });
  const pumpEast = {
    id: 'pump-10-east',
    label: 'TIDAL PUMP',
    x: 750,
    y: 390,
    length: 170,
    radius: PUMP_DEFAULTS.defaultRadius,
    tiltAngle: PUMP_DEFAULTS.defaultTiltAngle,
    speed: 3.3,
    enabled: false,
  };
  return {
    id: 'level-10',
    number: 10,
    name: 'Beacon & Brine',
    description: 'Master all systems: align the 3-prism relay, hold Switch A with both tokens, and time lifts in gale winds.',
    difficulty: 'Expert',
    objective: {
      requiredDeliveries: 6,
      requiredLitPrisms: 3,
      description: 'Light 3 prisms, power both routes, and fill West & East Cisterns (6 total).',
    },
    pumps: [chainA.pump1, chainA.pump2, pumpEast],
    prisms: [
      { id: 'prism-alpha', label: 'PRISM A', x: 360, y: OPTICS_DEFAULTS.sourceY, angle: 0.38, enabled: true },
      { id: 'prism-beta', label: 'PRISM B', x: 560, y: 148, angle: 0.42, enabled: true },
      { id: 'prism-gamma', label: 'PRISM C', x: 740, y: 148, angle: -0.5, enabled: true },
    ],
    opticalReceivers: [
      {
        id: 'rec-master',
        label: 'REC MASTER',
        x: 880,
        y: 148,
        radius: 20,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-10-a2', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
    parcels: [
      ...makeParcelsAtPump(chainA.pump1, 3, 'west'),
      ...makeParcelsAtPump(pumpEast, 4, 'east'),
    ],
    cisterns: [
      chainA.cistern,
      makeCisternAtExit('cistern-10-b', 'EAST CISTERN', pumpEast, 3, true, 2),
    ],
    intermediateBasins: [chainA.basin],
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 2.2,
      warningDuration: 1.2,
      gustDuration: 2.4,
      maxStrength: 230,
      rampTime: 0.35,
      waterDriftFactor: 0.85,
    },
    ledges: [
      { id: 'ledge-10', x: 255, y: 108, width: 195, height: 14, guardLeft: true, guardRight: true, windExposure: 0.85 },
    ],
    tokens: [
      { id: 'tok-10-1', label: 'T1', x: 268, y: 84, width: 24, height: 24, mass: 0.7, windResistance: 1.0, respawnDelay: 1.4, ledgeId: 'ledge-10', draggable: true },
      { id: 'tok-10-2', label: 'T2', x: 300, y: 84, width: 24, height: 24, mass: 0.7, windResistance: 1.0, respawnDelay: 1.4, ledgeId: 'ledge-10', draggable: true },
    ],
    pressureSwitches: [
      {
        id: 'sw-10',
        label: 'TIDAL SW',
        x: 360,
        y: 98,
        width: 90,
        height: 12,
        minimumWeight: 1.3,
        enabled: true,
        mechanismLinks: [
          { targetType: MECHANISM_LINK_TYPES.SCREW_PUMP, targetId: 'pump-10-east', behaviour: ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT },
        ],
      },
    ],
  };
}

const RAW_LEVELS = [
  buildLevel1(),
  buildLevel2(),
  buildLevel3(),
  buildLevel4(),
  buildLevel5(),
  buildLevel6(),
  buildLevel7(),
  buildLevel8(),
  buildLevel9(),
  buildLevel10(),
];

function assertCondition(condition, levelId, field, message) {
  if (!condition) {
    throw new Error(`[Level ${levelId}] ${field}: ${message}`);
  }
}

function assertUniqueIds(items, levelId, field) {
  const seen = new Set();
  for (const item of items) {
    assertCondition(
      item && typeof item.id === 'string' && item.id.trim().length > 0,
      levelId,
      field,
      'each object must have a non-empty string id'
    );
    assertCondition(!seen.has(item.id), levelId, field, `duplicate id "${item.id}"`);
    seen.add(item.id);
  }
  return seen;
}

function assertInCanvas(x, y, levelId, field) {
  assertCondition(
    Number.isFinite(x) && x >= 0 && x <= CANVAS_WIDTH,
    levelId,
    field,
    `x (${x}) must be within 0..${CANVAS_WIDTH}`
  );
  assertCondition(
    Number.isFinite(y) && y >= 0 && y <= CANVAS_HEIGHT,
    levelId,
    field,
    `y (${y}) must be within 0..${CANVAS_HEIGHT}`
  );
}

/**
 * Validates a single level configuration object and throws descriptive errors on failure.
 */
export function validateLevelConfig(level, seenLevelIds = null) {
  const levelId = level?.id ?? 'unknown';
  assertCondition(
    level && typeof level === 'object',
    levelId,
    'root',
    'level configuration must be an object'
  );
  assertCondition(
    typeof level.id === 'string' && level.id.trim().length > 0,
    levelId,
    'id',
    'required non-empty string'
  );
  if (seenLevelIds) {
    assertCondition(!seenLevelIds.has(level.id), levelId, 'id', 'duplicate level id');
    seenLevelIds.add(level.id);
  }
  assertCondition(
    Number.isInteger(level.number) && level.number >= 1 && level.number <= TOTAL_LEVELS,
    levelId,
    'number',
    `must be an integer between 1 and ${TOTAL_LEVELS}`
  );
  assertCondition(
    typeof level.name === 'string' && level.name.trim().length > 0,
    levelId,
    'name',
    'required non-empty string'
  );
  assertCondition(
    typeof level.description === 'string' && level.description.trim().length > 0,
    levelId,
    'description',
    'required non-empty string'
  );
  assertCondition(
    typeof level.difficulty === 'string' && level.difficulty.trim().length > 0,
    levelId,
    'difficulty',
    'required non-empty string'
  );

  // Objective
  assertCondition(
    level.objective && Number.isInteger(level.objective.requiredDeliveries) && level.objective.requiredDeliveries >= 1,
    levelId,
    'objective.requiredDeliveries',
    'must be a positive integer'
  );

  // Pumps
  assertCondition(Array.isArray(level.pumps) && level.pumps.length >= 1, levelId, 'pumps', 'must contain at least 1 pump');
  assertUniqueIds(level.pumps, levelId, 'pumps');
  for (const p of level.pumps) {
    assertInCanvas(p.x, p.y, levelId, `pumps.${p.id}`);
    assertCondition(Number.isFinite(p.length) && p.length > 0, levelId, `pumps.${p.id}.length`, 'must be > 0');
    assertCondition(Number.isFinite(p.radius) && p.radius > 0, levelId, `pumps.${p.id}.radius`, 'must be > 0');
    assertCondition(Number.isFinite(p.speed) && p.speed > 0, levelId, `pumps.${p.id}.speed`, 'must be > 0');
  }

  // Prisms
  assertCondition(Array.isArray(level.prisms), levelId, 'prisms', 'must be an array');
  assertUniqueIds(level.prisms, levelId, 'prisms');
  const reqLit = level.objective.requiredLitPrisms ?? 0;
  assertCondition(
    Number.isInteger(reqLit) && reqLit >= 0 && reqLit <= level.prisms.length,
    levelId,
    'objective.requiredLitPrisms',
    `must be an integer between 0 and prisms.length (${level.prisms.length})`
  );
  for (const pr of level.prisms) {
    assertInCanvas(pr.x, pr.y, levelId, `prisms.${pr.id}`);
    assertCondition(Number.isFinite(pr.angle), levelId, `prisms.${pr.id}.angle`, 'must be finite');
  }

  // Parcels
  assertCondition(
    Array.isArray(level.parcels) && level.parcels.length >= level.objective.requiredDeliveries,
    levelId,
    'parcels',
    'must have at least as many parcels as objective.requiredDeliveries'
  );
  assertUniqueIds(level.parcels, levelId, 'parcels');
  for (const wp of level.parcels) {
    assertInCanvas(wp.x, wp.y, levelId, `parcels.${wp.id}`);
  }

  // Cisterns
  assertCondition(Array.isArray(level.cisterns) && level.cisterns.length >= 1, levelId, 'cisterns', 'must contain at least 1 cistern');
  assertUniqueIds(level.cisterns, levelId, 'cisterns');
  let totalCapacity = 0;
  for (const c of level.cisterns) {
    assertInCanvas(c.x, c.y, levelId, `cisterns.${c.id}`);
    assertCondition(Number.isFinite(c.width) && c.width > 0, levelId, `cisterns.${c.id}.width`, 'must be > 0');
    assertCondition(Number.isFinite(c.height) && c.height > 0, levelId, `cisterns.${c.id}.height`, 'must be > 0');
    assertCondition(Number.isInteger(c.capacity) && c.capacity >= 1, levelId, `cisterns.${c.id}.capacity`, 'must be a positive integer');
    totalCapacity += c.capacity;
  }
  assertCondition(
    totalCapacity >= level.objective.requiredDeliveries,
    levelId,
    'cisterns',
    'total cistern capacity must be >= objective.requiredDeliveries'
  );

  // Optional intermediate basins
  if (level.intermediateBasins !== undefined) {
    assertCondition(
      Array.isArray(level.intermediateBasins),
      levelId,
      'intermediateBasins',
      'must be an array when provided'
    );
    assertUniqueIds(level.intermediateBasins, levelId, 'intermediateBasins');
    for (const b of level.intermediateBasins) {
      assertInCanvas(b.x, b.y, levelId, `intermediateBasins.${b.id}`);
      assertCondition(
        Number.isFinite(b.width) && b.width > 0,
        levelId,
        `intermediateBasins.${b.id}.width`,
        'must be > 0'
      );
      assertCondition(
        Number.isFinite(b.height) && b.height > 0,
        levelId,
        `intermediateBasins.${b.id}.height`,
        'must be > 0'
      );
      assertCondition(
        Number.isInteger(b.capacity) && b.capacity >= 1,
        levelId,
        `intermediateBasins.${b.id}.capacity`,
        'must be a positive integer'
      );
    }
  }

  // Wind
  const w = level.wind;
  assertCondition(w && typeof w === 'object', levelId, 'wind', 'required wind configuration');
  assertCondition(w.direction === 1 || w.direction === -1, levelId, 'wind.direction', 'must be 1 or -1');
  assertCondition(Number.isFinite(w.calmDuration) && w.calmDuration > 0, levelId, 'wind.calmDuration', 'must be > 0');
  assertCondition(Number.isFinite(w.warningDuration) && w.warningDuration > 0, levelId, 'wind.warningDuration', 'must be > 0');
  assertCondition(Number.isFinite(w.gustDuration) && w.gustDuration > 0, levelId, 'wind.gustDuration', 'must be > 0');
  assertCondition(Number.isFinite(w.maxStrength) && w.maxStrength >= 0, levelId, 'wind.maxStrength', 'must be >= 0');
  assertCondition(Number.isFinite(w.rampTime) && w.rampTime > 0, levelId, 'wind.rampTime', 'must be > 0');

  // Ledges & Tokens
  assertCondition(Array.isArray(level.ledges), levelId, 'ledges', 'must be an array');
  const ledgeIds = assertUniqueIds(level.ledges, levelId, 'ledges');
  for (const l of level.ledges) {
    assertInCanvas(l.x, l.y, levelId, `ledges.${l.id}`);
    assertCondition(Number.isFinite(l.width) && l.width > 0, levelId, `ledges.${l.id}.width`, 'must be > 0');
    assertCondition(Number.isFinite(l.height) && l.height > 0, levelId, `ledges.${l.id}.height`, 'must be > 0');
  }

  assertCondition(Array.isArray(level.tokens), levelId, 'tokens', 'must be an array');
  assertUniqueIds(level.tokens, levelId, 'tokens');
  for (const t of level.tokens) {
    assertInCanvas(t.x, t.y, levelId, `tokens.${t.id}`);
    assertCondition(Number.isFinite(t.mass) && t.mass > 0, levelId, `tokens.${t.id}.mass`, 'must be > 0');
    assertCondition(
      !t.ledgeId || ledgeIds.has(t.ledgeId),
      levelId,
      `tokens.${t.id}.ledgeId`,
      `references unknown ledge "${t.ledgeId}"`
    );
  }

  // Optional optical receivers & mechanism links
  if (level.opticalReceivers !== undefined) {
    assertCondition(
      Array.isArray(level.opticalReceivers),
      levelId,
      'opticalReceivers',
      'must be an array when provided'
    );
    assertUniqueIds(level.opticalReceivers, levelId, 'opticalReceivers');

    const pumpIds = new Set(level.pumps.map((p) => p.id));
    const cisternIds = new Set(level.cisterns.map((c) => c.id));
    const basinIds = new Set((level.intermediateBasins ?? []).map((b) => b.id));
    const validTypes = new Set(Object.values(MECHANISM_LINK_TYPES));
    const validBehaviours = new Set(Object.values(ACTIVATION_BEHAVIOURS));

    for (const r of level.opticalReceivers) {
      assertInCanvas(r.x, r.y, levelId, `opticalReceivers.${r.id}`);
      assertCondition(
        Number.isFinite(r.radius) && r.radius > 0,
        levelId,
        `opticalReceivers.${r.id}.radius`,
        'must be > 0'
      );

      if (r.mechanismLinks !== undefined) {
        assertCondition(
          Array.isArray(r.mechanismLinks),
          levelId,
          `opticalReceivers.${r.id}.mechanismLinks`,
          'must be an array'
        );
        const seenLinks = new Set();
        for (const link of r.mechanismLinks) {
          assertCondition(
            link && validTypes.has(link.targetType),
            levelId,
            `opticalReceivers.${r.id}.mechanismLinks`,
            `invalid targetType "${link?.targetType}"`
          );
          const behaviour = link.behaviour ?? ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT;
          assertCondition(
            validBehaviours.has(behaviour),
            levelId,
            `opticalReceivers.${r.id}.mechanismLinks`,
            `invalid behaviour "${behaviour}"`
          );
          const linkKey = `${link.targetType}:${link.targetId}`;
          assertCondition(
            !seenLinks.has(linkKey),
            levelId,
            `opticalReceivers.${r.id}.mechanismLinks`,
            `duplicate link "${linkKey}"`
          );
          seenLinks.add(linkKey);

          const targetSet =
            link.targetType === MECHANISM_LINK_TYPES.SCREW_PUMP
              ? pumpIds
              : link.targetType === MECHANISM_LINK_TYPES.INTERMEDIATE_BASIN
                ? basinIds
                : cisternIds;
          assertCondition(
            targetSet.has(link.targetId),
            levelId,
            `opticalReceivers.${r.id}.mechanismLinks`,
            `references unknown ${link.targetType} "${link.targetId}"`
          );
        }
      }
    }
  }

  // Optional pressure switches & mechanism links
  if (level.pressureSwitches !== undefined) {
    assertCondition(
      Array.isArray(level.pressureSwitches),
      levelId,
      'pressureSwitches',
      'must be an array when provided'
    );
    assertUniqueIds(level.pressureSwitches, levelId, 'pressureSwitches');

    const pumpIds = new Set(level.pumps.map((p) => p.id));
    const cisternIds = new Set(level.cisterns.map((c) => c.id));
    const basinIds = new Set((level.intermediateBasins ?? []).map((b) => b.id));
    const validTypes = new Set(Object.values(MECHANISM_LINK_TYPES));
    const validBehaviours = new Set(Object.values(ACTIVATION_BEHAVIOURS));

    for (const s of level.pressureSwitches) {
      assertInCanvas(s.x, s.y, levelId, `pressureSwitches.${s.id}`);
      assertCondition(
        Number.isFinite(s.width) && s.width > 0,
        levelId,
        `pressureSwitches.${s.id}.width`,
        'must be > 0'
      );
      assertCondition(
        Number.isFinite(s.height) && s.height > 0,
        levelId,
        `pressureSwitches.${s.id}.height`,
        'must be > 0'
      );
      assertCondition(
        Number.isFinite(s.minimumWeight) && s.minimumWeight > 0,
        levelId,
        `pressureSwitches.${s.id}.minimumWeight`,
        'must be > 0'
      );

      if (s.mechanismLinks !== undefined) {
        assertCondition(
          Array.isArray(s.mechanismLinks),
          levelId,
          `pressureSwitches.${s.id}.mechanismLinks`,
          'must be an array'
        );
        const seenLinks = new Set();
        for (const link of s.mechanismLinks) {
          assertCondition(
            link && validTypes.has(link.targetType),
            levelId,
            `pressureSwitches.${s.id}.mechanismLinks`,
            `invalid targetType "${link?.targetType}"`
          );
          const behaviour = link.behaviour ?? ACTIVATION_BEHAVIOURS.ENABLE_WHEN_LIT;
          assertCondition(
            validBehaviours.has(behaviour),
            levelId,
            `pressureSwitches.${s.id}.mechanismLinks`,
            `invalid behaviour "${behaviour}"`
          );
          const linkKey = `${link.targetType}:${link.targetId}`;
          assertCondition(
            !seenLinks.has(linkKey),
            levelId,
            `pressureSwitches.${s.id}.mechanismLinks`,
            `duplicate link "${linkKey}"`
          );
          seenLinks.add(linkKey);

          const targetSet =
            link.targetType === MECHANISM_LINK_TYPES.SCREW_PUMP
              ? pumpIds
              : link.targetType === MECHANISM_LINK_TYPES.INTERMEDIATE_BASIN
                ? basinIds
                : cisternIds;
          assertCondition(
            targetSet.has(link.targetId),
            levelId,
            `pressureSwitches.${s.id}.mechanismLinks`,
            `references unknown ${link.targetType} "${link.targetId}"`
          );
        }
      }
    }
  }

  return true;
}

export function validateAllLevels(levels = RAW_LEVELS) {
  if (!Array.isArray(levels) || levels.length !== TOTAL_LEVELS) {
    throw new Error(`Expected exactly ${TOTAL_LEVELS} levels, got ${levels?.length ?? 0}`);
  }
  const seenIds = new Set();
  for (const level of levels) {
    validateLevelConfig(level, seenIds);
  }
  return true;
}

validateAllLevels(RAW_LEVELS);
const LEVEL_DEFINITIONS = deepFreeze(RAW_LEVELS);

export function getLevelCount() {
  return LEVEL_DEFINITIONS.length;
}

export function getLevelById(id) {
  if (typeof id !== 'string') {
    return null;
  }
  const found = LEVEL_DEFINITIONS.find((lvl) => lvl.id === id);
  return found ? deepClone(found) : null;
}

export function getLevelByNumber(number) {
  if (!Number.isInteger(number)) {
    return null;
  }
  const found = LEVEL_DEFINITIONS.find((lvl) => lvl.number === number);
  return found ? deepClone(found) : null;
}

export function getLevelByIndex(index) {
  if (!Number.isInteger(index) || index < 0 || index >= LEVEL_DEFINITIONS.length) {
    return null;
  }
  return deepClone(LEVEL_DEFINITIONS[index]);
}

export function getAllLevels() {
  return deepClone(LEVEL_DEFINITIONS);
}
