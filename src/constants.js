export const GRID_COLS = 5;
export const GRID_ROWS = 5;

// Directions: 0 = N (-Y), 1 = E (+X), 2 = S (+Y), 3 = W (-X)
export const DIR = { N: 0, E: 1, S: 2, W: 3 };
export const DIR_DX = [0, 1, 0, -1];
export const DIR_DZ = [-1, 0, 1, 0];
export const OPPOSITE_DIR = [2, 3, 0, 1];

export const MANA_SOURCE = { col: 0, row: 2, entryDir: DIR.W };

export const BOARD_SOCKETS = [
  { slotIndex: 0, id: 'top', posLabel: 'Верх · 7+', minLen: 7, col: 4, row: 0, exitDir: DIR.E },
  { slotIndex: 1, id: 'mid', posLabel: 'Центр · 5+', minLen: 5, col: 4, row: 2, exitDir: DIR.E },
  { slotIndex: 2, id: 'bottom', posLabel: 'Низ · 7+', minLen: 7, col: 4, row: 4, exitDir: DIR.E }
];

// Legacy alias kept for compatibility with geometry lookups
export const RUNE_SOCKETS = BOARD_SOCKETS;

export const GEM_CLASSES = [
  { id: 'attack', label: 'Атака' },
  { id: 'defense', label: 'Защита' },
  { id: 'support', label: 'Подмога' }
];

export const GEM_MAX_LEVEL = 5;
export const GEM_UPGRADE_COSTS = [0, 25, 45, 65, 85];

export const GEM_DEFS = {
  // === CLASS I: ATTACK ===
  fire: {
    id: 'fire',
    name: 'Рубин',
    elementName: 'Огонь',
    fullName: 'Рубин Огня',
    boardLabel: 'ОГОНЬ',
    cls: 'attack',
    starter: true,
    unlockCost: 0,
    hex: '#e64526',
    img: 'gem_fire.png',
    assetKey: 'gem_fire',
    tag: 'Огненный взрыв',
    shortTooltip: 'Огненный удар, взрыв и метеорит по врагам',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `${Math.round(55 * m)} · ${Math.round(115 * m)} · ${Math.round(280 * m)}`;
    }
  },
  lightning: {
    id: 'lightning',
    name: 'Топаз',
    elementName: 'Молния',
    fullName: 'Топаз Молнии',
    boardLabel: 'МОЛНИЯ',
    cls: 'attack',
    starter: false,
    unlockCost: 40,
    hex: '#f5c518',
    img: 'gem_lightning.png',
    assetKey: 'gem_lightning',
    tag: 'Цепь · воздух',
    shortTooltip: 'Цепная молния (×1.4 по драконам) и грозовая туча',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `${Math.round(42 * m)}×2 · ${Math.round(78 * m)}×4 · туча`;
    }
  },
  poison: {
    id: 'poison',
    name: 'Аметист',
    elementName: 'Яд',
    fullName: 'Аметист Яда',
    boardLabel: 'ЯД',
    cls: 'attack',
    starter: false,
    unlockCost: 40,
    hex: '#a842e6',
    img: 'gem_poison.png',
    assetKey: 'gem_poison',
    tag: 'Яд и пробой',
    shortTooltip: 'Яд по времени, кислотная лужа и взрыв при смерти',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `${Math.round(18 * m)}/с · лужа · туман`;
    }
  },

  // === CLASS II: DEFENSE ===
  dome: {
    id: 'dome',
    name: 'Сапфир',
    elementName: 'Купол',
    fullName: 'Сапфир Купола',
    boardLabel: 'КУПОЛ',
    cls: 'defense',
    starter: true,
    unlockCost: 0,
    hex: '#2d94e6',
    img: 'gem_dome.png',
    assetKey: 'gem_dome',
    tag: 'Щит башни',
    shortTooltip: 'Магический щит башни, поглощающий урон врагов',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `${Math.round(110 * m)} · ${Math.round(270 * m)} · ${Math.round(520 * m)}`;
    }
  },
  frost: {
    id: 'frost',
    name: 'Аквамарин',
    elementName: 'Мороз',
    fullName: 'Аквамарин Мороза',
    boardLabel: 'МОРОЗ',
    cls: 'defense',
    starter: false,
    unlockCost: 40,
    hex: '#5ce6f5',
    img: 'gem_frost.png',
    assetKey: 'gem_frost',
    tag: 'Заморозка',
    shortTooltip: 'Замедление, заморозка врагов и буран по всему полю',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `-50% · лёд ×3 · ${Math.round(95 * m)}`;
    }
  },
  stone: {
    id: 'stone',
    name: 'Янтарь',
    elementName: 'Камень',
    fullName: 'Янтарь Камня',
    boardLabel: 'КАМЕНЬ',
    cls: 'defense',
    starter: false,
    unlockCost: 40,
    hex: '#d4862a',
    img: 'gem_stone.png',
    assetKey: 'gem_stone',
    tag: 'Стена и шипы',
    shortTooltip: 'Каменная стена с шипами, броня доски и землетрясение',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `${Math.round(85 * m)} · ${Math.round(190 * m)} · ${Math.round(360 * m)}`;
    }
  },

  // === CLASS III: SUPPORT ===
  goblin: {
    id: 'goblin',
    name: 'Изумруд',
    elementName: 'Гоблины',
    fullName: 'Изумруд Гоблинов',
    boardLabel: 'ПОДМОГА',
    cls: 'support',
    starter: true,
    unlockCost: 0,
    hex: '#45ad3d',
    img: 'gem_goblin.png',
    assetKey: 'gem_goblin',
    tag: 'Ремонт · отряд',
    shortTooltip: 'Ремонт ворот, отряд гоблинов и колёсная баллиста',
    tiers: (lvl) => {
      const bonus = (lvl - 1) * 8;
      return `+${15 + bonus} · ×2 · +${60 + bonus}`;
    }
  },
  light: {
    id: 'light',
    name: 'Опал',
    elementName: 'Свет',
    fullName: 'Опал Света',
    boardLabel: 'СВЕТ',
    cls: 'support',
    starter: false,
    unlockCost: 40,
    hex: '#f5e29e',
    img: 'gem_light.png',
    assetKey: 'gem_light',
    tag: 'Свет · чистка',
    shortTooltip: 'Ремонт ворот, очистка доски, ослепление и ×2 золота',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `+${Math.round(30 * m)} · чист. · ×2 зол.`;
    }
  },
  wind: {
    id: 'wind',
    name: 'Нефрит',
    elementName: 'Ветер',
    fullName: 'Нефрит Ветра',
    boardLabel: 'ВЕТЕР',
    cls: 'support',
    starter: false,
    unlockCost: 40,
    hex: '#29c79b',
    img: 'gem_wind.png',
    assetKey: 'gem_wind',
    tag: 'Вихрь · лоток',
    shortTooltip: 'Отбрасывание врагов, откат «Встряхнуть» и +2 к цепи',
    tiers: (lvl) => {
      const m = 1 + (lvl - 1) * 0.25;
      return `-3с · откат · ${Math.round(110 * m)}`;
    }
  }
};

