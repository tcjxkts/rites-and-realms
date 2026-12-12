window.LGZ = window.LGZ || {};

LGZ.TOKENS = {
  seaLevel: 0.30,
  mountainTreeMin: 0.56,
  mountainLevel: 0.74,
  snowLevel: 0.82,
  paperVeil: [244, 240, 231],
  paperVeilWeight: 0.18,
  edgeFadeRgb: '233, 228, 217',
  seasonalFarmColors: [
    'rgba(148, 184, 114, 0.36)',
    'rgba(112, 156, 92, 0.38)',
    'rgba(212, 174, 82, 0.42)',
    'rgba(168, 148, 118, 0.28)'
  ]
};

// Unified Node Scale (-5..-1 Barren Wilderness <-> 1..4 City / Pass)
// Durations are in Game Days (1x = 1 game-day/sec)
LGZ.LEVEL_META = {
  '-5': { title: '荒蕪五級', short: '荒五', slots: 0, popCap: 0, isWild: true, clearCost: 1500, clearTime: 105 },
  '-4': { title: '荒蕪四級', short: '荒四', slots: 0, popCap: 0, isWild: true, clearCost: 1050, clearTime: 90 },
  '-3': { title: '蠻荒絕域', short: '蠻荒', stepsLeft: 3, slots: 0, popCap: 0, isWild: true, clearCost: 700,  clearTime: 75 },
  '-2': { title: '榛莽深荒', short: '深荒', stepsLeft: 2, slots: 0, popCap: 0, isWild: true, clearCost: 450,  clearTime: 60 },
  '-1': { title: '草萊近荒', short: '近荒', stepsLeft: 1, slots: 0, popCap: 0, isWild: true, clearCost: 250,  clearTime: 45 },
  '1':  { title: '邑', short: '邑', slots: 2, popCap: 1000, upReq: 850,  upCost: 220, upTime: 60, isWild: false },
  '2':  { title: '城', short: '城', slots: 3, popCap: 2500, upReq: 2000, upCost: 320, upTime: 75, isWild: false },
  '3':  { title: '郡', short: '郡', slots: 4, popCap: 5000, upReq: 4200, upCost: 560, upTime: 90, isWild: false },
  '4':  { title: '都', short: '都', slots: 6, popCap: 9000, upReq: null, upCost: 0,   upTime: 0,  isWild: false },
  'pass': { title: '關隘', short: '關', slots: 3, popCap: 1200, upReq: null, upCost: 220, upTime: 60, isWild: false }
};

// 4 Color-Coded Architectural Routes for Contextual City Popover
LGZ.ROUTE_META = {
  agri:  { name: '農政', color: '#2f7d5b', bg: 'rgba(47, 125, 91, 0.12)', border: 'rgba(47, 125, 91, 0.36)' },
  civic: { name: '民生', color: '#b88224', bg: 'rgba(184, 130, 36, 0.13)', border: 'rgba(184, 130, 36, 0.38)' },
  edu:   { name: '文教', color: '#2c6694', bg: 'rgba(44, 102, 148, 0.12)', border: 'rgba(44, 102, 148, 0.36)' },
  mil:   { name: '軍事', color: '#a8382e', bg: 'rgba(168, 56, 46, 0.12)', border: 'rgba(168, 56, 46, 0.36)' }
};

// 4-Color "2 Base + 1 Capstone" Architectural Routes (Calendar Days Baseline)
LGZ.BUILDINGS = {
  // 農政 (綠)
  farm:       { name: '農田', short: '農', route: 'agri',  desc: '提升全國糧產與耕作基礎', baseCost: 110, baseTime: 60, maxCity: 4, maxPass: 0 },
  granary:    { name: '糧倉', short: '倉', route: 'agri',  desc: '提升城內存糧與國糧上限', baseCost: 120, baseTime: 60, maxCity: 4, maxPass: 5 },
  irrigation: { name: '水利', short: '水', route: 'agri',  desc: '需農田＋糧倉：穩產抗災、減少農役並緩解鄰城糧荒', baseCost: 170, baseTime: 75, maxCity: 3, maxPass: 0, isCapstone: true, prereqs: ['farm', 'granary'] },
  // 民生 (金)
  housing:    { name: '民居', short: '居', route: 'civic', desc: '每級人口上限 +250 並加速人口成長', baseCost: 100, baseTime: 45, maxCity: 4, maxPass: 0 },
  market:     { name: '市集', short: '市', route: 'civic', desc: '產出國庫稅收並開通商旅', baseCost: 130, baseTime: 60, maxCity: 4, maxPass: 0 },
  posthouse:  { name: '驛站', short: '驛', route: 'civic', desc: '需民居＋市集：行軍與使節提速、增商旅並支援慢速補員', baseCost: 165, baseTime: 70, maxCity: 3, maxPass: 0, isCapstone: true, prereqs: ['housing', 'market'] },
  // 軍事 (紅)
  defense:    { name: '戍樓', short: '戍', route: 'mil',   desc: '強化城垣耐久與守軍箭樓工事', baseCost: 140, baseTime: 60, maxCity: 4, maxPass: 5 },
  barracks:   { name: '軍營', short: '營', route: 'mil',   desc: '解鎖徵召／擴編／補員，每級整訓補員 +15% 與操練', baseCost: 150, baseTime: 60, maxCity: 4, maxPass: 5 },
  armory:     { name: '武庫', short: '庫', route: 'mil',   desc: '需戍樓＋軍營：1 級解鎖戰車、2 級解鎖銳士；全國軍團經驗 +4%/級', baseCost: 190, baseTime: 75, maxCity: 3, maxPass: 3, isCapstone: true, prereqs: ['defense', 'barracks'] },
  // 文教 (藍・國都專屬)
  academy:    { name: '學宮', short: '學', route: 'edu',   desc: '國都專屬：本城全設施 +5%/級、吸引在野英才、滋養禮法與聲譽', baseCost: 160, baseTime: 60, maxCity: 4, maxPass: 0, capitalOnly: true },
  embassy:    { name: '禮賓館', short: '賓', route: 'edu', desc: '國都專屬：每級增派 1 名使節，並減省外交與贈禮開支', baseCost: 170, baseTime: 70, maxCity: 3, maxPass: 0, capitalOnly: true },
  temple:     { name: '宗廟', short: '廟', route: 'edu',   desc: '國都專屬（需學宮＋禮賓館）：歲末大朝可舉行宗廟大祭，消怨增威望、授「歸心」並祈福', baseCost: 220, baseTime: 90, maxCity: 3, maxPass: 0, capitalOnly: true, isCapstone: true, prereqs: ['academy', 'embassy'] }
};
LGZ.BARBARIAN_BUILDING_NAMES = {
  farm:       { name: '牧場', short: '牧' },
  granary:    { name: '乾肉窖', short: '窖' },
  irrigation: { name: '水草澤', short: '澤' },
  housing:    { name: '氈帳群', short: '帳' },
  market:     { name: '互市', short: '市' },
  posthouse:  { name: '馬驛', short: '驛' },
  defense:    { name: '木柵望樓', short: '柵' },
  barracks:   { name: '穹廬騎營', short: '營' },
  armory:     { name: '鍛鐵爐', short: '爐' },
  academy:    { name: '薩滿壇', short: '壇' },
  embassy:    { name: '賓帳', short: '賓' },
  temple:     { name: '祭天壇', short: '天' }
};
LGZ.getBuildingDisplay = function(key, isBarbarian) {
  const base = LGZ.BUILDINGS[key] || { name: key, short: '?' };
  if (isBarbarian && LGZ.BARBARIAN_BUILDING_NAMES[key]) {
    return Object.assign({}, base, LGZ.BARBARIAN_BUILDING_NAMES[key]);
  }
  return base;
};
LGZ.BUILDING_ROUTES_ORDER = ['agri', 'civic', 'mil', 'edu'];

