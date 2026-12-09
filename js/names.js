window.LGZ = window.LGZ || {};

// Classic Spring & Autumn / Warring States + Archaic State Names (53)
LGZ.NATION_CHARS = [
  '秦','齊','楚','燕','韓','趙','魏','晉','吳','越','魯','宋','鄭','周',
  '虞','虢','衛','蔡','許','陳','杞','隨','庸','舒','紀','鄶','代','黎','唐','黃','江',
  '曹','畢','應','蔣','毛','滑','溫','原','沈','梁','賈','耿','霍','芮','樊',
  '呂','宿','頓','胡','羅','夔','曾'
];

// Dedicated Royal Suzerain Dynasty Pool (Randomized each game -> e.g., 虞曆 / 崇曆 / 昭曆)
LGZ.ROYAL_DYNASTY_POOL = [
  '虞','夏','商','殷','唐','崇','黎','亳','郟','豐','鎬','洛','岐','昭','雍','旻','莘','扈','陶','緜'
];

// Imperial Era Name Components (e.g., 昭寧、景和、宣德、永熙、元平)
LGZ.ERA_NAME_A = ['昭','景','宣','永','元','康','弘','光','文','貞','啟','嘉','承','太','建','咸','清','寧'];
LGZ.ERA_NAME_B = ['寧','和','德','熙','平','泰','業','啟','安','元','昌','明','祐','康','隆','順','慶','興'];

LGZ.generateEraName = function(rng, exclude) {
  const r = rng || Math.random;
  for (let i = 0; i < 40; i++) {
    const a = LGZ.ERA_NAME_A[Math.floor(r() * LGZ.ERA_NAME_A.length)];
    const b = LGZ.ERA_NAME_B[Math.floor(r() * LGZ.ERA_NAME_B.length)];
    if (a === b) continue;
    const nm = a + b;
    if (exclude && nm === exclude) continue;
    return nm;
  }
  return '昭寧';
};

// Dedicated Archaic Minor-State Pool (Reserved for Minor City-States elevating into Formal Nations, 40)
LGZ.MINOR_UNIQUE_NATIONS = [
  '中山','義渠','巴','蜀','徐','萊','莒','郯','滕','薛','郕','邢','鄧','申','息','滇','鄀','弦',
  '鄒','費','邾','鄫','向','譚','遂','鄣','任','根牟','鍾吾',
  '絞','州','蓼','六','巢','桐','番','夜郎','孤竹','鮮虞','杜'
];