export const GEM_ORDER = [
  'fire', 'lightning', 'poison',
  'dome', 'frost', 'stone',
  'goblin', 'light', 'wind'
];

export const DEFAULT_EQUIPPED_GEMS = ['fire', 'dome', 'goblin'];

// Canonical rot=0 port connectivity maps (localEntry -> [localExits])
export const TILE_DEFS = {
  straight: {
    id: 'straight',
    name: 'Прямой желоб',
    shortName: 'Прямой',
    icon: 'straight',
    bonusLength: 0,
    isSpecial: false,
    tooltip: 'Проводит поток маны по прямой. Поворот — R, ПКМ или колесо',
    ports: {
      [DIR.W]: [DIR.E],
      [DIR.E]: [DIR.W]
    }
  },
  curve: {
    id: 'curve',
    name: 'Угловой желоб',
    shortName: 'Угол',
    icon: 'curve',
    bonusLength: 0,
    isSpecial: false,
    tooltip: 'Поворачивает поток маны на 90°. Помогает удлинять цепь',
    ports: {
      [DIR.W]: [DIR.N],
      [DIR.N]: [DIR.W]
    }
  },
  cross: {
    id: 'cross',
    name: 'Мост',
    shortName: 'Мост',
    icon: 'crossTile',
    bonusLength: 0,
    isSpecial: true,
    isBridge: true,
    tooltip: 'Проводит 2 потока (горизонтальный и вертикальный) без смешивания. Двойное прохождение даёт +1 к цепи',
    ports: {
      [DIR.W]: [DIR.E],
      [DIR.E]: [DIR.W],
      [DIR.N]: [DIR.S],
      [DIR.S]: [DIR.N]
    }
  },
  splitter: {
    id: 'splitter',
    name: 'Тройник',
    shortName: 'Тройник',
    icon: 'splitterTile',
    bonusLength: 1,
    isSpecial: true,
    tooltip: 'Универсальный стык на 3 стороны: +1 к длине цепи и запуск 2 оправ сразу на 100% силы',
    ports: {
      [DIR.W]: [DIR.N, DIR.E],
      [DIR.N]: [DIR.W, DIR.E],
      [DIR.E]: [DIR.W, DIR.N]
    }
  },
  accumulator: {
    id: 'accumulator',
    name: 'Накопитель',
    shortName: '+2 к цепи',
    icon: 'crystal',
    bonusLength: 2,
    isSpecial: true,
    tooltip: 'Прямой желоб с кристаллом: добавляет +2 к длине цепи для быстрого усиления и ультимейта',
    ports: {
      [DIR.W]: [DIR.E],
      [DIR.E]: [DIR.W]
    }
  }
};