// 5 Military Unit Types (250 men = 1 營)
LGZ.UNITS = {
  inf:   { name: '步兵', short: '步', role: '持盾扛線・克弓械',     goldCost: 0.32, grainUpkeep: 0.0024, goldPerCamp: 5, speed: 34, atk: 1.0,  hp: 1.4,  reqArmory: 0 },
  arc:   { name: '弓兵', short: '弓', role: '無傷齊射・克戰車',     goldCost: 0.48, grainUpkeep: 0.0032, goldPerCamp: 5, speed: 34, atk: 1.45, hp: 0.72, reqArmory: 0 },
  siege: { name: '輜械', short: '械', role: '重砲轟垣・克戍樓',     goldCost: 0.60, grainUpkeep: 0.0032, goldPerCamp: 8, speed: 22, atk: 1.50, hp: 0.80, reqArmory: 0 },
  cav:   { name: '戰車', short: '車', role: '重車衝陣・克步兵',     goldCost: 0.88, grainUpkeep: 0.0056, goldPerCamp: 8, speed: 46, atk: 1.75, hp: 1.25, reqArmory: 1 },
  elite: { name: '銳士', short: '銳', role: '輕弩破陣・雙拍精兵',   goldCost: 0.80, grainUpkeep: 0.0040, goldPerCamp: 9, speed: 36, atk: 1.20, hp: 1.65, reqArmory: 2 }
};
LGZ.BARBARIAN_UNITS = {
  arc:   { name: '獵手', short: '獵', role: '林野游射・射速靈巧',   goldCost: 0.48, grainUpkeep: 0.0032, goldPerCamp: 5, speed: 38, atk: 1.55, hp: 0.75, reqArmory: 0 },
  cav:   { name: '胡騎', short: '騎', role: '馬弓游射・野戰強勢',   goldCost: 0.88, grainUpkeep: 0.0056, goldPerCamp: 8, speed: 55, atk: 1.55, hp: 1.05, reqArmory: 0 },
  elite: { name: '勇士', short: '勇', role: '悍勇衝鋒・雙拍精銳',   goldCost: 0.76, grainUpkeep: 0.0040, goldPerCamp: 9, speed: 40, atk: 1.38, hp: 1.40, reqArmory: 2 }
};
LGZ.BARBARIAN_CAV = LGZ.BARBARIAN_UNITS.cav;
LGZ.getUnitMeta = function(key, isBarbarian) {
  if (isBarbarian && LGZ.BARBARIAN_UNITS[key]) return LGZ.BARBARIAN_UNITS[key];
  return LGZ.UNITS[key] || LGZ.UNITS.inf;
};

LGZ.CAPITAL_BONUS = { grainPct: 0.20, goldPct: 0.20, popCapPct: 0.15, popRatePct: 0.20 };
LGZ.FAMOUS_TYPES = {
  agri:  { id: 'agri',  name: '沃野名城', bldgName: '沃野名田', tag: '農', shortDesc: '該城糧產 +30%（保底 +20/月）· 城垣耐久 +15', grainPct: 0.30, grainFlat: 20, defFlat: 15 },
  trade: { id: 'trade', name: '通衢名城', bldgName: '通衢商埠', tag: '商', shortDesc: '該城金錢 +30%（保底 +16/月）· 城垣耐久 +15', goldPct: 0.30, goldFlat: 16, defFlat: 15 },
  pop:   { id: 'pop',   name: '聚庶名城', bldgName: '聚庶大坊', tag: '口', shortDesc: '該城人口上限 +30% · 人口成長 +35% · 城垣耐久 +15', popCapPct: 0.30, popRatePct: 0.35, defFlat: 15 },
  fort:  { id: 'fort',  name: '雄鎮名城', bldgName: '雄鎮壁壘', tag: '防', shortDesc: '該城城垣耐久 +35%（保底 +45）· 圍城耗糧 -25%', defPct: 0.35, defFlat: 45, siegeDrainMul: 0.75 }
};

LGZ.LEGION_RULES = {
  minSize: 500,
  stepSize: 250,
  maxSize: 2000,
  popSafeFloor: 300
};