// Faction Architectural Material Palettes (Roof Glaze × Wall Stone × Shadow × Halo)
LGZ.NATION_COLORS = [
  { fill: '#b83c30', roof: '#c44236', wallL: '#f2e8da', wallR: '#cbbca8', stroke: '#6e1c14', tint: 'rgba(184, 60, 48, 0.14)', name: '朱砂象牙' },
  { fill: '#2c6694', roof: '#3474a8', wallL: '#e4eaf0', wallR: '#b2c2d1', stroke: '#163957', tint: 'rgba(44, 102, 148, 0.14)', name: '靛青海石' },
  { fill: '#2f7d5b', roof: '#3a8f6a', wallL: '#e9f0e8', wallR: '#b4c9b8', stroke: '#164531', tint: 'rgba(47, 125, 91, 0.14)', name: '石綠青瓦' },
  { fill: '#b58024', roof: '#cc942e', wallL: '#f5ecd8', wallR: '#cfbda0', stroke: '#63430c', tint: 'rgba(181, 128, 36, 0.15)', name: '鎏金暖土' },
  { fill: '#7c4b87', roof: '#8d5899', wallL: '#eee6f0', wallR: '#c2b3c7', stroke: '#42204a', tint: 'rgba(124, 75, 135, 0.14)', name: '黛紫霜壁' },
  { fill: '#2b7c85', roof: '#368f99', wallL: '#e5f0f0', wallR: '#b0c9cc', stroke: '#144247', tint: 'rgba(43, 124, 133, 0.14)', name: '青瓷碧琉' },
  { fill: '#a6512c', roof: '#ba5d34', wallL: '#f2e6dc', wallR: '#ccb5a3', stroke: '#59250f', tint: 'rgba(166, 81, 44, 0.14)', name: '赤陶赭垣' },
  { fill: '#576b39', roof: '#688044', wallL: '#ecefe4', wallR: '#bec4b0', stroke: '#2c381a', tint: 'rgba(87, 107, 57, 0.14)', name: '松煙古石' },
  { fill: '#3d5075', roof: '#4b618c', wallL: '#e6eaf2', wallR: '#b5bfd1', stroke: '#1d2940', tint: 'rgba(61, 80, 117, 0.14)', name: '紺青玄瓦' },
  { fill: '#993d5a', roof: '#ad4969', wallL: '#f2e6ea', wallR: '#ccb3bc', stroke: '#52192c', tint: 'rgba(153, 61, 90, 0.14)', name: '絳紅梅垣' },
  { fill: '#7d6532', roof: '#94783c', wallL: '#f2ede0', wallR: '#c9bfa8', stroke: '#423314', tint: 'rgba(125, 101, 50, 0.14)', name: '秋香古銅' },
  { fill: '#457069', roof: '#52857c', wallL: '#e6f0ee', wallR: '#b2c9c5', stroke: '#1e3b36', tint: 'rgba(69, 112, 105, 0.14)', name: '蒼苔玉璧' },
  { fill: '#6b5344', roof: '#7f6351', wallL: '#efe9e4', wallR: '#c4b8b0', stroke: '#38281e', tint: 'rgba(107, 83, 68, 0.14)', name: '沉香褐土' }
];
LGZ.MINOR_PALETTE = { fill: '#7d7466', roof: '#8d8475', wallL: '#e3ddd2', wallR: '#b8b0a2', stroke: '#4a4339' };

// 180 Pure 2-Character Archaic Geographic Root Names
LGZ.CITY_NAME_POOL = [
  '曲沃','高陵','平陸','東阿','澠池','商於','南宛','清洛','臨川','白水',
  '陽翟','襄垣','河內','長社','新鄭','上黨','蒲坂','汾陰','平陽','絳北',
  '朝歌','濮陽','定陶','鉅野','蘭陵','下邳','壽春','鍾離','濡須','皖口',
  '江陵','竟陵','隨陽','新野','夷陵','秭歸','魚復','墊江','閬中','漢中',
  '陳倉','汧陽','隴西','上邽','安定','北地','義渠','膚施','離石','西河',
  '茲氏','平遙','介休','臨汾','聞喜','解梁','潼津','華陰','藍田','商洛',
  '武陽','丹水','內鄉','魯山','鄢陵','扶溝','陳留','雍丘','睢陽','沛陽',
  '滕陽','曲阜','即墨','淄川','千乘','平原','南皮','漁陽','薊丘','易水',
  '盧奴','常山','鉅鹿','廣平','清河','館陶','博平','茌平','萊蕪','滎陽',
  '成皋','鞏洛','偃師','伊闕','陸渾','弘農','陝陌','芮陽','韓原','梁山',
  '夏陽','頻陽','櫟陽','杜陵','鄠杜','眉塢','岐陽','寶雞','散原','街亭',
  '天水','武威','張掖','朔方','雲中','雁門','代谷','上谷','涿鹿','無終',
  '咸陽','扶風','渭南','涇陽','臨晉','陰晉','少梁','武功','好畤','河曲','殽函','漆沮',
  '邯鄲','大梁','安邑','晉陽','馬邑','長子','屯留','壺口','河陽','修武','葉陽','許田','密陽','邲陽','滑臺','溫原',
  '臨淄','高唐','聊攝','博昌','莒陽','費陽','薛陽','陶丘','陰平','武遂','鄚丘','涿陽','令支','無極','柏人','邢臺',
  '紀南','丹陽','陳郢','蔡陽','襄陽','樊口','夏口','長沙','洞庭','姑蘇','會稽','廣陵','大彭','梓潼','南鄭','巫山'
];