// 2D stage coordinates: enemies march from x = -40 right toward stopX
export const ENEMY_DEFS = {
  goblin_scout: {
    id: 'goblin_scout',
    name: 'Гоблин-разведчик',
    shortName: 'Разведчик',
    portrait: 'enemy_goblin_scout.png',
    icon: 'swords',
    hp: 38,
    speed: 44,
    damage: 6,
    attackInterval: 1.55,
    gold: 10,
    gemDrop: 0,
    score: 30,
    trait: '',
    badgeIcon: null,
    flying: false,
    stopX: 528
  },
  knight: {
    id: 'knight',
    name: 'Рыцарь',
    shortName: 'Рыцарь',
    portrait: 'enemy_knight.png',
    icon: 'shield',
    hp: 108,
    speed: 24,
    damage: 12,
    attackInterval: 2.2,
    gold: 20,
    gemDrop: 0,
    score: 70,
    trait: '',
    badgeIcon: null,
    flying: false,
    stopX: 518
  },
  battering_ram: {
    id: 'battering_ram',
    name: 'Рыцарь с тараном',
    shortName: 'Таран',
    portrait: 'enemy_battering_ram.png',
    icon: 'ram',
    hp: 185,
    speed: 16,
    damage: 20,
    attackInterval: 3.6,
    gold: 34,
    gemDrop: 3,
    score: 140,
    trait: 'Крутит желоба на 90°',
    badgeIcon: 'rotate',
    flying: false,
    stopX: 492
  },
  dragon: {
    id: 'dragon',
    name: 'Красный дракон',
    shortName: 'Дракон',
    portrait: 'enemy_dragon.png',
    icon: 'dragon',
    hp: 155,
    speed: 22,
    damage: 16,
    attackInterval: 6.8,
    gold: 42,
    gemDrop: 6,
    score: 180,
    trait: 'Выжигает клетку на 8 с',
    badgeIcon: 'fire',
    flying: true,
    stopX: 340
  },
  ice_mage: {
    id: 'ice_mage',
    name: 'Ледяной маг',
    shortName: 'Ледяной маг',
    portrait: 'enemy_ice_mage.png',
    icon: 'ice',
    hp: 95,
    speed: 22,
    damage: 10,
    attackInterval: 6.2,
    gold: 28,
    gemDrop: 4,
    score: 120,
    trait: 'Замораживает желоб на 10 с',
    badgeIcon: 'ice',
    flying: false,
    stopX: 295
  }
};

export function getTierInfo(effectiveLen) {
  if (effectiveLen >= 9) {
    return { tier: 3, key: 'ultimate', label: 'Ультимейт', short: 'Ульт' };
  }
  if (effectiveLen >= 6) {
    return { tier: 2, key: 'enhanced', label: 'Усиленный', short: 'Усил' };
  }
  return { tier: 1, key: 'basic', label: 'Базовый', short: 'Баз' };
}