LGZ.UNIT_PRESETS = [
  { id: 'inf2',      name: '二步守陣', camps: { inf: 2, arc: 0, cav: 0, siege: 0, elite: 0 } },
  { id: 'inf_arc',   name: '步弓協同', camps: { inf: 1, arc: 1, cav: 0, siege: 0, elite: 0 } },
  { id: 'inf_cav',   name: '步車衝陣', camps: { inf: 1, arc: 0, cav: 1, siege: 0, elite: 0 } },
  { id: 'inf_siege', name: '步械攻城', camps: { inf: 1, arc: 0, cav: 0, siege: 1, elite: 0 } },
  { id: 'inf_elite', name: '步銳破陣', camps: { inf: 1, arc: 0, cav: 0, siege: 0, elite: 1 } }
];

LGZ.LEGION_NAMES = [
  '中軍', '上軍', '下軍', '左軍', '右軍', '新軍', '左廣', '右廣', '公族軍', '國人師',
  '武卒營', '銳士營', '技擊軍', '輕車師', '車右營', '戟士營', '材官營', '申息師', '百金師', '徒兵師'
];
LGZ.ROYAL_LEGION_NAMES = ['天子六師', '陪畿八師', '巡狩御師'];
LGZ.LEGION_TRAITS = [
  { id: 'steadfast', name: '善守', desc: '防守戰損 -12%' },
  { id: 'swift',     name: '疾行', desc: '行軍速度 +18%' },
  { id: 'breaker',   name: '破陣', desc: '攻城與衝鋒 +15%' },
  { id: 'frugal',    name: '節糧', desc: '境外耗糧 -18%' }
];

LGZ.SEASONS = ['孟春','仲春','季春','孟夏','仲夏','季夏','孟秋','仲秋','季秋','孟冬','仲冬','季冬'];


// Streamlined 4+1 AI Personalities (4 Huaxia + 1 Barbarian)
LGZ.AI_PERSONALITIES = {
  hegemon:      { id: 'hegemon',      name: '霸主擴張', desc: '好戰擴軍，善用輜械強攻名城' },
  virtuous:     { id: 'virtuous',     name: '王道深耕', desc: '重農興商，廣派使節通商並厚植國力' },
  guardian:     { id: 'guardian',     name: '堅壁守土', desc: '善築關隘戍樓聯防，重視同盟自保' },
  opportunist:  { id: 'opportunist',  name: '縱橫投機', desc: '善遣密探諜報，專趁鄰國虛弱時突襲' },
  raider:       { id: 'raider',       name: '掠地擴張', desc: '異族部眾：無視禮法、嗜戰劫掠' }
};
LGZ.MAJOR_PERSONALITIES = ['hegemon', 'virtuous', 'guardian', 'opportunist'];
LGZ.MINOR_PERSONALITIES = ['virtuous', 'guardian', 'opportunist'];
LGZ.normalizePersonality = function(pid) {
  if (!pid) return 'virtuous';
  if (pid === 'pacifist' || pid === 'merchant') return 'virtuous';
  if (pid === 'isolationist') return 'guardian';
  return LGZ.AI_PERSONALITIES[pid] ? pid : 'virtuous';
};
LGZ.pickAiPersonality = function(kind, randFn) {
  const r = (typeof randFn === 'function') ? randFn() : Math.random();
  if (kind === 'barbarian') return 'raider';
  if (kind === 'minor') {
    if (r < 0.45) return 'virtuous';
    if (r < 0.85) return 'guardian';
    return 'opportunist';
  }
  if (r < 0.25) return 'hegemon';
  if (r < 0.55) return 'virtuous';
  if (r < 0.80) return 'guardian';
  return 'opportunist';
};

// 4 Suzerain (Emperor) Personalities shaping Summit tastes & reactions
LGZ.SUZERAIN_PERSONALITIES = {
  ritual:    { id: 'ritual',    name: '重禮守成', desc: '好雅頌禮樂，厭粗豪張揚', bonus: { refined: 5, pragmatic: 1, bold: -4, crude: -6 } },
  martial:   { id: 'martial',   name: '尚武雄才', desc: '好豪邁強國策，嫌軟弱空談', bonus: { refined: -4, pragmatic: 2, bold: 8, crude: 0 } },
  pragmatic: { id: 'pragmatic', name: '務實惜財', desc: '好農桑平實策，冷對浮華空言', bonus: { refined: -3, pragmatic: 6, bold: -1, crude: -2 } },
  eccentric: { id: 'eccentric', name: '性情難測', desc: '喜怒無常，偶爾反賞直白奇語', bonus: { refined: -2, pragmatic: 0, bold: 3, crude: 7 } }
};

LGZ.AI_DIFFICULTIES = {
  gentle:   { id: 'gentle',   name: '寬和', tickMul: 1.45, bonusMul: 0.90, canGroup: false, maxGroup: 1 },
  standard: { id: 'standard', name: '標準', tickMul: 1.00, bonusMul: 1.00, canGroup: true,  maxGroup: 2 },
  harsh:    { id: 'harsh',    name: '嚴峻', tickMul: 0.72, bonusMul: 1.15, canGroup: true,  maxGroup: 6 }
};

LGZ.MAP_LENSES = [
  { id: 'terrain', name: '山川' },
  { id: 'faction', name: '疆域' },
  { id: 'agri',    name: '農桑' },
  { id: 'trade',   name: '商貿' },
  { id: 'pop',     name: '戶口' },
  { id: 'mil',     name: '軍防' }
];

LGZ.RELATION_TIERS = [
  { min: 60,   name: '親睦', color: '#2f7d5b' },
  { min: 20,   name: '交好', color: '#2c6694' },
  { min: -19,  name: '平交', color: '#6e6659' },
  { min: -59,  name: '疏離', color: '#b58024' },
  { min: -100, name: '仇隙', color: '#a8382e' }
];

LGZ.getRelationTier = function(val) {
  for (const t of LGZ.RELATION_TIERS) {
    if (val >= t.min) return t;
  }
  return LGZ.RELATION_TIERS[LGZ.RELATION_TIERS.length - 1];
};