LGZ.WILD_PREFIX_POOL = [
  '桑林','白水','渭濱','大澤','平陽','赤土','陰山','黃榆','石門','清溪',
  '長堤','蘆洲','楓橋','古渡','寒原','青丘','枯井','松坡','竹塢','柳岸',
  '沙洲','北陌','南陂','西嶺','東皋','荻港','草塘','荒陂','石梁','木蘭',
  '杏村','柏崖','槐里','桐柏','荊門','茅津','棘陽','蒲澤','蓼洲','蘋溪',
  '煙渚','霜坪','雲麓','風陵','雨坪','雪澗','苔原','礫灘','泥澤','土崗',
  '黑水','丹崖','紫荊','翠微','蒼坪','玄澗','素沙','碧潭','黃土','赤壁',
  '舊壘','殘垣','古驛','廢渡','牧野','獵場','鹿鳴','鴻溝','馬陵','牛首',
  '羊腸','虎牢','龍門','鳳棲','鶴汀','鷗渚','燕尾','雞鳴','犬丘','白馬'
];

// Semi-Fictionalized Spring & Autumn Dignified Character Name Pool
LGZ.PERSON_SURNAMES_SINGLE = [
  '祁','荀','晏','欒','范','柏','竇','沈','辛','尹','樊','邵','段','耿','杜',
  '董','盧','馮','高','程','崔','裴','賀','許','虞','嚴','薛','衛','端','樂',
  '孟','季','公','史','左','石','田','謝','周','鄭','韓','魏','蘇','屈','景'
];
LGZ.PERSON_SURNAMES_COMPOUND = [
  '司徒','司寇','太叔','叔孫','仲孫','東郭','西門','南宮','北宮','子車','公冶','公孫','司馬'
];
LGZ.PERSON_GIVEN_CIVIL = [
  '舒','安','平','明','敬','修','寬','衡','度','禮','雍','和','遠','慎','直','簡','言','嘉','寧','清','惠','恪','文','宣','哲','穆'
];
LGZ.PERSON_GIVEN_MIL = [
  '桓','固','毅','貞','昭','威','剛','定','勝','亢','果','烈','靖','武','銳','盾','猛','勇','雄','肅'
];
LGZ.PERSON_RANK_PREFIX = ['伯','仲','叔','季','子','孟'];
LGZ.PERSON_BLACKLIST = new Set([
  '白起','商鞅','衛鞅','張儀','蘇秦','廉頗','李牧','王翦','蒙恬','孫臏','吳起',
  '子產','季札','管仲','晏嬰','欒書','郤克','范蠡','伍員','呂不韋','藺相如','公孫衍'
]);

LGZ.generatePersonName = function(state, role, rng) {
  const r = rng || Math.random;
  const used = new Set();
  if (state && state.envoys) {
    for (const e of state.envoys) if (e.name) used.add(e.name);
  }
  if (state && state.talents) {
    for (const t of state.talents) if (t.name) used.add(t.name);
  }
  const poolGiven = role === 'general' ? LGZ.PERSON_GIVEN_MIL : LGZ.PERSON_GIVEN_CIVIL;
  for (let tries = 0; tries < 90; tries++) {
    const useComp = r() < 0.22;
    const sur = useComp
      ? LGZ.PERSON_SURNAMES_COMPOUND[Math.floor(r() * LGZ.PERSON_SURNAMES_COMPOUND.length)]
      : LGZ.PERSON_SURNAMES_SINGLE[Math.floor(r() * LGZ.PERSON_SURNAMES_SINGLE.length)];
    let given;
    if (!useComp && r() < 0.45) {
      const pref = LGZ.PERSON_RANK_PREFIX[Math.floor(r() * LGZ.PERSON_RANK_PREFIX.length)];
      const ch = poolGiven[Math.floor(r() * poolGiven.length)];
      given = pref + ch;
    } else {
      given = poolGiven[Math.floor(r() * poolGiven.length)];
    }
    const full = sur + given;
    if (sur.includes(given[0]) || LGZ.PERSON_BLACKLIST.has(full) || used.has(full)) continue;
    return full;
  }
  return '祁仲衡';
};