export const CAMPAIGN_LEVELS = [
  {
    id: 1,
    name: 'Лесная застава',
    biome: 'Опушка',
    x: 12.5,
    y: 49.5,
    hpScale: 1.0,
    gemReward: 40,
    isBoss: false,
    enemies: ['goblin_scout', 'knight'],
    waves: [
      [
        { type: 'goblin_scout', count: 2, delay: 2.8 },
        { type: 'knight', count: 1, delay: 3.6 },
        { type: 'goblin_scout', count: 2, delay: 2.8 }
      ],
      [
        { type: 'goblin_scout', count: 3, delay: 2.5 },
        { type: 'knight', count: 2, delay: 3.3 }
      ],
      [
        { type: 'knight', count: 2, delay: 2.9 },
        { type: 'goblin_scout', count: 4, delay: 2.1 }
      ]
    ]
  },
  {
    id: 2,
    name: 'Солнечная тропа',
    biome: 'Опушка',
    x: 11.8,
    y: 71.5,
    hpScale: 1.08,
    gemReward: 45,
    isBoss: false,
    enemies: ['goblin_scout', 'knight', 'battering_ram'],
    waves: [
      [
        { type: 'goblin_scout', count: 3, delay: 2.4 },
        { type: 'knight', count: 2, delay: 3.2 }
      ],
      [
        { type: 'goblin_scout', count: 2, delay: 2.3 },
        { type: 'battering_ram', count: 1, delay: 3.8 },
        { type: 'knight', count: 2, delay: 3.0 }
      ],
      [
        { type: 'battering_ram', count: 1, delay: 3.6 },
        { type: 'knight', count: 2, delay: 2.7 },
        { type: 'goblin_scout', count: 3, delay: 2.0 }
      ]
    ]
  },
  {
    id: 3,
    name: 'Речной мост',
    biome: 'Опушка',
    x: 25.2,
    y: 67.2,
    hpScale: 1.15,
    gemReward: 50,
    isBoss: false,
    enemies: ['goblin_scout', 'knight', 'battering_ram', 'dragon'],
    waves: [
      [
        { type: 'goblin_scout', count: 3, delay: 2.2 },
        { type: 'knight', count: 2, delay: 3.0 },
        { type: 'battering_ram', count: 1, delay: 3.8 }
      ],
      [
        { type: 'knight', count: 2, delay: 2.8 },
        { type: 'dragon', count: 1, delay: 3.8 },
        { type: 'goblin_scout', count: 3, delay: 2.1 }
      ],
      [
        { type: 'battering_ram', count: 1, delay: 3.5 },
        { type: 'dragon', count: 1, delay: 3.6 },
        { type: 'knight', count: 2, delay: 2.6 }
      ]
    ]
  },
  {
    id: 4,
    name: 'Каменные врата',
    biome: 'Перевал',
    x: 34.5,
    y: 54.5,
    hpScale: 1.24,
    gemReward: 55,
    isBoss: false,
    enemies: ['goblin_scout', 'knight', 'ice_mage'],
    waves: [
      [
        { type: 'goblin_scout', count: 3, delay: 2.1 },
        { type: 'ice_mage', count: 1, delay: 3.3 },
        { type: 'knight', count: 2, delay: 2.9 }
      ],
      [
        { type: 'knight', count: 3, delay: 2.6 },
        { type: 'ice_mage', count: 1, delay: 3.1 },
        { type: 'goblin_scout', count: 3, delay: 2.0 }
      ],
      [
        { type: 'ice_mage', count: 2, delay: 3.2 },
        { type: 'knight', count: 3, delay: 2.5 },
        { type: 'goblin_scout', count: 2, delay: 1.9 }
      ]
    ]
  },
  {
    id: 5,
    name: 'Горный перевал',
    biome: 'Перевал',
    x: 50.2,
    y: 51.0,
    hpScale: 1.32,
    gemReward: 60,
    isBoss: false,
    enemies: ['knight', 'battering_ram', 'ice_mage', 'dragon'],
    waves: [
      [
        { type: 'knight', count: 3, delay: 2.5 },
        { type: 'battering_ram', count: 1, delay: 3.4 },
        { type: 'ice_mage', count: 1, delay: 3.0 }
      ],
      [
        { type: 'battering_ram', count: 1, delay: 3.2 },
        { type: 'dragon', count: 1, delay: 3.5 },
        { type: 'knight', count: 2, delay: 2.5 }
      ],
      [
        { type: 'battering_ram', count: 1, delay: 3.1 },
        { type: 'dragon', count: 1, delay: 3.3 },
        { type: 'ice_mage', count: 2, delay: 3.0 },
        { type: 'knight', count: 2, delay: 2.4 }
      ]
    ]
  },
  {
    id: 6,
    name: 'Снежный рубеж',
    biome: 'Ледник',
    x: 60.5,
    y: 40.5,
    hpScale: 1.42,
    gemReward: 65,
    isBoss: false,
    enemies: ['goblin_scout', 'knight', 'ice_mage', 'battering_ram'],
    waves: [
      [
        { type: 'goblin_scout', count: 4, delay: 1.8 },
        { type: 'ice_mage', count: 2, delay: 2.9 },
        { type: 'knight', count: 2, delay: 2.4 }
      ],
      [
        { type: 'battering_ram', count: 2, delay: 3.4 },
        { type: 'ice_mage', count: 1, delay: 2.8 },
        { type: 'knight', count: 2, delay: 2.3 }
      ],
      [
        { type: 'battering_ram', count: 1, delay: 3.0 },
        { type: 'ice_mage', count: 2, delay: 2.7 },
        { type: 'knight', count: 3, delay: 2.2 },
        { type: 'goblin_scout', count: 3, delay: 1.7 }
      ]
    ]
  },
  {
    id: 7,
    name: 'Ледяное озеро',
    biome: 'Ледник',
    x: 62.2,
    y: 61.5,
    hpScale: 1.52,
    gemReward: 70,
    isBoss: false,
    enemies: ['knight', 'battering_ram', 'ice_mage', 'dragon'],
    waves: [
      [
        { type: 'ice_mage', count: 2, delay: 2.8 },
        { type: 'dragon', count: 1, delay: 3.3 },
        { type: 'knight', count: 3, delay: 2.3 }
      ],
      [
        { type: 'battering_ram', count: 2, delay: 3.2 },
        { type: 'ice_mage', count: 2, delay: 2.8 },
        { type: 'knight', count: 2, delay: 2.2 }
      ],
      [
        { type: 'dragon', count: 2, delay: 3.3 },
        { type: 'battering_ram', count: 1, delay: 3.1 },
        { type: 'ice_mage', count: 2, delay: 2.7 }
      ]
    ]
  },
  {
    id: 8,
    name: 'Хрустальный пик',
    biome: 'Ледник',
    x: 72.5,
    y: 81.0,
    hpScale: 1.64,
    gemReward: 75,
    isBoss: false,
    enemies: ['goblin_scout', 'knight', 'battering_ram', 'ice_mage', 'dragon'],
    waves: [
      [
        { type: 'goblin_scout', count: 5, delay: 1.6 },
        { type: 'battering_ram', count: 1, delay: 3.0 },
        { type: 'ice_mage', count: 2, delay: 2.7 }
      ],
      [
        { type: 'dragon', count: 2, delay: 3.2 },
        { type: 'knight', count: 3, delay: 2.1 },
        { type: 'battering_ram', count: 1, delay: 3.1 }
      ],
      [
        { type: 'battering_ram', count: 2, delay: 3.0 },
        { type: 'dragon', count: 1, delay: 3.0 },
        { type: 'ice_mage', count: 2, delay: 2.6 },
        { type: 'knight', count: 3, delay: 2.0 }
      ]
    ]
  },
  {
    id: 9,
    name: 'Лавовый тракт',
    biome: 'Цитадель',
    x: 92.5,
    y: 61.5,
    hpScale: 1.78,
    gemReward: 85,
    isBoss: false,
    enemies: ['knight', 'battering_ram', 'ice_mage', 'dragon'],
    waves: [
      [
        { type: 'dragon', count: 2, delay: 3.0 },
        { type: 'knight', count: 3, delay: 2.1 },
        { type: 'ice_mage', count: 2, delay: 2.6 }
      ],
      [
        { type: 'battering_ram', count: 2, delay: 2.9 },
        { type: 'dragon', count: 2, delay: 3.1 },
        { type: 'knight', count: 3, delay: 2.0 }
      ],
      [
        { type: 'dragon', count: 2, delay: 2.9 },
        { type: 'battering_ram', count: 2, delay: 2.9 },
        { type: 'ice_mage', count: 2, delay: 2.5 },
        { type: 'knight', count: 3, delay: 1.9 }
      ]
    ]
  },
  {
    id: 10,
    name: 'Цитадель дракона',
    biome: 'Цитадель',
    x: 88.5,
    y: 33.5,
    hpScale: 1.80,
    gemReward: 120,
    isBoss: true,
    enemies: ['goblin_scout', 'knight', 'battering_ram', 'ice_mage', 'dragon'],
    waves: [
      [
        { type: 'goblin_scout', count: 5, delay: 1.4 },
        { type: 'battering_ram', count: 2, delay: 2.8 },
        { type: 'dragon', count: 2, delay: 2.9 }
      ],
      [
        { type: 'ice_mage', count: 3, delay: 2.5 },
        { type: 'battering_ram', count: 2, delay: 2.8 },
        { type: 'knight', count: 4, delay: 1.9 },
        { type: 'dragon', count: 2, delay: 2.9 }
      ],
      [
        { type: 'dragon', count: 3, delay: 2.8 },
        { type: 'battering_ram', count: 2, delay: 2.7 },
        { type: 'ice_mage', count: 2, delay: 2.5 },
        { type: 'knight', count: 4, delay: 1.8 }
      ]
    ]
  }
];