LGZ.getRitualEraMeta = function(val) {
  const v = Math.max(0, Math.min(100, val !== undefined ? val : 50));
  let mul;
  if (v >= 80) mul = 1.45 + ((v - 80) / 20) * 0.10;
  else if (v >= 60) mul = 1.20 + ((v - 60) / 20) * 0.25;
  else if (v >= 50) mul = 1.08 + ((v - 50) / 10) * 0.12;
  else if (v >= 40) mul = 0.96 + ((v - 40) / 10) * 0.12;
  else if (v >= 30) mul = 0.70 + ((v - 30) / 10) * 0.26;
  else mul = Math.max(0.42, 0.52 + ((v - 20) / 10) * 0.18);
  const title = v >= 80 ? '禮樂盛世' : (v >= 60 ? '王綱尚存' : (v >= 40 ? '諸侯漸橫' : (v >= 20 ? '禮崩樂壞' : '文明永夜')));
  const tier = v >= 60 ? 3 : (v >= 40 ? 2 : (v >= 20 ? 1 : 0));
  return { title, mul, tier, nightMode: v < 20 };
};

LGZ.getRitualQualitative = function(val) {
  const v = Math.max(0, Math.min(100, val !== undefined ? val : 50));
  if (v >= 80) {
    return {
      title: '禮樂盛世',
      color: '#2f7d5b',
      summary: '四海賓服、王室鼎盛，天子可增設巡狩王師；諸侯私戰必受王使嚴譴，塞外胡騎亦不敢輕易叩關。'
    };
  }
  if (v >= 60) {
    return {
      title: '王綱尚存',
      color: '#2c6694',
      summary: '共主威望猶在、王室貢賦豐足；諸侯擅啟兵端將遭王使勒令停戰，塞外侵擾尚屬罕見。'
    };
  }
  if (v >= 40) {
    return {
      title: '諸侯漸橫',
      color: '#b07d24',
      summary: '王權微弱而禮制尚維一線；王使仍會干預列國私戰，然霸主擴張漸盛、塞外胡騎亦開始窺伺邊疆。'
    };
  }
  if (v >= 20) {
    return {
      title: '禮崩樂壞',
      color: '#a8382e',
      summary: '王室式微、貢賦枯竭，王師漸難維繫；天子已無力遣使干預諸侯兼併，塞外胡騎趁亂頻頻南下。'
    };
  }
  return {
    title: '文明永夜',
    color: '#4a3d6e',
    summary: '禮樂盡毀、長夜漫漫，王綱徹底傾頹；天下陷入無盡攻伐，唯有城池孤燈與烽火照亮山河。'
  };
};

// 公室五等爵位＋自立稱王（隨領土城數自動晉階：男 → 子 → 伯 → 侯 → 公；稱王自立 → 王）
LGZ.COURT_TIERS = {
  nan: {
    id: 'nan', rankChar: '男', name: '男爵之制', short: '男', minCities: 1, maxCities: 1,
    goldFlat: 6, goldPct: 0, grainFlat: 8, grainPct: 0,
    summitBonus: 0, repPerMonth: 0, promoteRep: 0,
    desc: '1 城。宮室儉約，固定公室常費最輕。'
  },
  zi: {
    id: 'zi', rankChar: '子', name: '子爵之制', short: '子', minCities: 2, maxCities: 3,
    goldFlat: 10, goldPct: 0, grainFlat: 12, grainPct: 0,
    summitBonus: 1, repPerMonth: 0, promoteRep: 2,
    desc: '2～3 城。初具宗廟儀制，晉階增聲譽、朝饗微添體面。'
  },
  bo: {
    id: 'bo', rankChar: '伯', name: '伯爵之制', short: '伯', minCities: 4, maxCities: 6,
    goldFlat: 14, goldPct: 0, grainFlat: 16, grainPct: 0,
    summitBonus: 2, repPerMonth: 0, promoteRep: 4,
    desc: '4～6 城。方鎮有聲，晉階增聲譽、具備僭號稱王門檻。'
  },
  hou: {
    id: 'hou', rankChar: '侯', name: '侯爵之制', short: '侯', minCities: 7, maxCities: 9,
    goldFlat: 19, goldPct: 0, grainFlat: 20, grainPct: 0,
    summitBonus: 3, repPerMonth: 0, promoteRep: 6,
    desc: '7～9 城。大邦威儀，車服隆盛、列國敬憚。'
  },
  gong: {
    id: 'gong', rankChar: '公', name: '公爵之制', short: '公', minCities: 10, maxCities: 999,
    goldFlat: 24, goldPct: 0, grainFlat: 24, grainPct: 0,
    summitBonus: 5, repPerMonth: 0, promoteRep: 8,
    desc: '10 城以上。上公盛儀，朝饗深得天子青眼。'
  },
  wang: {
    id: 'wang', rankChar: '王', name: '王室之制', short: '王', minCities: 4, maxCities: 999,
    goldFlat: 30, goldPct: 0, grainFlat: 30, grainPct: 0,
    summitBonus: 0, repPerMonth: 0, promoteRep: 0,
    desc: '自立稱王。僭擬王制、公室常費最高，不再奉天子朝饗。'
  }
};
LGZ.COURT_TIER_ORDER = ['nan', 'zi', 'bo', 'hou', 'gong'];
LGZ.SUBJECT_RANKS = [
  { idx: 0, key: 'li',   name: '隸',  title: '隸臣', barbName: '牧奴', barbTitle: '牧奴', salary: 6,  retainerSalary: 3,  hireCost: 16, govPct: -0.18, genPct: -0.14, envPct: -0.20, summitFlat: -20, bg: 'rgba(120,106,86,0.14)', col: '#5c5244', border: 'rgba(120,106,86,0.34)' },
  { idx: 1, key: 'shu',  name: '庶',  title: '庶士', barbName: '部民', barbTitle: '部民', salary: 9,  retainerSalary: 5,  hireCost: 24, govPct: -0.10, genPct: -0.08, envPct: -0.12, summitFlat: -10, bg: 'rgba(63,115,72,0.14)',  col: '#2e5936', border: 'rgba(63,115,72,0.34)' },
  { idx: 2, key: 'shi',  name: '士',  title: '士',   barbName: '勇士', barbTitle: '勇士', salary: 12, retainerSalary: 7,  hireCost: 36, govPct:  0.00, genPct:  0.00, envPct:  0.00, summitFlat:   0, bg: 'rgba(43,108,133,0.14)', col: '#1f4e63', border: 'rgba(43,108,133,0.35)' },
  { idx: 3, key: 'dafu', name: '大夫', title: '大夫', barbName: '千戶', barbTitle: '千戶', salary: 18, retainerSalary: 11, hireCost: 60, govPct:  0.03, genPct:  0.03, envPct:  0.05, summitFlat:   6, bg: 'rgba(181,128,36,0.18)', col: '#7a5210', border: 'rgba(181,128,36,0.45)' },
  { idx: 4, key: 'qing', name: '卿',  title: '卿相', barbName: '萬戶', barbTitle: '萬戶', salary: 26, retainerSalary: 16, hireCost: 90, govPct:  0.06, genPct:  0.05, envPct:  0.10, summitFlat:  12, bg: 'rgba(168,56,46,0.16)',  col: '#8a261e', border: 'rgba(168,56,46,0.42)' }
];
LGZ.getSubjectRankMeta = function(idx, isBarbarian) {
  const r = LGZ.SUBJECT_RANKS[Math.max(0, Math.min(4, idx !== undefined && idx !== null ? idx : 2))] || LGZ.SUBJECT_RANKS[2];
  return Object.assign({}, r, {
    displayName: isBarbarian ? r.barbName : r.name,
    displayTitle: isBarbarian ? r.barbTitle : r.title
  });
};
LGZ.COMMONER_PROMOTE_COST = 18;
LGZ.getAutoCourtTier = function(cityCount, nat) {
  if (nat && (nat.selfKing || nat.isSelfKing)) return 'wang';
  const order = LGZ.COURT_TIER_ORDER || ['nan', 'zi', 'bo', 'hou', 'gong'];
  let cityIdx = 0;
  if (cityCount >= 10) cityIdx = 4;
  else if (cityCount >= 7) cityIdx = 3;
  else if (cityCount >= 4) cityIdx = 2;
  else if (cityCount >= 2) cityIdx = 1;
  let floorIdx = 0;
  if (nat) {
    if (nat.courtTier) {
      const curIdx = order.indexOf(nat.courtTier);
      if (curIdx > floorIdx) floorIdx = curIdx;
    }
    if (nat.peakCourtTierIdx && nat.peakCourtTierIdx >= 1) {
      const pkIdx = Math.min(order.length - 1, nat.peakCourtTierIdx - 1);
      if (pkIdx > floorIdx) floorIdx = pkIdx;
    }
  }
  return order[Math.max(cityIdx, floorIdx)];
};
LGZ.getMonarchTitle = function(state, nat) {
  if (!nat) return '國君';
  if (nat.isSuzerain) return `${nat.dynasty || ''}天子`;
  if (nat.isBarbarian) return (LGZ.getBarbarianRulerTitle ? LGZ.getBarbarianRulerTitle(nat.name) : '大酋');
  if (nat.selfKing || nat.isSelfKing) return `${nat.char}王`;
  return `${nat.char}國國君`;
};