LGZ.getDisplayName = function(n) {
  if (n.level < 0) return n.baseName;
  const cleanRoot = n.baseName.replace(/[邑城郡都關縣州]$/, '');
  if (n.isPass) return cleanRoot + '關';
  const meta = LGZ.LEVEL_META[String(n.level)];
  return cleanRoot + (meta ? meta.short : '邑');
};

LGZ.pickUnusedNationName = function(state, preferMinorUnique) {
  const usedNames = new Set(state.nations.map(n => n.name));
  const usedChars = new Set(state.nations.map(n => n.char));
  if (preferMinorUnique) {
    for (const nm of LGZ.MINOR_UNIQUE_NATIONS) {
      const full = nm.length === 1 ? nm + '國' : nm;
      if (!usedNames.has(full) && !usedNames.has(nm) && !usedChars.has(nm[0])) return nm;
    }
  }
  for (const ch of LGZ.NATION_CHARS) {
    if (!usedNames.has(ch + '國') && !usedChars.has(ch)) return ch;
  }
  return '新邦';
};

// Pre-Qin State-to-Royal-Clan Surname Mapping
LGZ.STATE_CLAN_MAP = {
  '秦':'嬴','趙':'嬴','徐':'嬴','江':'嬴','黃':'嬴','梁':'嬴','葛':'嬴','廉':'嬴',
  '齊':'姜','呂':'姜','紀':'姜','申':'姜','許':'姜','向':'姜','州':'姜',
  '楚':'羋','夔':'羋','羅':'熊',
  '周':'姬','王':'姬','晉':'姬','魯':'姬','衛':'姬','燕':'姬','鄭':'姬','吳':'姬','韓':'姬','魏':'姬',
  '虞':'姬','虢':'姬','蔡':'姬','曹':'姬','滕':'姬','邢':'姬','隨':'姬','唐':'姬','中山':'姬',
  '畢':'姬','應':'姬','蔣':'姬','毛':'姬','滑':'姬','溫':'姬','原':'姬','沈':'姬','賈':'姬',
  '耿':'姬','霍':'姬','芮':'姬','樊':'姬','曾':'姬','頓':'姬','郕':'姬','鮮虞':'姬','杜':'祁',
  '宋':'子','商':'子','殷':'子','譚':'子','孤竹':'墨',
  '夏':'姒','越':'姒','杞':'姒','鄫':'姒','陳':'媯','胡':'媯','遂':'媯',
  '宿':'風','任':'風','鄒':'曹','邾':'曹','薛':'任','巴':'姬','蜀':'杜',
  '蓼':'偃','六':'偃','舒':'偃','桐':'偃','巢':'偃','番':'己',
  '崇':'姒','黎':'黎','昭':'姬','雍':'姬','岐':'姬','洛':'姬','豐':'姬','鎬':'姬','旻':'姚','陶':'陶'
};
LGZ.ROYAL_CLAN_FALLBACK = ['姬','嬴','姜','羋','姒','子','媯','姚'];
LGZ.MONARCH_GIVEN = ['昭','桓','文','宣','景','平','惠','定','康','襄','穆','莊','成','簡','雍','敬','寧','明','威','孝','烈','肅'];

LGZ.generateMonarch = function(nation, rng, startYear) {
  const r = rng || Math.random;
  const ch = nation.isSuzerain ? (nation.dynasty || nation.char || '王') : (nation.char || '秦');
  const clan = LGZ.STATE_CLAN_MAP[ch] || LGZ.ROYAL_CLAN_FALLBACK[Math.floor(r() * LGZ.ROYAL_CLAN_FALLBACK.length)];
  const g1 = LGZ.MONARCH_GIVEN[Math.floor(r() * LGZ.MONARCH_GIVEN.length)];
  const useRank = r() < 0.35;
  const pref = LGZ.PERSON_RANK_PREFIX[Math.floor(r() * LGZ.PERSON_RANK_PREFIX.length)];
  const given = useRank ? (pref + g1) : g1;
  const title = nation.isSuzerain
    ? `${nation.dynasty || ''}天子`
    : ((nation.isBarbarian || nation.nomadic) ? LGZ.getBarbarianRulerTitle(nation.name) : `${nation.char}君`);
  const suzKeys = ['ritual', 'martial', 'pragmatic', 'eccentric'];
  const suzPersonality = nation.isSuzerain ? suzKeys[Math.floor(r() * suzKeys.length)] : null;
  return {
    title,
    clan,
    name: clan + given,
    seed: Math.floor(r() * 899999 + 100000),
    reignStartYear: startYear || 1,
    suzPersonality
  };
};