// Smooth quadratic Bezier control points (in 0..100% map space) hugging the painted winding road
export const CAMPAIGN_ROAD_CONTROLS = [
  { cx: 7.5, cy: 61.5 },   // 1 -> 2
  { cx: 19.2, cy: 73.8 },  // 2 -> 3
  { cx: 30.2, cy: 61.8 },  // 3 -> 4
  { cx: 42.5, cy: 56.5 },  // 4 -> 5
  { cx: 55.2, cy: 43.2 },  // 5 -> 6
  { cx: 71.5, cy: 48.0 },  // 6 -> 7 (around upper frost bend)
  { cx: 59.5, cy: 77.5 },  // 7 -> 8 (along western ice shore)
  { cx: 85.2, cy: 77.2 },  // 8 -> 9 (into volcanic canyon)
  { cx: 83.2, cy: 42.5 }   // 9 -> 10 (up lava trail to citadel gate)
];

export const TUTORIAL_LEVEL = {
  id: 0,
  name: 'Обучение',
  biome: 'Опушка',
  hpScale: 0.72,
  gemReward: 0,
  isBoss: false,
  isTutorial: true,
  enemies: ['goblin_scout', 'knight'],
  waves: [
    [
      { type: 'goblin_scout', count: 2, delay: 3.4 }
    ],
    [
      { type: 'goblin_scout', count: 2, delay: 3.0 },
      { type: 'knight', count: 1, delay: 3.6 }
    ],
    [
      { type: 'goblin_scout', count: 3, delay: 2.8 },
      { type: 'knight', count: 1, delay: 3.5 }
    ]
  ]
};