LGZ.getWorldRankHint = function(rank, total, kind) {
  if (!total || total <= 1) return '獨步天下';
  const ratio = (rank - 1) / Math.max(1, total - 1);
  if (kind === 'cities') {
    if (rank === 1) return '雄踞天下第一';
    if (ratio <= 0.35) return '大國之勢';
    if (ratio <= 0.7) return '中流諸侯';
    return '偏安一隅';
  }
  if (kind === 'pop') {
    if (rank === 1) return '萬民雲集之冠';
    if (ratio <= 0.35) return '生齒繁盛';
    if (ratio <= 0.7) return '民生平穩';
    return '地廣人稀';
  }
  if (kind === 'power') {
    if (rank === 1) return '冠絕諸侯';
    if (ratio <= 0.35) return '強藩列強';
    if (ratio <= 0.7) return '足堪自保';
    return '勢單力薄';
  }
  return rank === 1 ? '名列前茅' : '尚稱安穩';
};

LGZ.getIntelStrengthBand = function(troops) {
  if (troops <= 0) return '城內空虛，似無駐軍';
  if (troops < 400) return '守卒寥寥（約數百）';
  if (troops < 900) return '兵馬尚稱齊整（近千餘）';
  if (troops < 1600) return '旌旗蔽日（千餘雄兵）';
  return '重兵雲集、壁壘森嚴';
};

LGZ.GENERAL_MARCH_QUIPS = [
  '末將領命，即刻拔營啟程！',
  '三軍聽令，星夜兼程！',
  '旌旗所指，敢不效死！',
  '軍糧已備，全師開拔！',
  '臣必不負君上所託，此去定克強敵！',
  '傳令前鋒開道，中軍隨後跟進！'
];

LGZ.LEGION_TREES = {
  def: {
    name: '堅陣', color: '#2c6694',
    tiers: [
      { title: '固守', desc: '全軍戰損 -10%' },
      { title: '鐵壁', desc: '後排弓械受損 -18%' },
      { title: '不動如山', desc: '撤軍零殿後折損 · 斷糧交鋒戰力不衰' }
    ]
  },
  atk: {
    name: '銳進', color: '#a8382e',
    tiers: [
      { title: '鋒銳', desc: '全軍交鋒傷害 +10%' },
      { title: '破陣', desc: '戰車／胡騎與輜械傷害 +18%' },
      { title: '摧枯拉朽', desc: '追加城垣重擊 · 勝戰回氣奪糧' }
    ]
  },
  log: {
    name: '輜重', color: '#2f7d5b',
    tiers: [
      { title: '急行', desc: '行軍移速 +15% · 攜糧 +20%' },
      { title: '就糧', desc: '境外耗糧 -20% · 補員 +35%' },
      { title: '千里轉運', desc: '無視軍營限制，己方或同盟城邑皆可自動補員' }
    ]
  }
};

