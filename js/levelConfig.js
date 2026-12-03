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

function makeParcelsForPumps(pumps, counts) {
  const parcels = [];
  const offsets = [
    [-14, 10],
    [4, 16],
    [-28, 22],
    [-6, 26],
  ];
  pumps.forEach((pump, pIdx) => {
    const halfLen = (pump.length ?? PUMP_DEFAULTS.defaultLength) / 2;
    const tilt = pump.tiltAngle ?? PUMP_DEFAULTS.defaultTiltAngle;
    const intakeX = pump.x - Math.cos(tilt) * halfLen;
    const intakeY = pump.y - Math.sin(tilt) * halfLen;
    const count = counts[pIdx] ?? 3;
    for (let i = 0; i < count; i++) {
      const [ox, oy] = offsets[i % offsets.length];
      parcels.push({
        id: `${pump.id}-parcel-${i + 1}`,
        x: Math.round(intakeX + ox),
        y: Math.round(intakeY + oy),
        radius: WATER_DEFAULTS.defaultRadius,
      });
    }
  });
  return parcels;
}

function createBasePumps({
  westSpeed = PUMP_DEFAULTS.defaultSpeed,
  eastSpeed = PUMP_DEFAULTS.defaultSpeed,
  tiltAngle = PUMP_DEFAULTS.defaultTiltAngle,
  westEnabled = true,
  eastEnabled = true,
} = {}) {
  return [
    {
      id: 'pump-west',
      label: 'SCREW-PUMP A',
      x: 425,
      y: 275,
      length: PUMP_DEFAULTS.defaultLength,
      radius: PUMP_DEFAULTS.defaultRadius,
      tiltAngle,
      speed: westSpeed,
      enabled: westEnabled,
    },
    {
      id: 'pump-east',
      label: 'SCREW-PUMP B',
      x: 745,
      y: 275,
      length: PUMP_DEFAULTS.defaultLength,
      radius: PUMP_DEFAULTS.defaultRadius,
      tiltAngle,
      speed: eastSpeed,
      enabled: eastEnabled,
    },
  ];
}

function createBaseCisterns(capWest = 3, capEast = 3) {
  return [
    {
      id: 'cistern-west',
      name: 'CISTERN A',
      x: 514,
      y: 214,
      width: CISTERN_DEFAULTS.defaultWidth,
      height: CISTERN_DEFAULTS.defaultHeight,
      capacity: capWest,
      enabled: true,
    },
    {
      id: 'cistern-east',
      name: 'CISTERN B',
      x: 834,
      y: 214,
      width: CISTERN_DEFAULTS.defaultWidth,
      height: CISTERN_DEFAULTS.defaultHeight,
      capacity: capEast,
      enabled: true,
    },
  ];
}