export function getCampaignLevel(levelId) {
  if (levelId === 0) return TUTORIAL_LEVEL;
  return CAMPAIGN_LEVELS.find(l => l.id === levelId) || CAMPAIGN_LEVELS[0];
}

export function getWaveConfig(stage, waveIndex) {
  const lvl = stage === 0 ? TUTORIAL_LEVEL : CAMPAIGN_LEVELS.find(l => l.id === stage);
  let hpScale = 1 + (stage - 1) * 0.12;
  let list = [];

  if (lvl && lvl.waves[waveIndex]) {
    hpScale = lvl.hpScale;
    list = lvl.waves[waveIndex].map(g => ({ ...g }));
  } else {
    const extra = Math.max(1, stage - 2);
    if (waveIndex === 0) {
      list.push(
        { type: 'goblin_scout', count: 3 + extra, delay: 1.9 },
        { type: 'ice_mage', count: 1 + Math.floor(extra / 2), delay: 2.8 },
        { type: 'knight', count: 2 + extra, delay: 2.5 }
      );
    } else if (waveIndex === 1) {
      list.push(
        { type: 'battering_ram', count: 1 + Math.floor(extra / 2), delay: 3.2 },
        { type: 'dragon', count: 1, delay: 3.0 },
        { type: 'ice_mage', count: 1 + Math.floor(extra / 2), delay: 2.8 },
        { type: 'knight', count: 2 + Math.min(2, extra), delay: 2.3 }
      );
    } else {
      list.push(
        { type: 'dragon', count: 1 + Math.min(2, Math.floor(extra / 2)), delay: 3.2 },
        { type: 'battering_ram', count: 1 + Math.min(2, extra), delay: 3.4 },
        { type: 'ice_mage', count: 2, delay: 2.9 },
        { type: 'knight', count: 3, delay: 2.2 },
        { type: 'goblin_scout', count: 3, delay: 1.7 }
      );
    }
  }

  const spawns = [];
  let t = 2.0;
  for (const group of list) {
    for (let i = 0; i < group.count; i++) {
      spawns.push({ type: group.type, spawnTime: t, hpScale });
      t += group.delay;
    }
  }

  return { spawns, summary: list, hpScale };
}