// 26 Spring & Autumn Summit Poems & Speeches (Refined / Pragmatic / Bold / Crude)
LGZ.SUMMIT_POEMS = [
  { id: 'luming',   style: 'refined',   title: '賦《鹿鳴》', text: '「呦呦鹿鳴，食野之苹；我有嘉賓，鼓瑟吹笙。」願天下息兵敦睦，共奉王室。', baseScore: 16 },
  { id: 'zhanlu',   style: 'refined',   title: '賦《湛露》', text: '「湛湛露斯，匪陽不晞；厭厭夜飲，不醉無歸。」頌天子恩澤廣被四海。', baseScore: 15 },
  { id: 'wenwang',  style: 'refined',   title: '賦《文王》', text: '「周雖舊邦，其命維新。」願諸侯各守封疆，復先王禮樂之治。', baseScore: 18 },
  { id: 'liaoxiao', style: 'refined',   title: '賦《蓼蕭》', text: '「既見君子，我心寫兮；燕笑語兮，是以有譽處兮。」以謙卑之姿賀盟會盛典。', baseScore: 14 },
  { id: 'qiao',     style: 'refined',   title: '賦《淇奧》', text: '「瞻彼淇奧，綠竹猗猗；有匪君子，如切如磋。」稱頌王室與列國雅度。', baseScore: 15 },
  { id: 'caiwei',   style: 'refined',   title: '賦《采薇》', text: '「昔我往矣，楊柳依依；今我來思，雨雪霏霏。」嘆征戰之苦，籲諸侯慎兵。', baseScore: 13 },
  { id: 'tonggong', style: 'refined',   title: '賦《彤弓》', text: '「彤弓弨兮，受言藏之；我有嘉賓，中心貺之。」讚天子賞罰有度、懷柔四方。', baseScore: 16 },
  { id: 'nanshan',  style: 'refined',   title: '賦《南山有臺》', text: '「樂只君子，邦家之基；樂只君子，萬壽無期。」祝王室長青、宗社永固。', baseScore: 15 },

  { id: 'famu',     style: 'pragmatic', title: '賦《伐木》', text: '「伐木丁丁，鳥鳴嚶嚶；矧伊人矣，不求友生？」倡議列國互通商賈、互不侵擾。', baseScore: 12 },
  { id: 'wuyi',     style: 'pragmatic', title: '賦《無衣》', text: '「豈曰無衣？與子同袍！」宣示願隨王室共討無道暴君。', baseScore: 11 },
  { id: 'jizui',    style: 'pragmatic', title: '賦《既醉》', text: '「既醉以酒，既飽以德。」順水推舟請天子明定各國疆界與商路。', baseScore: 10 },
  { id: 'didu',     style: 'pragmatic', title: '陳《息民策》', text: '「民以食為天，兵以糧為命。」務實建請減免兵役、共興農桑。', baseScore: 12 },
  { id: 'qiyue',    style: 'pragmatic', title: '賦《七月》', text: '「七月流火，九月授衣。」詳陳稼穡艱辛，籲請量歲收定貢賦。', baseScore: 13 },
  { id: 'huanghua', style: 'pragmatic', title: '賦《皇皇者華》', text: '「駪駪征夫，每懷靡及。」主張通驛置使，常保列國音問不絕。', baseScore: 11 },

  { id: 'dawu',     style: 'bold',      title: '賦《大武》', text: '「於皇武王，無競維烈！」隱喻弱肉強食，暗向與會列強耀武。', baseScore: 4 },
  { id: 'wending',  style: 'bold',      title: '問九鼎輕重', text: '「敢問王室九鼎大小輕重幾何？」語帶鋒芒，令滿座諸侯失色。', baseScore: -6 },
  { id: 'chuche',   style: 'bold',      title: '賦《出車》', text: '「我出我車，于彼牧矣。」直言邊境不寧，本國唯有以戰止戰。', baseScore: 5 },
  { id: 'changfa',  style: 'bold',      title: '賦《長發》', text: '「武王載旆，有虔秉鉞。」自比大國霸主，要求弱邦納貢稱臣。', baseScore: 2 },
  { id: 'liuyue',   style: 'bold',      title: '賦《六月》', text: '「六月棲棲，戎車既飭。」明言本國車馬齊備，不懼任何強敵來犯。', baseScore: 5 },
  { id: 'jianghan', style: 'bold',      title: '賦《江漢》', text: '「江漢浮浮，武夫滔滔。」誇耀疆土開闢之功，氣壓群侯。', baseScore: 3 },

  { id: 'crude_gold',  style: 'crude', title: '直白討賞', text: '「寡人帶兵不帶書，詩經背不來！天子少囉嗦，今天到底賜不賜金？」', baseScore: -8 },
  { id: 'crude_boar',  style: 'crude', title: '山豬論天下', text: '「這天下就跟山豬拱菜園一樣，誰獠牙長誰吃飽，扯啥禮法！」', baseScore: -10 },
  { id: 'crude_lamb',  style: 'crude', title: '嫌棄御宴', text: '「這王都酒淡肉柴，聽諸公唸經唸得耳朵起繭，不如回大帳烤羊腿！」', baseScore: -7 },
  { id: 'crude_land',  style: 'crude', title: '粗豪分贓', text: '「聽君一席話，不如看半本糧帳——咱們明人別說暗話，旁邊荒地歸誰？」', baseScore: -4 },
  { id: 'crude_wine',  style: 'crude', title: '摔杯催席', text: '「這青銅爵小得塞牙縫都不夠，換大碗來！聊完早些散場！」', baseScore: -6 },
  { id: 'crude_horse', style: 'crude', title: '炫耀戰馬', text: '「諸公在這吟詩作對，不如去校場看看寡人新套的四馬戰車！」', baseScore: -5 }
];

// 2.5 minutes per 90-day Season at 1x -> 150s / 90 = 1.6667 real-seconds per game-day (10 min/year @ 1x)
LGZ.DAY_SEC = 150 / 90;
LGZ.MONTH_SEC = 50; // 30 game-days = 1 game-month