function buildLevel1() {
  const pumps = createBasePumps({ westSpeed: 3.8, eastSpeed: 3.8 });
  return {
    id: 'level-01',
    number: 1,
    name: 'First Light',
    description: 'Basic two-node Archimedes assembly and steady coastal breeze.',
    difficulty: 'Introductory',
    objective: {
      requiredDeliveries: 3,
      requiredLitPrisms: 0,
      description: 'Deliver 3 water parcels into the upper cisterns.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.28, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: Math.PI / 3, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: WIND_DEFAULTS.direction,
      calmDuration: WIND_DEFAULTS.calmDuration,
      warningDuration: WIND_DEFAULTS.warningDuration,
      gustDuration: WIND_DEFAULTS.gustDuration,
      maxStrength: WIND_DEFAULTS.maxStrength,
      rampTime: WIND_DEFAULTS.rampTime,
    },
    ledges: [
      { id: 'ledge-guarded', x: 265, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 0.85 },
      { id: 'ledge-unguarded', x: 550, y: 112, width: 115, height: 14, guardLeft: false, guardRight: false, windExposure: 1.15 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 285, y: 88, width: 24, height: 24, mass: 1.1, windResistance: 1.0, respawnDelay: 1.8, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 590, y: 88, width: 24, height: 24, mass: 0.75, windResistance: 1.0, respawnDelay: 1.8, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel2() {
  const pumps = createBasePumps({ westSpeed: 3.6, eastSpeed: 3.6 });
  return {
    id: 'level-02',
    number: 2,
    name: 'The Storm Warning',
    description: 'Introduction to stronger coastal wind pressure and gust warnings.',
    difficulty: 'Introductory',
    objective: {
      requiredDeliveries: 3,
      requiredLitPrisms: 0,
      description: 'Deliver 3 water parcels while weathering frequent eastbound gusts.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.15, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: 0.9, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 2.5,
      warningDuration: 1.3,
      gustDuration: 2.6,
      maxStrength: 210,
      rampTime: 0.4,
    },
    ledges: [
      { id: 'ledge-guarded', x: 265, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 1.0 },
      { id: 'ledge-unguarded', x: 545, y: 112, width: 120, height: 14, guardLeft: false, guardRight: false, windExposure: 1.25 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 290, y: 88, width: 24, height: 24, mass: 1.0, windResistance: 1.0, respawnDelay: 1.6, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 585, y: 88, width: 24, height: 24, mass: 0.65, windResistance: 0.9, respawnDelay: 1.6, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel3() {
  const pumps = createBasePumps({ westSpeed: 2.6, eastSpeed: 4.4, tiltAngle: -0.5 });
  return {
    id: 'level-03',
    number: 3,
    name: 'Turning Tides',
    description: 'Asymmetric screw-pump speeds require coordinating both intake basins.',
    difficulty: 'Standard',
    objective: {
      requiredDeliveries: 4,
      requiredLitPrisms: 0,
      description: 'Deliver 4 water parcels using paired variable-speed screw-pumps.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.42, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: 1.1, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(2, 3),
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 3.2,
      warningDuration: 1.4,
      gustDuration: 2.2,
      maxStrength: 170,
      rampTime: 0.45,
    },
    ledges: [
      { id: 'ledge-guarded', x: 265, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 0.9 },
      { id: 'ledge-unguarded', x: 550, y: 112, width: 115, height: 14, guardLeft: false, guardRight: false, windExposure: 1.1 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 290, y: 88, width: 24, height: 24, mass: 1.15, windResistance: 1.0, respawnDelay: 1.8, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 585, y: 88, width: 24, height: 24, mass: 0.8, windResistance: 1.0, respawnDelay: 1.8, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel4() {
  const pumps = createBasePumps({ westSpeed: 3.5, eastSpeed: 3.5 });
  return {
    id: 'level-04',
    number: 4,
    name: 'Prism Passage',
    description: 'Three-prism optical alignment across the upper lighthouse gallery.',
    difficulty: 'Standard',
    objective: {
      requiredDeliveries: 3,
      requiredLitPrisms: 3,
      description: 'Align all 3 prisms (0°) and deliver 3 water parcels.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 380, y: OPTICS_DEFAULTS.sourceY, angle: 0.35, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 610, y: OPTICS_DEFAULTS.sourceY, angle: 0.48, enabled: true },
      { id: 'prism-gamma', label: 'PRISM GAMMA', x: 830, y: OPTICS_DEFAULTS.sourceY, angle: 1.35, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 3.6,
      warningDuration: 1.5,
      gustDuration: 2.2,
      maxStrength: 165,
      rampTime: 0.45,
    },
    ledges: [
      { id: 'ledge-guarded', x: 255, y: 112, width: 110, height: 14, guardLeft: true, guardRight: true, windExposure: 0.85 },
      { id: 'ledge-unguarded', x: 475, y: 112, width: 110, height: 14, guardLeft: false, guardRight: false, windExposure: 1.1 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 280, y: 88, width: 24, height: 24, mass: 1.1, windResistance: 1.0, respawnDelay: 1.8, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 515, y: 88, width: 24, height: 24, mass: 0.8, windResistance: 1.0, respawnDelay: 1.8, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel5() {
  const pumps = createBasePumps({ westSpeed: 3.6, eastSpeed: 3.6 });
  return {
    id: 'level-05',
    number: 5,
    name: 'Rising Reservoir',
    description: 'Higher water volume across both intake basins and expanded cisterns.',
    difficulty: 'Standard',
    objective: {
      requiredDeliveries: 5,
      requiredLitPrisms: 0,
      description: 'Deliver 5 water parcels across the dual cisterns.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.22, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: 0.85, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [4, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 3.0,
      warningDuration: 1.4,
      gustDuration: 2.4,
      maxStrength: 185,
      rampTime: 0.45,
    },
    ledges: [
      { id: 'ledge-guarded', x: 265, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 0.9 },
      { id: 'ledge-unguarded', x: 550, y: 112, width: 115, height: 14, guardLeft: false, guardRight: false, windExposure: 1.2 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 290, y: 88, width: 24, height: 24, mass: 1.0, windResistance: 1.0, respawnDelay: 1.7, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 590, y: 88, width: 24, height: 24, mass: 0.72, windResistance: 1.0, respawnDelay: 1.7, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel6() {
  const pumps = createBasePumps({ westSpeed: 3.4, eastSpeed: 3.8 });
  return {
    id: 'level-06',
    number: 6,
    name: 'Fogbound Coast',
    description: 'Westbound coastal gusts and optical beam alignment.',
    difficulty: 'Challenging',
    objective: {
      requiredDeliveries: 4,
      requiredLitPrisms: 2,
      description: 'Light both prisms and deliver 4 water parcels under westbound gusts.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.4, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: 1.25, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.8,
      warningDuration: 1.3,
      gustDuration: 2.5,
      maxStrength: 195,
      rampTime: 0.4,
    },
    ledges: [
      { id: 'ledge-guarded', x: 265, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 0.95 },
      { id: 'ledge-unguarded', x: 550, y: 112, width: 115, height: 14, guardLeft: false, guardRight: false, windExposure: 1.2 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 315, y: 88, width: 24, height: 24, mass: 1.05, windResistance: 1.0, respawnDelay: 1.6, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 605, y: 88, width: 24, height: 24, mass: 0.7, windResistance: 0.95, respawnDelay: 1.6, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel7() {
  const pumps = createBasePumps({ westSpeed: 3.4, eastSpeed: 3.4 });
  return {
    id: 'level-07',
    number: 7,
    name: 'Unsteady Ledges',
    description: 'Multiple exposed ledges and lightweight tokens under shifting gusts.',
    difficulty: 'Challenging',
    objective: {
      requiredDeliveries: 4,
      requiredLitPrisms: 0,
      description: 'Deliver 4 water parcels while monitoring 3 tokens on exposed ledges.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.32, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: 0.95, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 2.4,
      warningDuration: 1.2,
      gustDuration: 2.6,
      maxStrength: 215,
      rampTime: 0.35,
    },
    ledges: [
      { id: 'ledge-guarded', x: 260, y: 112, width: 105, height: 14, guardLeft: true, guardRight: true, windExposure: 0.9 },
      { id: 'ledge-unguarded-a', x: 475, y: 112, width: 105, height: 14, guardLeft: false, guardRight: false, windExposure: 1.3 },
      { id: 'ledge-unguarded-b', x: 675, y: 112, width: 105, height: 14, guardLeft: false, guardRight: false, windExposure: 1.3 },
    ],
    tokens: [
      { id: 'token-1', label: 'T1', x: 285, y: 88, width: 24, height: 24, mass: 1.3, windResistance: 1.0, respawnDelay: 1.5, ledgeId: 'ledge-guarded' },
      { id: 'token-2', label: 'T2', x: 505, y: 88, width: 24, height: 24, mass: 0.6, windResistance: 0.9, respawnDelay: 1.5, ledgeId: 'ledge-unguarded-a' },
      { id: 'token-3', label: 'T3', x: 705, y: 88, width: 24, height: 24, mass: 0.95, windResistance: 1.0, respawnDelay: 1.5, ledgeId: 'ledge-unguarded-b' },
    ],
  };
}

function buildLevel8() {
  const pumps = createBasePumps({ westSpeed: 3.4, eastSpeed: 3.4 });
  return {
    id: 'level-08',
    number: 8,
    name: 'Twin Cisterns',
    description: 'Both upper cisterns must be filled to full capacity.',
    difficulty: 'Expert',
    objective: {
      requiredDeliveries: 6,
      requiredLitPrisms: 2,
      description: 'Light both prisms and fill Cistern A (3) & Cistern B (3).',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 425, y: OPTICS_DEFAULTS.sourceY, angle: 0.3, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 745, y: OPTICS_DEFAULTS.sourceY, angle: 0.72, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [3, 3]),
    cisterns: createBaseCisterns(3, 3),
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.6,
      warningDuration: 1.3,
      gustDuration: 2.5,
      maxStrength: 205,
      rampTime: 0.4,
    },
    ledges: [
      { id: 'ledge-guarded', x: 265, y: 112, width: 115, height: 14, guardLeft: true, guardRight: true, windExposure: 0.9 },
      { id: 'ledge-unguarded', x: 550, y: 112, width: 115, height: 14, guardLeft: false, guardRight: false, windExposure: 1.2 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 300, y: 88, width: 24, height: 24, mass: 1.1, windResistance: 1.0, respawnDelay: 1.6, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 595, y: 88, width: 24, height: 24, mass: 0.7, windResistance: 1.0, respawnDelay: 1.6, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel9() {
  const pumps = createBasePumps({ westSpeed: 3.3, eastSpeed: 3.3, tiltAngle: -0.48 });
  return {
    id: 'level-09',
    number: 9,
    name: 'The Lighthouse Network',
    description: 'Combined mechanical pumping, three-prism relay, and heavy gusts.',
    difficulty: 'Expert',
    objective: {
      requiredDeliveries: 6,
      requiredLitPrisms: 3,
      description: 'Relay beam through all 3 prisms and deliver 6 water parcels.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 380, y: OPTICS_DEFAULTS.sourceY, angle: 0.25, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 610, y: OPTICS_DEFAULTS.sourceY, angle: 0.35, enabled: true },
      { id: 'prism-gamma', label: 'PRISM GAMMA', x: 830, y: OPTICS_DEFAULTS.sourceY, angle: 1.4, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [4, 4]),
    cisterns: createBaseCisterns(4, 4),
    wind: {
      enabled: true,
      direction: -1,
      calmDuration: 2.2,
      warningDuration: 1.2,
      gustDuration: 2.7,
      maxStrength: 225,
      rampTime: 0.35,
    },
    ledges: [
      { id: 'ledge-guarded', x: 255, y: 112, width: 110, height: 14, guardLeft: true, guardRight: true, windExposure: 0.95 },
      { id: 'ledge-unguarded', x: 475, y: 112, width: 110, height: 14, guardLeft: false, guardRight: false, windExposure: 1.25 },
    ],
    tokens: [
      { id: 'token-guarded', label: 'T1', x: 295, y: 88, width: 24, height: 24, mass: 1.0, windResistance: 1.0, respawnDelay: 1.5, ledgeId: 'ledge-guarded' },
      { id: 'token-unguarded', label: 'T2', x: 515, y: 88, width: 24, height: 24, mass: 0.65, windResistance: 0.9, respawnDelay: 1.5, ledgeId: 'ledge-unguarded' },
    ],
  };
}

function buildLevel10() {
  const pumps = createBasePumps({ westSpeed: 3.2, eastSpeed: 3.2, tiltAngle: -0.5 });
  return {
    id: 'level-10',
    number: 10,
    name: 'Beacon & Brine',
    description: 'Full high-pressure coastal mastery challenge.',
    difficulty: 'Master',
    objective: {
      requiredDeliveries: 6,
      requiredLitPrisms: 3,
      description: 'Align all 3 prisms and deliver 6 water parcels in gale winds.',
    },
    pumps,
    prisms: [
      { id: 'prism-alpha', label: 'PRISM ALPHA', x: 380, y: OPTICS_DEFAULTS.sourceY, angle: 0.32, enabled: true },
      { id: 'prism-beta', label: 'PRISM BETA', x: 610, y: OPTICS_DEFAULTS.sourceY, angle: 0.52, enabled: true },
      { id: 'prism-gamma', label: 'PRISM GAMMA', x: 830, y: OPTICS_DEFAULTS.sourceY, angle: 1.15, enabled: true },
    ],
    parcels: makeParcelsForPumps(pumps, [4, 4]),
    cisterns: createBaseCisterns(4, 4),
    wind: {
      enabled: true,
      direction: 1,
      calmDuration: 2.0,
      warningDuration: 1.1,
      gustDuration: 2.8,
      maxStrength: 250,
      rampTime: 0.35,
    },
    ledges: [
      { id: 'ledge-guarded', x: 260, y: 112, width: 105, height: 14, guardLeft: true, guardRight: true, windExposure: 1.0 },
      { id: 'ledge-unguarded-a', x: 475, y: 112, width: 105, height: 14, guardLeft: false, guardRight: false, windExposure: 1.35 },
      { id: 'ledge-unguarded-b', x: 675, y: 112, width: 105, height: 14, guardLeft: false, guardRight: false, windExposure: 1.35 },
    ],
    tokens: [
      { id: 'token-1', label: 'T1', x: 280, y: 88, width: 24, height: 24, mass: 1.1, windResistance: 1.0, respawnDelay: 1.4, ledgeId: 'ledge-guarded' },
      { id: 'token-2', label: 'T2', x: 500, y: 88, width: 24, height: 24, mass: 0.55, windResistance: 0.85, respawnDelay: 1.4, ledgeId: 'ledge-unguarded-a' },
      { id: 'token-3', label: 'T3', x: 700, y: 88, width: 24, height: 24, mass: 0.75, windResistance: 0.95, respawnDelay: 1.4, ledgeId: 'ledge-unguarded-b' },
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