// ==================== BARBARIAN / NOMAD MODULE (v1.6 pre-built for v1.7) ====================
LGZ.BARBARIAN_TRIBES = [
  '赤狄','白狄','犬戎','驪戎','山戎','陸渾','義渠','樓煩','林胡','鬼方','淮夷','萊夷','北戎','長狄',
  '獫狁','東胡','匈奴','仇由','西戎','姜戎','大荔','烏氏','朐衍','緜諸','徐夷','嵎夷','百越','甌越','閩越','濮蠻'
];
LGZ.BARBARIAN_COLORS = [
  { fill: '#8c3424', roof: '#9e3e2c', wallL: '#e6d8cc', wallR: '#b8a496', stroke: '#4d1910', tint: 'rgba(140, 52, 36, 0.16)', name: '玄鐵赤赭' },
  { fill: '#5e4a36', roof: '#705a42', wallL: '#e4ddd2', wallR: '#b5ab9c', stroke: '#302519', tint: 'rgba(94, 74, 54, 0.16)', name: '朔漠褐革' },
  { fill: '#4f5d47', roof: '#5f7056', wallL: '#e2e6dc', wallR: '#aeb5a6', stroke: '#252e20', tint: 'rgba(79, 93, 71, 0.16)', name: '荒原蒼狼' }
];
LGZ.BARBARIAN_SURNAMES = ['呼衍','攣鞮','須卜','丘林','屠各','皋落','廧咎','留吁','鐸辰','鮮虞','烏氏','大荔','駒支','隗'];

LGZ.getBarbarianRulerTitle = function(tribeName) {
  const nm = tribeName || '';
  if (/匈奴|東胡|林胡|樓煩|獫狁/.test(nm)) return '單于';
  if (/戎|義渠|大荔|烏氏|陸渾|朐衍|緜諸/.test(nm)) return '戎王';
  if (/越/.test(nm)) return '越王';
  if (/夷/.test(nm)) return '夷王';
  if (/蠻/.test(nm)) return '蠻酋';
  return '大酋';
};
LGZ.BARBARIAN_GIVEN = ['狼','鷹','烈','蒼','豹','虎','朔','鐵','戈','莽','猛','驍','隼','狄','敖','穹'];

LGZ.pickUnusedBarbarianTribe = function(state, rng) {
  const r = rng || Math.random;
  const allNats = (state && state.nations) || [];
  const everUsed = new Set(allNats.map(n => n.name));
  const fresh = LGZ.BARBARIAN_TRIBES.filter(t => !everUsed.has(t));
  if (fresh.length) return fresh[Math.floor(r() * fresh.length)];
  // Recycle eliminated tribe names once all tribes have appeared, avoiding currently living tribes
  const aliveUsed = new Set(allNats.filter(n => !n.eliminated).map(n => n.name));
  const recyclable = LGZ.BARBARIAN_TRIBES.filter(t => !aliveUsed.has(t));
  if (recyclable.length) return recyclable[Math.floor(r() * recyclable.length)];
  return '朔戎';
};

LGZ.generateBarbarianName = function(state, rng) {
  const r = rng || Math.random;
  const used = new Set((state && state.talents || []).map(t => t.name));
  for (let i = 0; i < 60; i++) {
    const sur = LGZ.BARBARIAN_SURNAMES[Math.floor(r() * LGZ.BARBARIAN_SURNAMES.length)];
    const g1 = LGZ.BARBARIAN_GIVEN[Math.floor(r() * LGZ.BARBARIAN_GIVEN.length)];
    const full = sur + g1;
    if (!used.has(full)) return full;
  }
  return '呼延烈';
};