LGZ.WEATHER_META = {
  drought: { name: '大旱', desc: '赤地千里、河道淺枯，農收驟減' },
  dry:     { name: '亢陽', desc: '日照偏盛、道途乾爽，宜出師行軍' },
  clear:   { name: '和暢', desc: '風調雨順，行止如常' },
  rain:    { name: '霪雨', desc: '細雨綿綿，道途微濡、行軍稍緩' },
  storm:   { name: '豪雨', desc: '滂沱大雨、河水暴漲，泥濘阻道' },
  snow:    { name: '暴雪', desc: '大雪紛飛、寒風凜冽，行軍耗糧甚鉅' }
};

LGZ.DISASTER_META = {
  locust:   { id: 'locust',   name: '飛蝗蔽日', short: '飛蝗', desc: '久旱生蝗、遮天蔽日，諸城農田收成銳減' },
  wildfire: { id: 'wildfire', name: '野火燎原', short: '野火', desc: '秋冬亢旱、荒原烈火蔓延，煙塵蔽空、折損生齒並阻滯糧運' },
  plague:   { id: 'plague',   name: '大水生疫', short: '疫癘', desc: '河澤氾濫成潦、疫癘暗生，折損民口、損田且泥濘阻道' },
  blizzard: { id: 'blizzard', name: '冰封道絕', short: '冰封', desc: '酷寒封江、關山積雪，山道行軍大滯且遠征耗糧劇增' }
};

// v1.4.0: 5-tier continuous Markov weather (-2 大旱 .. 0 和暢 .. +2 豪雨/暴雪)
LGZ.weatherTierToId = function(tier, seasonIdx) {
  const t = Math.max(-2, Math.min(2, Math.round(tier || 0)));
  if (t <= -2) return 'drought';
  if (t === -1) return 'dry';
  if (t === 0) return 'clear';
  if (t === 1) return seasonIdx === 3 ? 'snow' : 'rain';
  return seasonIdx === 3 ? 'snow' : 'storm';
};

LGZ.stepWeatherMarkov = function(state) {
  if (!state) return { changed: false, disasterChanged: false };
  const sIdx = state.seasonIdx || 0;
  const prevTier = (state.weatherTier !== undefined && state.weatherTier !== null) ? state.weatherTier : 0;
  const prevDisaster = state.disaster || null;
  let nextTier = prevTier;

  // Temple Prayer gently pulls extreme weather back toward 0 (和暢)
  const hasPrayer = (state.templePrayerBonus || 0) > 0;
  if (hasPrayer && prevTier !== 0 && Math.random() < 0.68) {
    nextTier = prevTier > 0 ? prevTier - 1 : prevTier + 1;
    state.templePrayerBonus = Math.max(0, state.templePrayerBonus - 1);
  } else {
    const rl = state.ritualLaw !== undefined ? state.ritualLaw : 60;
    const seasonBias = [0.06, -0.04, -0.08, 0.12][sIdx % 4];
    // High Ritual Law pulls weather gently back toward 0 (風調雨順); low Ritual Law allows wider swings
    const rlReversion = rl >= 70 ? 0.20 : (rl < 40 ? 0.10 : 0.14);
    const meanRev = -prevTier * rlReversion;
    const drift = seasonBias + meanRev;
    const pUp = Math.max(0.06, Math.min(0.54, (rl >= 70 ? 0.24 : 0.28) + drift));
    const pDown = Math.max(0.06, Math.min(0.54, (rl >= 70 ? 0.24 : 0.28) - drift));
    const r = Math.random();
    if (r < pDown) nextTier = Math.max(-2, prevTier - 1);
    else if (r < pDown + pUp) nextTier = Math.min(2, prevTier + 1);
    else nextTier = prevTier;
  }

  state.weatherTier = nextTier;
  state.weather = LGZ.weatherTierToId(nextTier, sIdx);
  if (Math.abs(nextTier) === 2 && nextTier === prevTier) {
    state.weatherStreak = (state.weatherStreak || 1) + 1;
  } else if (Math.abs(nextTier) === 2) {
    state.weatherStreak = 1;
  } else {
    state.weatherStreak = 0;
  }
  if (sIdx === 3 && nextTier >= 1) state.hadWinterSnow = true;

  // Secondary Disasters (only at extremes -2 / +2, scaled by Ritual Law)
  let nextDisaster = null;
  const streak = state.weatherStreak || 0;
  const rlNow = state.ritualLaw !== undefined ? state.ritualLaw : 60;
  const disScale = rlNow >= 70 ? 0.45 : (rlNow < 40 ? 1.05 : 0.72);
  if (nextTier === -2) {
    if (sIdx === 0 || sIdx === 1) {
      const pLoc = (streak >= 2 ? 0.68 : 0.42) * disScale;
      if ((prevDisaster === 'locust' && Math.random() < 0.72) || Math.random() < pLoc) nextDisaster = 'locust';
    } else {
      const pFire = (streak >= 2 ? 0.64 : 0.38) * disScale;
      if ((prevDisaster === 'wildfire' && Math.random() < 0.70) || Math.random() < pFire) nextDisaster = 'wildfire';
    }
  } else if (nextTier === 2) {
    if (sIdx === 3) {
      const pBliz = (streak >= 2 ? 0.74 : 0.48) * disScale;
      if ((prevDisaster === 'blizzard' && Math.random() < 0.75) || Math.random() < pBliz) nextDisaster = 'blizzard';
    } else {
      const pPlag = (streak >= 2 ? 0.66 : 0.38) * disScale;
      if ((prevDisaster === 'plague' && Math.random() < 0.70) || Math.random() < pPlag) nextDisaster = 'plague';
    }
  }
  state.disaster = nextDisaster;
  return {
    prevTier,
    nextTier,
    changed: nextTier !== prevTier,
    prevDisaster,
    nextDisaster,
    disasterChanged: nextDisaster !== prevDisaster
  };
};