export const SHOP_CATALOG = {
  runes: [
    {
      id: 'rune_fire',
      name: 'Руна огня',
      icon: 'fire',
      currency: 'dust',
      baseCost: 25,
      costStep: 20,
      maxLevel: 5,
      desc: '+25% урон огнём'
    },
    {
      id: 'rune_dome',
      name: 'Руна купола',
      icon: 'shield',
      currency: 'dust',
      baseCost: 25,
      costStep: 20,
      maxLevel: 5,
      desc: '+30% щит и время'
    },
    {
      id: 'rune_support',
      name: 'Руна подмоги',
      icon: 'goblin',
      currency: 'dust',
      baseCost: 25,
      costStep: 20,
      maxLevel: 5,
      desc: '+10 ремонт · отряд'
    }
  ],
  tower: [
    {
      id: 'tower_reinforce',
      name: 'Стяжки ворот',
      icon: 'gate',
      currency: 'gold',
      baseCost: 55,
      costStep: 45,
      maxLevel: 4,
      desc: '+25 HP · ремонт',
      tooltip: 'Укрепляет ворота башни: +25 к макс. здоровью за уровень и мгновенный ремонт ворот'
    },
    {
      id: 'tower_spikes',
      name: 'Шипы ворот',
      icon: 'spikes',
      currency: 'gold',
      baseCost: 65,
      costStep: 55,
      maxLevel: 3,
      desc: '10 урона в ответ',
      tooltip: 'Кованые шипы на воротах: наносят +10 урона за уровень каждому наземному врагу при ударе'
    },
    {
      id: 'tower_crossbow',
      name: 'Авто-арбалет',
      icon: 'crossbow',
      currency: 'gold',
      baseCost: 85,
      costStep: 70,
      maxLevel: 3,
      desc: 'Болт раз в 3.6 с',
      tooltip: 'Осадный арбалет у башни: сам стреляет по наземным и летающим врагам (10/15/20 урона, 3.6/3.3/3.0 с)'
    }
  ],
  forge: [
    {
      id: 'forge_cross',
      name: 'Мост',
      icon: 'crossTile',
      tileType: 'cross',
      currency: 'gold',
      baseCost: 40,
      costStep: 25,
      maxLevel: 4,
      desc: '2 потока без смеш.',
      tooltip: 'Добавляет +1 Мост в колоду (чаще выпадает в лотке). Проводит 2 потока крест-накрест без смешивания'
    },
    {
      id: 'forge_splitter',
      name: 'Тройник',
      icon: 'splitterTile',
      tileType: 'splitter',
      currency: 'gold',
      baseCost: 50,
      costStep: 30,
      maxLevel: 4,
      desc: '2 руны 100% · +1 цепь',
      tooltip: 'Добавляет +1 Тройник в колоду (чаще выпадает в лотке). Даёт +1 к цепи и запускает 2 оправы на 100% силы'
    },
    {
      id: 'forge_accumulator',
      name: 'Накопитель',
      icon: 'crystal',
      tileType: 'accumulator',
      currency: 'gold',
      baseCost: 55,
      costStep: 35,
      maxLevel: 4,
      desc: '+2 к длине цепи',
      tooltip: 'Добавляет +1 Накопитель в колоду (чаще выпадает в лотке). Каждый Накопитель в цепи даёт +2 к её длине'
    }
  ]
};

// 32-Bit Arcade pixel-art tile preview for tray slots and drag ghost
export function renderTileSVG(type, rot = 0) {
  const deg = rot * 90;
  const fileMap = {
    straight: 'tile_straight.png',
    curve: 'tile_curve.png',
    cross: 'tile_cross.png',
    splitter: 'tile_splitter.png',
    accumulator: 'tile_accumulator.png'
  };
  const src = `./assets/arcade32/${fileMap[type] || 'tile_straight.png'}`;
  return `<img src="${src}" class="tray-tile-img" width="56" height="56" alt="" draggable="false" style="transform: rotate(${deg}deg)" />`;
}