LGZ.getWeatherEffect = function(state) {
  const s = (state && state.seasonIdx !== undefined) ? state.seasonIdx : 0;
  let tier = (state && state.weatherTier !== undefined && state.weatherTier !== null) ? state.weatherTier : null;
  const w = (state && state.weather) || 'clear';
  if (tier === null) {
    if (w === 'drought') tier = -2;
    else if (w === 'dry') tier = -1;
    else if (w === 'storm') tier = 2;
    else if (w === 'rain') tier = 1;
    else if (w === 'snow') tier = 2;
    else tier = 0;
  }
  const dis = (state && state.disaster) || null;
  const disMeta = dis && LGZ.DISASTER_META[dis] ? LGZ.DISASTER_META[dis] : null;
  const springBonus = (s === 0 && state && state.hadWinterSnow) ? 0.08 : 0;
  const autumnBonus = (s === 2) ? 0.15 : 0;

  let res;
  if (tier <= -2) {
    res = {
      tier: -2, id: 'drought', name: s === 1 ? '酷旱' : '大旱',
      grainMul: 0.78 + autumnBonus * 0.4,
      marchMul: 1.02,
      mountainMarchMul: 1.0,
      foreignUpkeepMul: 1.08,
      popRateMul: 0.90,
      desc: '久旱無雨、河澤淺枯，諸城農收減損'
    };
  } else if (tier === -1) {
    res = {
      tier: -1, id: 'dry', name: s === 2 ? '秋爽' : (s === 3 ? '寒晴' : (s === 1 ? '亢陽' : '春晴')),
      grainMul: (s === 1 ? 0.94 : 1.0) + springBonus + autumnBonus,
      marchMul: s === 3 ? 0.92 : 1.02,
      mountainMarchMul: s === 3 ? 0.88 : 1.0,
      foreignUpkeepMul: s === 3 ? 1.08 : 1.0,
      popRateMul: 1.0,
      desc: s === 2 ? '天高氣爽、五穀豐稔，宜行軍與秋收' : (s === 3 ? '嚴冬晴冷，道途尚通而耗糧略增' : '日照偏盛、道途乾爽，宜出師征伐')
    };
  } else if (tier === 0) {
    res = {
      tier: 0, id: 'clear', name: s === 0 ? '春和' : (s === 1 ? '夏晴' : (s === 2 ? '秋和' : '冬晴')),
      grainMul: 1.0 + springBonus + autumnBonus,
      marchMul: s === 3 ? 0.92 : 1.0,
      mountainMarchMul: s === 3 ? 0.88 : 1.0,
      foreignUpkeepMul: s === 3 ? 1.08 : 1.0,
      popRateMul: 1.0,
      desc: springBonus > 0 ? '春和景明、瑞雪兆豐，開春農收頗豐' : (s === 2 ? '秋氣清和，五穀大稔，國糧豐盈' : '風調雨順，行止如常')
    };
  } else if (tier === 1) {
    if (s === 3) {
      res = {
        tier: 1, id: 'snow', name: '瑞雪',
        grainMul: 1.0,
        marchMul: 0.85,
        mountainMarchMul: 0.78,
        foreignUpkeepMul: 1.15,
        popRateMul: 0.96,
        desc: '瑞雪紛飛，行軍稍滯且遠征耗糧漸增，然兆來年春收'
      };
    } else {
      res = {
        tier: 1, id: 'rain', name: s === 0 ? '春雨' : (s === 2 ? '秋雨' : '霪雨'),
        grainMul: (s === 0 ? 1.10 : (s === 2 ? 1.05 : 1.0)) + springBonus,
        marchMul: 0.92,
        mountainMarchMul: 0.88,
        foreignUpkeepMul: 1.02,
        popRateMul: 1.0,
        desc: s === 0 ? '春雨潤田，農桑漸豐而道途微濡' : '陰雨綿綿，道途微濡、師旅稍緩'
      };
    }
  } else {
    if (s === 3) {
      res = {
        tier: 2, id: 'snow', name: '暴雪',
        grainMul: 0.95,
        marchMul: 0.76,
        mountainMarchMul: 0.65,
        foreignUpkeepMul: 1.24,
        popRateMul: 0.92,
        desc: '嚴冬暴雪漫天，遠征耗糧甚鉅、關山行軍遲滯'
      };
    } else {
      res = {
        tier: 2, id: 'storm', name: '豪雨',
        grainMul: 0.88 + autumnBonus * 0.3,
        marchMul: 0.82,
        mountainMarchMul: 0.76,
        foreignUpkeepMul: 1.06,
        popRateMul: 0.84,
        desc: '豪雨滂沱、河澤暴漲，道途泥濘、師旅受阻'
      };
    }
  }

  // Apply secondary disaster modifiers
  res.disaster = dis;
  res.disasterName = disMeta ? disMeta.name : null;
  res.disasterShort = disMeta ? disMeta.short : null;
  res.popAttritionRate = 0;
  if (dis === 'locust') {
    res.grainMul = Math.max(0.50, res.grainMul * 0.78);
    res.desc = `${disMeta.name}：${disMeta.desc}`;
  } else if (dis === 'wildfire') {
    res.grainMul = Math.max(0.55, res.grainMul * 0.88);
    res.marchMul = Math.min(res.marchMul, 0.90);
    res.foreignUpkeepMul = Math.max(res.foreignUpkeepMul, 1.12);
    res.popAttritionRate = 0.014;
    res.desc = `${disMeta.name}：${disMeta.desc}`;
  } else if (dis === 'plague') {
    res.grainMul = Math.max(0.55, res.grainMul * 0.85);
    res.popRateMul = Math.min(res.popRateMul, 0.35);
    res.marchMul = Math.min(res.marchMul, 0.76);
    res.popAttritionRate = 0.022;
    res.desc = `${disMeta.name}：${disMeta.desc}`;
  } else if (dis === 'blizzard') {
    res.marchMul = Math.min(res.marchMul, 0.68);
    res.mountainMarchMul = Math.min(res.mountainMarchMul, 0.55);
    res.foreignUpkeepMul = Math.max(res.foreignUpkeepMul, 1.32);
    res.desc = `${disMeta.name}：${disMeta.desc}`;
  }
  return res;
};

LGZ.secToDays = function(sec) { return Math.max(1, Math.ceil((sec || 0) / (LGZ.DAY_SEC || (150 / 90)))); };
