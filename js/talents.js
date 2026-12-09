window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  /* ==================== 100 CONTEXT-GATED TRAITS (20 Debate + 20 Military + 25 Govern + 15 National + 20 Flaw) ==================== */
  const TRAITS = [
    // --- 1. 辯論與外交 (20) — 僅任使節時生效 ---
    { id: 'db01', name: '舌粲蓮花', cat: 'debate', appliesTo: ['envoy'], eff: { summitScore: 2.5 }, desc: '朝饗陳詞評分 +2.5' },
    { id: 'db02', name: '笑裡藏刀', cat: 'debate', appliesTo: ['envoy'], eff: { spyPct: 0.08 }, desc: '駐外諜報進度 +8%' },
    { id: 'db03', name: '指鹿為馬', cat: 'debate', appliesTo: ['envoy'], eff: { treatyCostPct: -0.07 }, desc: '議約所需金錢 -7%' },
    { id: 'db04', name: '長袖善舞', cat: 'debate', appliesTo: ['envoy'], eff: { tradePct: 0.08 }, desc: '駐館商隊收益 +8%' },
    { id: 'db05', name: '不辱君命', cat: 'debate', appliesTo: ['envoy'], eff: { envoySpdPct: 0.10 }, desc: '軺車出使速度 +10%' },
    { id: 'db06', name: '縱橫捭闔', cat: 'debate', appliesTo: ['envoy'], eff: { treatyCostPct: -0.05, summitScore: 1.5 }, desc: '議約省金 5% · 朝饗 +1.5' },
    { id: 'db07', name: '溫潤如玉', cat: 'debate', appliesTo: ['envoy'], eff: { tradePct: 0.05, summitScore: 1.5 }, desc: '通商 +5% · 朝饗 +1.5' },
    { id: 'db08', name: '言簡意賅', cat: 'debate', appliesTo: ['envoy'], eff: { envoySpdPct: 0.07, treatyCostPct: -0.04 }, desc: '出使 +7% · 議約省金 4%' },
    { id: 'db09', name: '茶寮聽風', cat: 'debate', appliesTo: ['envoy'], eff: { spyPct: 0.07 }, desc: '駐外諜報進度 +7%' },
    { id: 'db10', name: '以禮服人', cat: 'debate', appliesTo: ['envoy'], eff: { summitScore: 2.0 }, desc: '朝饗陳詞評分 +2' },
    { id: 'db11', name: '市井交游', cat: 'debate', appliesTo: ['envoy'], eff: { tradePct: 0.07 }, desc: '駐館商隊收益 +7%' },
    { id: 'db12', name: '察言觀色', cat: 'debate', appliesTo: ['envoy'], eff: { spyPct: 0.05, treatyCostPct: -0.04 }, desc: '諜報 +5% · 議約省金 4%' },
    { id: 'db13', name: '引經據典', cat: 'debate', appliesTo: ['envoy'], eff: { summitScore: 2.2 }, desc: '朝饗陳詞評分 +2.2' },
    { id: 'db14', name: '巧舌如簧', cat: 'debate', appliesTo: ['envoy'], eff: { treatyCostPct: -0.08 }, desc: '議約所需金錢 -8%' },
    { id: 'db15', name: '輕車熟路', cat: 'debate', appliesTo: ['envoy'], eff: { envoySpdPct: 0.09 }, desc: '軺車出使速度 +9%' },
    { id: 'db16', name: '貨通四海', cat: 'debate', appliesTo: ['envoy'], eff: { tradePct: 0.09 }, desc: '駐館商隊收益 +9%' },
    { id: 'db17', name: '暗度陳倉', cat: 'debate', appliesTo: ['envoy'], eff: { spyPct: 0.09 }, desc: '駐外諜報進度 +9%' },
    { id: 'db18', name: '不卑不亢', cat: 'debate', appliesTo: ['envoy'], eff: { summitScore: 1.8, envoySpdPct: 0.04 }, desc: '朝饗 +1.8 · 出使 +4%' },
    { id: 'db19', name: '酒席定約', cat: 'debate', appliesTo: ['envoy'], eff: { tradePct: 0.06, treatyCostPct: -0.04 }, desc: '通商 +6% · 議約省金 4%' },
    { id: 'db20', name: '耳報神通', cat: 'debate', appliesTo: ['envoy'], eff: { spyPct: 0.06, envoySpdPct: 0.06 }, desc: '諜報 +6% · 出使 +6%' },

    // --- 2. 軍事 (20) — 12 項將領野戰 + 8 項城主守城/軍務 ---
    { id: 'ml01', name: '兵貴神速', cat: 'military', appliesTo: ['general'], eff: { marchPct: 0.08 }, desc: '軍團行軍速度 +8%' },
    { id: 'ml02', name: '身先士卒', cat: 'military', appliesTo: ['general'], eff: { atkPct: 0.07 }, desc: '軍團野戰攻擊 +7%' },
    { id: 'ml03', name: '不動如山', cat: 'military', appliesTo: ['general'], eff: { defPct: 0.07 }, desc: '軍團野戰防禦 +7%' },
    { id: 'ml04', name: '愛兵如子', cat: 'military', appliesTo: ['general'], eff: { upkeepPct: -0.08 }, desc: '軍團耗糧 -8%' },
    { id: 'ml05', name: '治軍嚴明', cat: 'military', appliesTo: ['general'], eff: { xpPct: 0.10 }, desc: '軍團經驗獲取 +10%' },
    { id: 'ml06', name: '奇正相生', cat: 'military', appliesTo: ['general'], eff: { atkPct: 0.05, defPct: 0.04 }, desc: '軍團攻擊 +5% · 防禦 +4%' },
    { id: 'ml07', name: '百步穿楊', cat: 'military', appliesTo: ['general'], eff: { atkPct: 0.08 }, desc: '軍團野戰攻擊 +8%' },
    { id: 'ml08', name: '鐵壁合圍', cat: 'military', appliesTo: ['general'], eff: { defPct: 0.08 }, desc: '軍團野戰防禦 +8%' },
    { id: 'ml09', name: '倍道兼行', cat: 'military', appliesTo: ['general'], eff: { marchPct: 0.06, upkeepPct: -0.05 }, desc: '行軍 +6% · 耗糧 -5%' },
    { id: 'ml10', name: '老馬識途', cat: 'military', appliesTo: ['general'], eff: { marchPct: 0.07 }, desc: '軍團行軍速度 +7%' },
    { id: 'ml11', name: '省糧節用', cat: 'military', appliesTo: ['general'], eff: { upkeepPct: -0.09 }, desc: '軍團耗糧 -9%' },
    { id: 'ml12', name: '百戰餘生', cat: 'military', appliesTo: ['general'], eff: { defPct: 0.05, xpPct: 0.08 }, desc: '防禦 +5% · 經驗 +8%' },
    { id: 'ml13', name: '枕戈待旦', cat: 'military', appliesTo: ['governor'], eff: { cityDefPct: 0.09 }, desc: '本城城防戰力 +9%' },
    { id: 'ml14', name: '堅壁清野', cat: 'military', appliesTo: ['governor'], eff: { siegeDrainPct: -0.09 }, desc: '本城圍城耗糧 -9%' },
    { id: 'ml15', name: '尚武練卒', cat: 'military', appliesTo: ['governor'], eff: { recruitPct: 0.09 }, desc: '本城徵召與補員 +9%' },
    { id: 'ml16', name: '深溝高壘', cat: 'military', appliesTo: ['governor'], eff: { cityDefPct: 0.08 }, desc: '本城城防戰力 +8%' },
    { id: 'ml17', name: '嚴查奸細', cat: 'military', appliesTo: ['governor'], eff: { cityDefPct: 0.06, siegeDrainPct: -0.05 }, desc: '城防 +6% · 圍城省糧 5%' },
    { id: 'ml18', name: '寓兵於農', cat: 'military', appliesTo: ['governor'], eff: { recruitPct: 0.07, cityGrainPct: 0.03 }, desc: '徵補 +7% · 本城產糧 +3%' },
    { id: 'ml19', name: '登陴固守', cat: 'military', appliesTo: ['governor'], eff: { cityDefPct: 0.10 }, desc: '本城城防戰力 +10%' },
    { id: 'ml20', name: '軍械精良', cat: 'military', appliesTo: ['governor'], eff: { recruitPct: 0.08, cityDefPct: 0.04 }, desc: '徵補 +8% · 城防 +4%' },

    // --- 3. 地方治理 (25) — 僅任城主（含國君治首都）時生效 ---
    { id: 'gv01', name: '勸課農桑', cat: 'govern', appliesTo: ['governor'], eff: { cityGrainPct: 0.08 }, desc: '本城產糧 +8%' },
    { id: 'gv02', name: '錙銖必較', cat: 'govern', appliesTo: ['governor'], eff: { cityGoldPct: 0.08 }, desc: '本城稅收 +8%' },
    { id: 'gv03', name: '清靜無為', cat: 'govern', appliesTo: ['governor'], eff: { cityPopRatePct: 0.09 }, desc: '本城人口回復 +9%' },
    { id: 'gv04', name: '大興土木', cat: 'govern', appliesTo: ['governor'], eff: { cityBuildPct: 0.09 }, desc: '本城建造速度 +9%' },
    { id: 'gv05', name: '廣積糧倉', cat: 'govern', appliesTo: ['governor'], eff: { cityGranaryPct: 0.10 }, desc: '本城存糧上限 +10%' },
    { id: 'gv06', name: '招撫流民', cat: 'govern', appliesTo: ['governor'], eff: { cityPopCapPct: 0.08 }, desc: '本城人口上限 +8%' },
    { id: 'gv07', name: '興修水利', cat: 'govern', appliesTo: ['governor'], eff: { cityGrainPct: 0.07, cityPopRatePct: 0.04 }, desc: '本城產糧 +7% · 人口回復 +4%' },
    { id: 'gv08', name: '通商惠工', cat: 'govern', appliesTo: ['governor'], eff: { cityGoldPct: 0.07, cityPopCapPct: 0.04 }, desc: '本城稅收 +7% · 人口上限 +4%' },
    { id: 'gv09', name: '精打細算', cat: 'govern', appliesTo: ['governor'], eff: { cityGoldPct: 0.06, cityBuildPct: 0.05 }, desc: '本城稅收 +6% · 建造 +5%' },
    { id: 'gv10', name: '勤政愛民', cat: 'govern', appliesTo: ['governor'], eff: { cityPopRatePct: 0.07, cityGrainPct: 0.04 }, desc: '人口回復 +7% · 產糧 +4%' },
    { id: 'gv11', name: '善理倉廩', cat: 'govern', appliesTo: ['governor'], eff: { cityGranaryPct: 0.08, cityGrainPct: 0.04 }, desc: '城糧上限 +8% · 產糧 +4%' },
    { id: 'gv12', name: '營造奇巧', cat: 'govern', appliesTo: ['governor'], eff: { cityBuildPct: 0.10 }, desc: '本城建造速度 +10%' },
    { id: 'gv13', name: '夜市繁華', cat: 'govern', appliesTo: ['governor'], eff: { cityGoldPct: 0.09 }, desc: '本城稅收 +9%' },
    { id: 'gv14', name: '五穀豐登', cat: 'govern', appliesTo: ['governor'], eff: { cityGrainPct: 0.09 }, desc: '本城產糧 +9%' },
    { id: 'gv15', name: '安居樂業', cat: 'govern', appliesTo: ['governor'], eff: { cityPopCapPct: 0.07, cityPopRatePct: 0.05 }, desc: '人口上限 +7% · 回復 +5%' },
    { id: 'gv16', name: '明察秋毫', cat: 'govern', appliesTo: ['governor'], eff: { cityGoldPct: 0.07 }, desc: '本城稅收 +7%' },
    { id: 'gv17', name: '深耕易耨', cat: 'govern', appliesTo: ['governor'], eff: { cityGrainPct: 0.07 }, desc: '本城產糧 +7%' },
    { id: 'gv18', name: '度量衡一', cat: 'govern', appliesTo: ['governor'], eff: { cityGoldPct: 0.05, cityGranaryPct: 0.06 }, desc: '稅收 +5% · 城糧上限 +6%' },
    { id: 'gv19', name: '輕徭薄賦', cat: 'govern', appliesTo: ['governor'], eff: { cityPopRatePct: 0.10 }, desc: '本城人口回復 +10%' },
    { id: 'gv20', name: '畫地為坊', cat: 'govern', appliesTo: ['governor'], eff: { cityPopCapPct: 0.09 }, desc: '本城人口上限 +9%' },
    { id: 'gv21', name: '督工甚嚴', cat: 'govern', appliesTo: ['governor'], eff: { cityBuildPct: 0.08 }, desc: '本城建造速度 +8%' },
    { id: 'gv22', name: '開渠引河', cat: 'govern', appliesTo: ['governor'], eff: { cityGrainPct: 0.06, cityGranaryPct: 0.06 }, desc: '產糧 +6% · 城糧上限 +6%' },
    { id: 'gv23', name: '百工匯聚', cat: 'govern', appliesTo: ['governor'], eff: { cityBuildPct: 0.06, cityGoldPct: 0.05 }, desc: '建造 +6% · 稅收 +5%' },
    { id: 'gv24', name: '仁政清名', cat: 'govern', appliesTo: ['governor'], eff: { cityPopCapPct: 0.06, cityPopRatePct: 0.06 }, desc: '人口上限 +6% · 回復 +6%' },
    { id: 'gv25', name: '積穀防饑', cat: 'govern', appliesTo: ['governor'], eff: { cityGranaryPct: 0.09 }, desc: '本城存糧上限 +9%' },

    // --- 4. 全國加成 (15，稀有大才！) — 只要在朝任職（不限國君）即對全國生效 ---
    { id: 'nt01', name: '王佐之才', cat: 'national', appliesTo: ['any'], eff: { natGoldPct: 0.05 }, desc: '【全國】全國稅收 +5%' },
    { id: 'nt02', name: '社稷之器', cat: 'national', appliesTo: ['any'], eff: { natGrainPct: 0.05 }, desc: '【全國】全國產糧 +5%' },
    { id: 'nt03', name: '國士無雙', cat: 'national', appliesTo: ['any'], eff: { natXpPct: 0.08 }, desc: '【全國】全國軍團經驗 +8%' },
    { id: 'nt04', name: '萬世師表', cat: 'national', appliesTo: ['any'], eff: { natRepRate: 0.04, natPopRatePct: 0.04 }, desc: '【全國】聲譽緩步回升 · 人口回復 +4%' },
    { id: 'nt05', name: '海納百川', cat: 'national', appliesTo: ['any'], eff: { natPopRatePct: 0.06 }, desc: '【全國】全國人口回復 +6%' },
    { id: 'nt06', name: '富國強兵', cat: 'national', appliesTo: ['any'], eff: { natGoldPct: 0.03, natGrainPct: 0.03 }, desc: '【全國】全國稅糧各 +3%' },
    { id: 'nt07', name: '名動列國', cat: 'national', appliesTo: ['any'], eff: { natRepRate: 0.04 }, desc: '【全國】國家聲譽緩步回升' },
    { id: 'nt08', name: '經世濟民', cat: 'national', appliesTo: ['any'], eff: { natGrainPct: 0.06 }, desc: '【全國】全國產糧 +6%' },
    { id: 'nt09', name: '陶朱遺風', cat: 'national', appliesTo: ['any'], eff: { natGoldPct: 0.06 }, desc: '【全國】全國稅收 +6%' },
    { id: 'nt10', name: '天下歸心', cat: 'national', appliesTo: ['any'], eff: { natPopRatePct: 0.05, natRepRate: 0.03 }, desc: '【全國】人口回復 +5% · 聲譽微增' },
    { id: 'nt11', name: '兵學宗師', cat: 'national', appliesTo: ['any'], eff: { natXpPct: 0.09 }, desc: '【全國】全國軍團經驗 +9%' },
    { id: 'nt12', name: '禮樂教化', cat: 'national', appliesTo: ['any'], eff: { natGoldPct: 0.03, natRepRate: 0.04 }, desc: '【全國】全國稅收 +3% · 聲譽緩步回升' },
    { id: 'nt13', name: '生聚教訓', cat: 'national', appliesTo: ['any'], eff: { natPopRatePct: 0.07 }, desc: '【全國】全國人口回復 +7%' },
    { id: 'nt14', name: '燮理陰陽', cat: 'national', appliesTo: ['any'], eff: { natGrainPct: 0.04, natPopRatePct: 0.04 }, desc: '【全國】全國產糧與人口回復 +4%' },
    { id: 'nt15', name: '管晏之風', cat: 'national', appliesTo: ['any'], eff: { natGoldPct: 0.04, natXpPct: 0.05 }, desc: '【全國】稅收 +4% · 軍團經驗 +5%' },

    // --- 5. 負面脾性 (20) — 僅於對應職位發作，用對地方可避開 ---
    { id: 'fl01', name: '好酒誤事', cat: 'flaw', appliesTo: ['general'], eff: { marchPct: -0.06 }, desc: '將領：行軍速度 -6%' },
    { id: 'fl02', name: '紙上談兵', cat: 'flaw', appliesTo: ['general'], eff: { atkPct: -0.05 }, desc: '將領：野戰攻擊 -5%' },
    { id: 'fl03', name: '剛愎自用', cat: 'flaw', appliesTo: ['envoy'], eff: { treatyCostPct: 0.06 }, desc: '使節：議約金錢 +6%' },
    { id: 'fl04', name: '口拙木訥', cat: 'flaw', appliesTo: ['envoy'], eff: { summitScore: -2.0 }, desc: '使節：朝饗評分 -2' },
    { id: 'fl05', name: '優柔寡斷', cat: 'flaw', appliesTo: ['governor'], eff: { cityBuildPct: -0.07 }, desc: '城主：本城建造速度 -7%' },
    { id: 'fl06', name: '一毛不拔', cat: 'flaw', appliesTo: ['envoy'], eff: { tradePct: -0.06 }, desc: '使節：通商收益 -6%' },
    { id: 'fl07', name: '苛政猛虎', cat: 'flaw', appliesTo: ['governor'], eff: { cityPopRatePct: -0.07 }, desc: '城主：本城人口回復 -7%' },
    { id: 'fl08', name: '好大喜功', cat: 'flaw', appliesTo: ['general'], eff: { upkeepPct: 0.07 }, desc: '將領：軍團耗糧 +7%' },
    { id: 'fl09', name: '膽小怕事', cat: 'flaw', appliesTo: ['general'], eff: { defPct: -0.05 }, desc: '將領：野戰防禦 -5%' },
    { id: 'fl10', name: '不善理財', cat: 'flaw', appliesTo: ['governor'], eff: { cityGoldPct: -0.06 }, desc: '城主：本城稅收 -6%' },
    { id: 'fl11', name: '疏於農務', cat: 'flaw', appliesTo: ['governor'], eff: { cityGrainPct: -0.06 }, desc: '城主：本城產糧 -6%' },
    { id: 'fl12', name: '畏妻如虎', cat: 'flaw', appliesTo: ['envoy'], eff: { envoySpdPct: -0.07 }, desc: '使節：出使行速 -7%' },
    { id: 'fl13', name: '高枕無憂', cat: 'flaw', appliesTo: ['governor'], eff: { cityDefPct: -0.07 }, desc: '城主：本城城防 -7%' },
    { id: 'fl14', name: '藏私匿報', cat: 'flaw', appliesTo: ['envoy'], eff: { spyPct: -0.07 }, desc: '使節：諜報進度 -7%' },
    { id: 'fl15', name: '奢靡成性', cat: 'flaw', appliesTo: ['any'], eff: { natGoldPct: -0.03 }, desc: '任職：全國稅收 -3%' },
    { id: 'fl16', name: '眼高手低', cat: 'flaw', appliesTo: ['governor'], eff: { cityBuildPct: -0.05, cityGoldPct: -0.03 }, desc: '城主：建造 -5% · 稅收 -3%' },
    { id: 'fl17', name: '治軍鬆懈', cat: 'flaw', appliesTo: ['general'], eff: { xpPct: -0.07 }, desc: '將領：軍團經驗 -7%' },
    { id: 'fl18', name: '倉廩疏漏', cat: 'flaw', appliesTo: ['governor'], eff: { cityGranaryPct: -0.07 }, desc: '城主：城糧上限 -7%' },
    { id: 'fl19', name: '多疑猜忌', cat: 'flaw', appliesTo: ['governor'], eff: { recruitPct: -0.06 }, desc: '城主：本城徵補 -6%' },
    { id: 'fl20', name: '言多必失', cat: 'flaw', appliesTo: ['envoy'], eff: { summitScore: -1.5, spyPct: -0.04 }, desc: '使節：朝饗 -1.5 · 諜報 -4%' }
  ];

  const TRAIT_MAP = {};
  for (const t of TRAITS) TRAIT_MAP[t.id] = t;

  const CAT_LABELS = {
    debate: '辯論',
    military: '軍事',
    govern: '治理',
    national: '全國',
    flaw: '脾性',
    hobby: '近況'
  };

  /* ==================== TEMPORARY HOBBY / RECENT LIFE SYSTEM (近況：0.5–2年，含趣味與搞笑嗜好) ==================== */
  const PET_NAMES = ['烏雲','雪羽','阿黃','大福','黑風','小橘','蒼狼','白眉','赤電','圓圓','霸王','阿呆','踏雪','虎子','毛球'];
  const HOBBY_POOL = [
    { id: 'hb_dog',     name: '豢養愛犬', visual: 'pet_dog',     isPet: true,  eff: { cityPopRatePct: 0.04, defPct: 0.03 }, desc: '近況：愛犬相伴（人口回復 +4% · 野戰防禦 +3%）', gainLog: '偶得忠犬「{pet}」，日夕相隨、寸步不離', endLog: '愛犬「{pet}」年邁歸去，悵然久之' },
    { id: 'hb_cat',     name: '沉迷吸貓', visual: 'pet_cat',     isPet: true,  eff: { cityPopRatePct: 0.05, summitScore: 1.0 }, desc: '近況：案頭養貓（人口回復 +5% · 朝饗 +1）', gainLog: '收留靈貓「{pet}」，批閱公文時常趴於竹簡之上', endLog: '愛貓「{pet}」翻牆出走，另尋新主' },
    { id: 'hb_hawk',    name: '臂鷹走馬', visual: 'pet_hawk',    isPet: true,  nomadWeight: 3, eff: { marchPct: 0.05, spyPct: 0.04 }, desc: '近況：馴養猛禽（行軍 +5% · 諜報 +4%）', gainLog: '馴得俊鷹「{pet}」，常於校場放飛巡天', endLog: '愛鷹「{pet}」振翅入雲，杳然遠去' },
    { id: 'hb_crane',   name: '庭前養鶴', visual: 'pet_crane',   isPet: true,  eff: { summitScore: 2.0, cityBuildPct: 0.04 }, desc: '近況：雅蓄仙鶴（朝饗 +2 · 建造 +4%）', gainLog: '於府邸蓄養丹頂鶴「{pet}」，頗有高士風骨', endLog: '仙鶴「{pet}」隨群南飛，徒留清韻' },
    { id: 'hb_fox',     name: '豢養靈狐', visual: 'pet_fox',     isPet: true,  eff: { spyPct: 0.06, treatyCostPct: -0.04 }, desc: '近況：飼養靈狐（諜報 +6% · 議約省金 4%）', gainLog: '於山野拾得幼狐「{pet}」，機敏異常', endLog: '靈狐「{pet}」羽翼漸豐，重歸山林' },
    { id: 'hb_deer',    name: '林苑養鹿', visual: 'pet_deer',    isPet: true,  eff: { cityGrainPct: 0.04, cityPopCapPct: 0.04 }, desc: '近況：豢養小鹿（產糧 +4% · 人口上限 +4%）', gainLog: '府中圈養斑鹿「{pet}」，見者皆讚祥瑞', endLog: '斑鹿「{pet}」放歸山澤，不再圈養' },
    { id: 'hb_horse',   name: '相馬愛駒', visual: 'pet_horse',   isPet: true,  nomadWeight: 3, eff: { marchPct: 0.05, envoySpdPct: 0.06 }, desc: '近況：親飼駿駒（行軍 +5% · 出使 +6%）', gainLog: '得駿駒「{pet}」，每日親手刷毛餵料', endLog: '駿駒「{pet}」已撥充軍中坐騎' },
    { id: 'hb_goose',   name: '蓄養兇鵝', visual: 'pet_goose',   isPet: true,  eff: { cityDefPct: 0.05, atkPct: 0.03 }, desc: '近況：大白鵝看門（城防 +5% · 野戰攻擊 +3%）', gainLog: '養了隻脾氣暴躁的大白鵝「{pet}」，連副將都不敢靠近營帳', endLog: '兇鵝「{pet}」追咬巡卒太甚，無奈送往鄉間' },
    { id: 'hb_pig',     name: '迷上相豬', visual: 'pet_pig',     isPet: true,  eff: { cityGrainPct: 0.05, upkeepPct: -0.04 }, desc: '近況：親養肥豬（產糧 +5% · 耗糧 -4%）', gainLog: '近來迷上養肥豬「{pet}」，逢人便誇其體態勻稱', endLog: '愛豬「{pet}」實在太胖走不動，只好留於莊園享福' },
    { id: 'hb_cricket', name: '沉迷鬥蟋', visual: 'quirk_cricket', eff: { cityGoldPct: 0.04, tradePct: 0.05 }, desc: '近況：促織成癖（稅收 +4% · 通商 +5%）', gainLog: '近來沉迷鬥蟋蟀，私下常與幕僚開盤小賭', endLog: '常勝蟋蟀敗給書童的草蟲，從此封罐不鬥' },
    { id: 'hb_divine',  name: '逢事必卜', visual: 'quirk_divine', eff: { summitScore: 1.5, defPct: 0.04 }, desc: '近況：龜甲問卜（朝饗 +1.5 · 防禦 +4%）', gainLog: '連午膳吃啥都要炙龜占卜，左右哭笑不得', endLog: '連卜三卦皆不準，終於把龜甲收進箱底' },
    { id: 'hb_foodie',  name: '遍嚐怪菜', visual: 'quirk_foodie', eff: { cityPopRatePct: 0.04, upkeepPct: -0.04 }, desc: '近況：鑽研奇膳（人口回復 +4% · 耗糧 -4%）', gainLog: '迷上研發暗黑料理並強迫部屬試吃，廚師集體請假', endLog: '吃壞肚子臥床三日，發誓乖乖吃清粥小菜' },
    { id: 'hb_rock',    name: '拜石成癡', visual: 'quirk_rock',   eff: { cityBuildPct: 0.05, cityDefPct: 0.04 }, desc: '近況：蒐集奇石（建造 +5% · 城防 +4%）', gainLog: '偶見怪石便對之行禮稱兄，搬滿整個庭院', endLog: '院子再也塞不下石頭，只好暫歇此癖' },
    { id: 'hb_story',   name: '愛吹牛皮', visual: 'quirk_story',  eff: { treatyCostPct: -0.05, xpPct: 0.05 }, desc: '近況：說書講古（議約省金 5% · 經驗 +5%）', gainLog: '近來迷上拉著賓客說書吹牛，把自己說成戰神轉世', endLog: '同個故事講了三十遍，連親衛都會背了' },
    { id: 'hb_sing',    name: '走調高歌', visual: 'art_sing',     eff: { atkPct: 0.04, summitScore: -0.5 }, desc: '近況：酷愛高歌（野戰攻擊 +4% · 朝饗 -0.5）', gainLog: '近來逢人必高歌一曲，雖五音不全卻自我陶醉', endLog: '連唱三日啞了嗓子，眾人暗自鬆了口氣' },
    { id: 'hb_stargaze',name: '夜半數星', visual: 'quirk_stargaze',eff: { spyPct: 0.05, envoySpdPct: 0.04 }, desc: '近況：失眠觀星（諜報 +5% · 出使 +4%）', gainLog: '近來半夜睡不著常爬上屋頂數星星，被巡兵誤認刺客', endLog: '作息終於恢復正常，不再半夜上屋頂' },
    { id: 'hb_surf',    name: '弄潮逐浪', visual: 'sport_surf',   eff: { marchPct: 0.05, envoySpdPct: 0.05 }, desc: '近況：踏板逐浪（行軍 +5% · 出使 +5%）', gainLog: '迷上踩著木板在急流中弄潮逐浪，濕身返府亦樂此不疲', endLog: '水勢轉寒，暫時收起弄潮木板' },
    { id: 'hb_chariot', name: '飆車御馬', visual: 'sport_chariot',nomadWeight: 2, eff: { marchPct: 0.05, atkPct: 0.03 }, desc: '近況：駕車馳騁（行軍 +5% · 攻擊 +3%）', gainLog: '酷愛親駕戰車於郊外疾馳過彎，嚇壞不少路人', endLog: '車軸跑斷兩回後，總算收心慢行' },
    { id: 'hb_read',    name: '手不釋卷', visual: 'art_read',     eff: { cityBuildPct: 0.05, summitScore: 1.5 }, desc: '近況：嗜讀古籍（建造 +5% · 朝饗 +1.5）', gainLog: '近來埋首竹簡古籍，連吃飯都捧著書卷', endLog: '藏書盡數翻遍，暫別書齋' },
    { id: 'hb_qin',     name: '撫琴雅興', visual: 'art_qin',      eff: { summitScore: 2.0, cityPopRatePct: 0.03 }, desc: '近況：清夜撫琴（朝饗 +2 · 人口回復 +3%）', gainLog: '得一張古桐琴，常於月下撫弄自娛', endLog: '琴弦斷裂，興致亦隨之淡去' },
    { id: 'hb_chess',   name: '殘局棋癡', visual: 'art_chess',    eff: { defPct: 0.05, cityDefPct: 0.04 }, desc: '近況：迷戀手談（野戰防禦 +5% · 城防 +4%）', gainLog: '常微服去巷口找老翁下殘局，輸了便賴著重來', endLog: '終於贏了巷口老翁一盤，心滿意足收手' },
    { id: 'hb_hunt',    name: '射獵馳騁', visual: 'sport_hunt',   nomadWeight: 3, eff: { atkPct: 0.04, xpPct: 0.05 }, desc: '近況：彎弓校獵（攻擊 +4% · 經驗 +5%）', gainLog: '閒暇便攜弓入林校獵，箭法愈發精進', endLog: '政務繁忙，暫收弓矢' },
    { id: 'hb_sword',   name: '聞雞舞劍', visual: 'sport_sword',  eff: { atkPct: 0.04, defPct: 0.03 }, desc: '近況：晨起練劍（攻擊 +4% · 防禦 +3%）', gainLog: '每日天未亮便在院中舞劍，精神抖擻', endLog: '劍法小成，改回尋常操練' },
    { id: 'hb_wine',    name: '好飲佳釀', visual: 'life_wine',    eff: { atkPct: 0.05, cityGoldPct: -0.02 }, desc: '近況：嗜酒豪飲（野戰攻擊 +5% · 本城稅收 -2%）', gainLog: '近來四處搜羅陳年佳釀，常與部屬痛飲達旦', endLog: '大夫勸戒酒傷身，只得暫封酒罈' },
    { id: 'hb_tea',     name: '烹茶煮茗', visual: 'life_tea',     eff: { cityGoldPct: 0.04, treatyCostPct: -0.04 }, desc: '近況：精研茶道（稅收 +4% · 議約省金 4%）', gainLog: '迷上以山泉烹茶會客，席間談笑甚歡', endLog: '好茶喝罄，茶興漸歇' },
    { id: 'hb_flower',  name: '蒔花弄草', visual: 'life_flower',  eff: { cityPopCapPct: 0.04, cityPopRatePct: 0.04 }, desc: '近況：植梅養蘭（人口上限 +4% · 回復 +4%）', gainLog: '於庭院親手蒔花養蘭，怡然自得', endLog: '花期已過，交予園丁照料' }
  ];
  const HOBBY_MAP = {};
  for (const h of HOBBY_POOL) HOBBY_MAP[h.id] = h;

  function assignRandomHobby(state, talent, rng, silent) {
    if (!talent || !talent.alive) return null;
    const r = rng || Math.random;
    const weighted = [];
    for (const h of HOBBY_POOL) {
      const w = (talent.culture === 'nomad' && h.nomadWeight) ? h.nomadWeight : 1;
      for (let i = 0; i < w; i++) weighted.push(h);
    }
    const pick = weighted[Math.floor(r() * weighted.length)];
    const petSeed = Math.floor(r() * 899999 + 100000);
    const petName = pick.isPet ? PET_NAMES[petSeed % PET_NAMES.length] : null;
    const durDays = 180 + Math.floor(r() * 541);
    talent.hobby = {
      id: pick.id,
      name: petName ? `${pick.name}「${petName}」` : pick.name,
      visual: pick.visual,
      petSeed,
      petName,
      remDays: durDays,
      desc: pick.desc
    };
    if (!silent) {
      const msg = (pick.gainLog || '').replace('{pet}', petName || '');
      if (msg) addTalentLog(state, talent, msg);
    }
    return talent.hobby;
  }

  let nextTalentId = 1;

  function pickRandomCityNodeId(state, rng) {
    const r = rng || Math.random;
    const cities = (state.nodes || []).filter(n => n.level > 0);
    if (cities.length) return cities[Math.floor(r() * cities.length)].id;
    return (state.nodes && state.nodes.length) ? state.nodes[0].id : 0;
  }

  function syncIds(state) {
    for (const t of (state.talents || [])) {
      if (t.id >= nextTalentId) nextTalentId = t.id + 1;
      if (t.homeNodeId === undefined || t.homeNodeId === null) {
        const nd = state.nodes && state.nodes[t.nodeId];
        t.homeNodeId = (nd && nd.level > 0) ? nd.id : pickRandomCityNodeId(state);
      }
      if (!t.culture) t.culture = 'huaxia';
    }
  }

  function rollThreeTraits(rng) {
    const r = rng || Math.random;
    // Weighted pool: national is rare (~2.4% per slot, max 1 per talent -> ~7% overall), flaw (~18%), others balanced
    const picked = [];
    const usedIds = new Set();
    let hasNational = false;
    const byCat = {
      debate: TRAITS.filter(t => t.cat === 'debate'),
      military: TRAITS.filter(t => t.cat === 'military'),
      govern: TRAITS.filter(t => t.cat === 'govern'),
      national: TRAITS.filter(t => t.cat === 'national'),
      flaw: TRAITS.filter(t => t.cat === 'flaw')
    };
    for (let k = 0; k < 3; k++) {
      let tries = 0;
      while (tries++ < 30) {
        const roll = r();
        let cat = 'govern';
        if (!hasNational && roll < 0.024) cat = 'national';
        else if (roll < 0.204) cat = 'flaw';
        else if (roll < 0.46) cat = 'debate';
        else if (roll < 0.73) cat = 'military';
        else cat = 'govern';
        const pool = byCat[cat];
        const cand = pool[Math.floor(r() * pool.length)];
        if (cand && !usedIds.has(cand.id)) {
          usedIds.add(cand.id);
          picked.push(cand.id);
          if (cat === 'national') hasNational = true;
          break;
        }
      }
    }
    return picked;
  }

  function createTalent(state, opts, rng) {
    const r = rng || Math.random;
    const seed = opts.seed || Math.floor(r() * 899999 + 100000);
    const culture = opts.culture || 'huaxia';
    const initNodeId = opts.nodeId !== undefined ? opts.nodeId : 0;
    const initNode = state.nodes && state.nodes[initNodeId];
    const homeNodeId = opts.homeNodeId !== undefined
      ? opts.homeNodeId
      : ((initNode && initNode.level > 0) ? initNodeId : pickRandomCityNodeId(state, r));
    const t = {
      id: nextTalentId++,
      name: opts.name || (culture === 'nomad' && LGZ.generateBarbarianName ? LGZ.generateBarbarianName(state, r) : LGZ.generatePersonName(state, opts.nameRole || 'civil', r)),
      seed,
      culture,
      temperament: LGZ.Portraits ? LGZ.Portraits.getTemperament(seed) : '溫雅端方',
      traits: opts.traits || rollThreeTraits(r),
      nationId: opts.nationId !== undefined ? opts.nationId : -1,
      nodeId: initNodeId,
      homeNodeId,
      role: opts.role || 'idle', // 'idle' | 'monarch' | 'governor' | 'envoy' | 'general'
      roleTargetId: opts.roleTargetId !== undefined ? opts.roleTargetId : null,
      locked: !!opts.locked,
      alive: true,
      logs: opts.logs ? [...opts.logs] : []
    };
    state.talents.push(t);
    return t;
  }

  function isTraitActiveForRole(trait, role, isMonarchGoverning) {
    if (!trait || !role || role === 'idle') return false;
    if (trait.appliesTo.includes('any')) return true;
    if (role === 'monarch') return !!isMonarchGoverning && trait.appliesTo.includes('governor');
    return trait.appliesTo.includes(role);
  }

  function getTalentById(state, id) {
    if (!state.talents || id === null || id === undefined) return null;
    return state.talents.find(t => t.id === id) || null;
  }

  function getMonarchTalent(state, nationId) {
    const nat = state.nations[nationId];
    if (!nat || !nat.monarch) return null;
    return getTalentById(state, nat.monarch.talentId);
  }

  function getCityGovernor(state, nodeId) {
    const n = state.nodes[nodeId];
    if (!n || n.level <= 0 || n.ownerId === -1) return null;
    if (n.governorId) {
      const gov = getTalentById(state, n.governorId);
      if (gov && gov.alive) return gov;
    }
    if (n.ownerId >= 0) {
      const nat = state.nations[n.ownerId];
      if (nat && nat.capitalId === n.id) return getMonarchTalent(state, nat.id);
    }
    return null;
  }

  function getLegionGeneral(state, legion) {
    if (!legion || !legion.generalId) return null;
    const g = getTalentById(state, legion.generalId);
    return (g && g.alive) ? g : null;
  }

  function getEnvoyTalent(state, personId) {
    if (!state.talents) return null;
    return state.talents.find(t => t.alive && t.role === 'envoy' && t.roleTargetId === personId) || null;
  }

  function getNodeIdleTalents(state, nodeId) {
    if (!state.talents) return [];
    return state.talents.filter(t => t.alive && t.role === 'idle' && t.nodeId === nodeId);
  }

  function getVisibleIdleTalents(state, nationId) {
    if (!state.talents) return [];
    const visibleNodes = new Set();
    for (const n of state.nodes) {
      if (n.level > 0 && n.ownerId === nationId) visibleNodes.add(n.id);
    }
    // Wilderness nodes with a stationed friendly legion are temporarily visible!
    for (const l of state.legions) {
      if (!l.disbanded && l.nationId === nationId && l.targetNodeId === null && l.mobilizeRem <= 0) {
        const nd = state.nodes[l.nodeId];
        if (nd && nd.level < 0) visibleNodes.add(nd.id);
      }
    }
    return state.talents.filter(t => t.alive && t.role === 'idle' && visibleNodes.has(t.nodeId));
  }

  // Monthly salary (per 30 game-days / 80 sim-seconds): 10 / 13 / 16 (+6 for National Aura)
  function getTalentSalary(talent) {
    if (!talent || !talent.alive || talent.role === 'idle' || talent.role === 'monarch') return 0;
    let base = talent.role === 'governor' ? 10 : (talent.role === 'envoy' ? 13 : 16);
    const hasNat = (talent.traits || []).some(tid => TRAIT_MAP[tid] && TRAIT_MAP[tid].cat === 'national');
    if (hasNat) base += 6;
    return base;
  }

  function getNationPayrollPerMonth(state, nationId) {
    if (!state.talents) return 0;
    let sum = 0;
    for (const t of state.talents) {
      if (t.alive && t.nationId === nationId && t.role !== 'idle' && t.role !== 'monarch') {
        sum += getTalentSalary(t);
      }
    }
    return sum;
  }
  const getNationPayrollPerMin = getNationPayrollPerMonth;

  /* ==================== EFFECT AGGREGATION ==================== */
  function getNationAuraMods(state, nationId) {
    const out = { natGoldPct: 0, natGrainPct: 0, natXpPct: 0, natRitualRate: 0, natRepRate: 0, natPopRatePct: 0 };
    if (!state.talents) return out;
    for (const t of state.talents) {
      if (!t.alive || t.nationId !== nationId || t.role === 'idle') continue;
      for (const tid of (t.traits || [])) {
        const tr = TRAIT_MAP[tid];
        if (!tr || !tr.appliesTo.includes('any')) continue;
        for (const [k, v] of Object.entries(tr.eff)) {
          if (out[k] !== undefined) out[k] += v;
        }
      }
    }
    return out;
  }

  function applyHobbyEff(out, talent) {
    if (!talent || !talent.hobby) return;
    const hm = HOBBY_MAP[talent.hobby.id];
    if (!hm || !hm.eff) return;
    for (const [k, v] of Object.entries(hm.eff)) {
      if (out[k] !== undefined) out[k] += v;
    }
  }

  function getCityGovMods(state, node) {
    const out = { cityGrainPct: 0, cityGoldPct: 0, cityPopCapPct: 0, cityPopRatePct: 0, cityBuildPct: 0, cityGranaryPct: 0, cityDefPct: 0, siegeDrainPct: 0, recruitPct: 0 };
    if (!node || node.level <= 0 || node.ownerId < 0) return out;
    const gov = getCityGovernor(state, node.id);
    if (!gov) return out;
    for (const tid of (gov.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr || !tr.appliesTo.includes('governor')) continue;
      for (const [k, v] of Object.entries(tr.eff)) {
        if (out[k] !== undefined) out[k] += v;
      }
    }
    applyHobbyEff(out, gov);
    return out;
  }

  function getGeneralMods(state, legion) {
    const out = { atkPct: 0, defPct: 0, marchPct: 0, upkeepPct: 0, xpPct: 0 };
    const gen = getLegionGeneral(state, legion);
    if (!gen) return out;
    for (const tid of (gen.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr || !tr.appliesTo.includes('general')) continue;
      for (const [k, v] of Object.entries(tr.eff)) {
        if (out[k] !== undefined) out[k] += v;
      }
    }
    applyHobbyEff(out, gen);
    return out;
  }

  function getEnvoyMods(state, envoy) {
    const out = { tradePct: 0, spyPct: 0, treatyCostPct: 0, summitScore: 0, envoySpdPct: 0 };
    if (!envoy) return out;
    const t = envoy.talentId ? getTalentById(state, envoy.talentId) : getEnvoyTalent(state, envoy.personId);
    if (!t || !t.alive) return out;
    for (const tid of (t.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr || !tr.appliesTo.includes('envoy')) continue;
      for (const [k, v] of Object.entries(tr.eff)) {
        if (out[k] !== undefined) out[k] += v;
      }
    }
    applyHobbyEff(out, t);
    return out;
  }

  function scoreTalentForRole(talent, targetRole) {
    let score = 0;
    for (const tid of (talent.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr) continue;
      if (tr.cat === 'national') score += 6;
      else if (tr.cat === 'flaw') {
        if (tr.appliesTo.includes('any') || tr.appliesTo.includes(targetRole)) score -= 3;
      } else if (tr.appliesTo.includes(targetRole)) {
        score += 4;
      }
    }
    return score;
  }

  /* ==================== ROLE ASSIGNMENTS ==================== */
  function findReturnHomeNode(state, talent, fallbackNodeId) {
    const home = (talent.homeNodeId !== undefined && talent.homeNodeId !== null) ? state.nodes[talent.homeNodeId] : null;
    if (home && home.level > 0) return { node: home, displaced: false };
    const ref = home || (fallbackNodeId !== undefined && fallbackNodeId !== null ? state.nodes[fallbackNodeId] : null);
    const cities = (state.nodes || []).filter(n => n.level > 0);
    if (cities.length && ref) {
      cities.sort((a, b) => Math.hypot(a.x - ref.x, a.y - ref.y) - Math.hypot(b.x - ref.x, b.y - ref.y));
      return { node: cities[0], displaced: true };
    }
    const fb = (fallbackNodeId !== undefined && fallbackNodeId !== null) ? state.nodes[fallbackNodeId] : cities[0];
    return { node: fb || null, displaced: !!home };
  }

  function releaseTalentToIdle(state, talent, fallbackNodeId) {
    if (!talent || talent.role === 'monarch') return;
    if (talent.role === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (talent.role === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    }
    talent.role = 'idle';
    talent.roleTargetId = null;
    const ret = findReturnHomeNode(state, talent, fallbackNodeId);
    if (ret.node) {
      talent.nodeId = ret.node.id;
      talent.nationId = ret.node.ownerId >= 0 ? ret.node.ownerId : -1;
      addTalentLog(state, talent, ret.displaced
        ? `故里已毀，解職下野後流寓「${LGZ.getDisplayName(ret.node)}」`
        : `解職下野，歸返故里「${LGZ.getDisplayName(ret.node)}」`);
    } else if (fallbackNodeId !== undefined && fallbackNodeId !== null) {
      talent.nodeId = fallbackNodeId;
    }
  }

  function addTalentLog(state, talent, text) {
    if (!talent) return;
    talent.logs = talent.logs || [];
    const dt = (LGZ.Diplomacy && LGZ.Diplomacy.getShortDate) ? LGZ.Diplomacy.getShortDate(state) : '當世';
    talent.logs.unshift(`${dt} · ${text}`);
    if (talent.logs.length > 14) talent.logs.pop();
  }

  function assignGovernor(state, nationId, nodeId, talentId) {
    const node = state.nodes[nodeId];
    const t = getTalentById(state, talentId);
    if (!node || !t || !t.alive || t.role === 'monarch') return false;
    if (node.governorId && node.governorId !== t.id) {
      const old = getTalentById(state, node.governorId);
      if (old && old.role !== 'monarch') releaseTalentToIdle(state, old, nodeId);
    }
    if (t.role !== 'idle') releaseTalentToIdle(state, t, nodeId);
    t.nationId = nationId;
    t.nodeId = nodeId;
    t.role = 'governor';
    t.roleTargetId = nodeId;
    node.governorId = t.id;
    addTalentLog(state, t, `拜受${LGZ.getDisplayName(node)}城主之印`);
    return true;
  }

  function assignGeneral(state, nationId, legion, talentId) {
    const t = getTalentById(state, talentId);
    if (!legion || !t || !t.alive || t.role === 'monarch') return false;
    if (legion.generalId && legion.generalId !== t.id) {
      const old = getTalentById(state, legion.generalId);
      if (old && old.role !== 'monarch') releaseTalentToIdle(state, old, legion.nodeId);
    }
    if (t.role !== 'idle') releaseTalentToIdle(state, t, legion.nodeId);
    t.nationId = nationId;
    t.nodeId = legion.nodeId;
    t.role = 'general';
    t.roleTargetId = legion.id;
    legion.generalId = t.id;
    addTalentLog(state, t, `領兵符出任「${legion.name}」主將`);
    return true;
  }

  function assignEnvoyTalent(state, nationId, talentId) {
    const t = getTalentById(state, talentId);
    const nat = state.nations[nationId];
    if (!t || !t.alive || !nat || t.role !== 'idle') return null;
    if (!state.envoyRoster) state.envoyRoster = {};
    if (!state.envoyRoster[nationId]) state.envoyRoster[nationId] = [];
    const personId = 50000 + t.id;
    t.nationId = nationId;
    t.nodeId = nat.capitalId;
    t.role = 'envoy';
    t.roleTargetId = personId;
    addTalentLog(state, t, '拜受符節出任外交使節');
    const entry = {
      id: personId,
      talentId: t.id,
      name: t.name,
      seed: t.seed,
      temperament: t.temperament,
      locked: false,
      logs: [`${LGZ.Diplomacy ? LGZ.Diplomacy.getShortDate(state) : '開局'} · 拜受使節之職，候命於都城`]
    };
    state.envoyRoster[nationId].push(entry);
    return entry;
  }

  function replaceEnvoyTalent(state, nationId, oldPersonId, newTalentId) {
    const t = getTalentById(state, newTalentId);
    const nat = state.nations[nationId];
    if (!t || !t.alive || !nat || t.role !== 'idle') return null;
    if (!state.envoyRoster || !state.envoyRoster[nationId]) return null;
    const deployed = (state.envoys || []).some(e => e.nationId === nationId && e.personId === oldPersonId);
    if (deployed) return null;
    const list = state.envoyRoster[nationId];
    const idx = list.findIndex(p => p.id === oldPersonId);
    if (idx < 0) return null;
    const oldEntry = list[idx];
    if (oldEntry.talentId) {
      const oldTal = getTalentById(state, oldEntry.talentId);
      if (oldTal && oldTal.alive && oldTal.role !== 'monarch') {
        releaseTalentToIdle(state, oldTal, nat.capitalId);
      }
    }
    const personId = 50000 + t.id;
    t.nationId = nationId;
    t.nodeId = nat.capitalId;
    t.role = 'envoy';
    t.roleTargetId = personId;
    addTalentLog(state, t, '接任外交使節，候命於都城');
    const entry = {
      id: personId,
      talentId: t.id,
      name: t.name,
      seed: t.seed,
      temperament: t.temperament,
      locked: false,
      logs: [`${LGZ.Diplomacy ? LGZ.Diplomacy.getShortDate(state) : '當世'} · 接任使節之職，候命於都城`]
    };
    list[idx] = entry;
    return entry;
  }

  function autoPickBestIdle(state, nationId, targetRole, fallbackNodeId) {
    let pool = getVisibleIdleTalents(state, nationId);
    if (!pool.length) {
      // Fallback: spawn a local scholar so no nation is ever soft-locked
      const nat = state.nations[nationId];
      const nd = fallbackNodeId !== undefined ? fallbackNodeId : (nat ? nat.capitalId : 0);
      const fresh = createTalent(state, { nationId, nodeId: nd, role: 'idle', nameRole: targetRole === 'general' ? 'general' : 'civil' });
      pool = [fresh];
    }
    pool.sort((a, b) => scoreTalentForRole(b, targetRole) - scoreTalentForRole(a, targetRole));
    return pool[0];
  }

  /* ==================== INITIAL WORLD TALENT POOL ==================== */
  function initWorldTalents(state, rng) {
    const r = rng || Math.random;
    state.talents = [];
    nextTalentId = 1;

    // 1. Convert each nation's Monarch into a Talent (also governing their Capital)
    for (const nat of state.nations) {
      if (!nat.monarch) nat.monarch = LGZ.generateMonarch(nat, r, state.baseYear || 1);
      const mt = createTalent(state, {
        name: nat.monarch.name,
        seed: nat.monarch.seed,
        nationId: nat.id,
        nodeId: nat.capitalId,
        homeNodeId: nat.capitalId,
        role: 'monarch',
        roleTargetId: nat.capitalId,
        locked: true
      }, r);
      nat.monarch.talentId = mt.id;
      const cap = state.nodes[nat.capitalId];
      if (cap) cap.governorId = mt.id;
    }

    // 2. Ensure 2 idle talents in every major nation's capital (each born in a random map city), and distribute world pool (~1.8x nodes)
    for (const nat of state.nations) {
      for (let k = 0; k < 2; k++) {
        createTalent(state, { nationId: nat.id, nodeId: nat.capitalId, homeNodeId: pickRandomCityNodeId(state, r), role: 'idle' }, r);
      }
    }
    const targetTotal = Math.round(state.nodes.length * 1.8);
    let idx = 0;
    while (state.talents.length < targetTotal) {
      const nd = state.nodes[Math.floor(r() * state.nodes.length)];
      createTalent(state, {
        nationId: nd.ownerId >= 0 ? nd.ownerId : -1,
        nodeId: nd.id,
        role: 'idle',
        nameRole: (idx++ % 3 === 0) ? 'general' : 'civil'
      }, r);
    }

    // 3. Assign initial Governors to any non-capital starting cities
    for (const nat of state.nations) {
      for (const nd of state.nodes) {
        if (nd.ownerId === nat.id && nd.level > 0 && nd.id !== nat.capitalId && !nd.governorId) {
          const pick = autoPickBestIdle(state, nat.id, 'governor', nd.id);
          assignGovernor(state, nat.id, nd.id, pick.id);
        }
      }
    }

    // 4. Bind initial locked starter Envoy to a Talent for every nation
    state.envoyRoster = {};
    for (const nat of state.nations) {
      const cap = LGZ.Diplomacy ? LGZ.Diplomacy.getEnvoyCap(state, nat.id) : 1;
      state.envoyRoster[nat.id] = [];
      for (let i = 0; i < cap; i++) {
        const t = createTalent(state, {
          nationId: nat.id,
          nodeId: nat.capitalId,
          role: 'envoy',
          locked: true
        }, r);
        const pid = 50000 + t.id;
        t.roleTargetId = pid;
        state.envoyRoster[nat.id].push({
          id: pid,
          talentId: t.id,
          name: t.name,
          seed: t.seed,
          temperament: t.temperament,
          locked: true,
          logs: ['開局 · 拜受使節之職，候命於都城']
        });
      }
    }

    // 5. Assign starter General to any existing major legions
    for (const l of state.legions) {
      if (!l.disbanded && !l.isMinor && l.nationId >= 0 && !l.generalId) {
        const pick = autoPickBestIdle(state, l.nationId, 'general', l.nodeId);
        assignGeneral(state, l.nationId, l, pick.id);
      }
    }

    // 6. Assign Governors & Generals to Gray Minor City-States (ownerId === -2)
    for (const nd of state.nodes) {
      if (nd.ownerId === -2 && nd.level > 0 && !nd.governorId) {
        const mg = createTalent(state, { nationId: -2, nodeId: nd.id, role: 'governor', roleTargetId: nd.id }, r);
        nd.governorId = mg.id;
      }
    }
    for (const l of state.legions) {
      if (!l.disbanded && l.isMinor && !l.generalId) {
        const mgen = createTalent(state, { nationId: -2, nodeId: l.nodeId, role: 'general', roleTargetId: l.id, nameRole: 'general' }, r);
        l.generalId = mgen.id;
      }
    }

    // 7. Seed ~38% of living talents with an initial temporary Hobby (近況)
    for (const t of state.talents) {
      if (r() < 0.38) assignRandomHobby(state, t, r, false);
      else t.hobbyCoolDays = 60 + Math.floor(r() * 180);
    }
  }

  /* ==================== DEATH, SUCCESSION & ERA CHANGE ==================== */
  function succeedMonarch(state, nationId, onEvent) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return null;
    const oldM = nat.monarch;
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const elapsedYears = Math.floor(Math.floor((state.elapsedSec || 0) / daySec) / 360);
    const curAbsYear = (state.baseYear || 400) + elapsedYears;

    const newM = LGZ.generateMonarch(nat, Math.random, curAbsYear);
    if (oldM && oldM.clan) {
      newM.clan = oldM.clan;
      newM.name = oldM.clan + newM.name.slice(1);
    }
    const mt = createTalent(state, {
      name: newM.name,
      seed: newM.seed,
      nationId: nat.id,
      nodeId: nat.capitalId,
      role: 'monarch',
      roleTargetId: nat.capitalId,
      locked: true
    });
    newM.talentId = mt.id;
    nat.monarch = newM;
    const cap = state.nodes[nat.capitalId];
    if (cap && cap.ownerId === nat.id) cap.governorId = mt.id;

    // If Suzerain Monarch dies -> Imperial Era Name Change (天下改元)!
    if (nat.isSuzerain) {
      const oldEra = state.eraName || '昭寧';
      state.eraName = LGZ.generateEraName(Math.random, oldEra);
      state.eraStartYear = curAbsYear;
      if (onEvent) {
        onEvent({
          title: `${nat.name}天子駕崩，嗣君「${newM.name}」即位，天下改元「${state.eraName}」！`,
          severity: 'urgent', nodeId: nat.capitalId, nationId: state.playerNationId
        });
      }
    } else if (onEvent && (nationId === state.playerNationId || true)) {
      onEvent({
        title: `${nat.name}${oldM ? oldM.name : '國君'}薨逝，嗣君「${newM.name}」即位主政`,
        severity: nationId === state.playerNationId ? 'urgent' : 'world',
        nodeId: nat.capitalId,
        nationId
      });
    }
    return newM;
  }

  /* ==================== PROCEDURAL APPOINTMENT QUOTES, MONARCH REMARKS & DEATH EPITAPHS ==================== */
  const APPOINT_QUOTES = {
    governor: [
      '「既領印綬，臣這便清點戶籍倉廩。若年內不見盈餘，君上再摘我烏紗不遲。」',
      '「治邑如烹小鮮，最忌朝令夕改。請君上給臣兩季工夫，自見田疇日闢。」',
      '「這城底子不算厚，倒也不難收拾——只要朝廷別三天兩頭抽丁就行。」',
      '「臣不敢誇口點石成金，但讓百姓有飯吃、官倉不漏糧，這點本事還是有的。」',
      '「安家費收下了，城印也接了。臣回頭便去巡街，省得胥吏偷懶。」',
      '「封疆百里，說大不大、說小不小，臣定當替君上守住這塊家底。」'
    ],
    envoy: [
      '「列國朝堂嘴上說的都是仁義，心裡算的都是利害。這門學問，臣熟。」',
      '「符節在手，臣這便去替君上探探鄰邦口風——該軟時軟，該硬時也不會矮半截。」',
      '「出使最怕帶不夠盤纏、又怕話說太滿。君上放心，分寸臣自己拿捏得住。」',
      '「唇槍舌劍也是打仗，不流血卻能省下萬千糧草，臣正愛幹這差事。」',
      '「聽聞他國君臣頗難打交道？正好，臣最擅長在酒席間套實話。」'
    ],
    general: [
      '「兵符既交到我手上，陣前就聽我的號令。打贏了功歸社稷，輸了提頭來見。」',
      '「將士要的無非兩件事：糧草別斷、賞罰分明。其餘的，交給臣去帶。」',
      '「這支軍馬看著還算精神，容臣操練幾陣，便能替君上開疆拓土。」',
      '「紙上談兵沒意思，沙場見真章才是痛快。臣這便赴營點卯！」',
      '「軍餉按時發、糧道別出岔子，剩下的仗，臣替君上打。」'
    ]
  };
  const APPOINT_HOBBY_QUIPS = {
    hb_goose: '（順帶一提，臣府裡那隻大白鵝會拴好，絕不讓它追咬納稅百姓。）',
    hb_pig: '（對了，臣養的那頭肥豬也想一併帶去赴任，不佔公家糧額。）',
    hb_cricket: '（公餘偶爾鬥兩局蟋蟀純屬調劑，絕不耽誤正事！）',
    hb_divine: '（出門前臣剛炙龜卜了一卦，大吉！看來這差事穩了。）',
    hb_foodie: '（赴任後臣順便研發幾道地方新菜，屆時再請君上品鑑。）',
    hb_sing: '（待政務上軌道，臣再為君上高歌一曲助興——您別躲啊！）',
    hb_chariot: '（臣駕車向來講究效率，今日申時前必定趕到任所！）'
  };

  function buildAppointmentQuote(talent, role) {
    const pool = APPOINT_QUOTES[role] || APPOINT_QUOTES.governor;
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (talent && talent.hobby && APPOINT_HOBBY_QUIPS[talent.hobby.id] && Math.random() < 0.72) {
      line += '<br><span style="color:var(--ink-secondary);font-size:11px;">' + APPOINT_HOBBY_QUIPS[talent.hobby.id] + '</span>';
    }
    return line;
  }

  const MONARCH_REMARKS = {
    hire_good: [
      '「此任非卿莫屬！放手去做，真出了紕漏寡人替你擔著。」',
      '「三個月安家費先備妥了，只盼卿安心任事，莫負百姓。」',
      '「既入吾門便是自己人，往後有什麼難處儘管上疏直說。」',
      '「用人不疑、疑人不用，這道印信寡人交得放心。」'
    ],
    hire_boss: [
      '「寡人最看重的是情懷！這點聘金先拿去，做出政績再談賞賜。」',
      '「本邦正值草創，這缺雖苦了點，但成長空間極大，寡人看好你！」',
      '「能者多勞嘛，寡人把重擔交給你，正是器重你的表現。」',
      '「國庫最近緊了點，三個月聘金就算帳上了，卿先頂著幹！」',
      '「別總盯著俸祿看，將來史書留名才是無價之寶，去忙吧！」'
    ],
    auto_on: [
      '「諸城營繕既已託付有司，寡人這便垂拱而治，清閒兩日去也。」',
      '「凡事親力親為太累人，就交給底下官員按規矩升吧——只要別把國庫花穿就行！」',
      '「好！內政交由各地城主自動打理，寡人正好專心運籌天下大局。」',
      '「諸卿好自為之，有餘財便修城興業，寡人先去歇會兒。」'
    ],
    auto_off: [
      '「罷了，還是寡人親自盯著帳冊才放心！全國營繕一律收回御批。」',
      '「看來底下人靠不住，往後一磚一瓦仍由寡人親自主持！」',
      '「自動治理暫停，待國庫寬裕些再讓他們放手去建。」'
    ],
    deficit: [
      '「國庫都見底欠餉了……諸卿先共體時艱，待下季稅銀入庫再補！」',
      '「怎地帳面紅成這樣？傳令各城省著點花，軍士欠餉可不是鬧著玩的。」'
    ],
    hegemon: [
      '「五城在握，天下大勢已漸明朗！禮法雖衰，霸業方興！」',
      '「我邦疆土日廣，列國側目——看來這天下共主的位子，也未必永遠姓舊姓了。」'
    ],
    access: [
      '「外使帶金而來，倒也算識趣。這條道借是不借，且聽寡人裁奪。」',
      '「假途伐虢的戲碼寡人讀過不少，這筆買路錢該不該收，得掂量掂量。」'
    ]
  };

  function buildMonarchRemark(kind, monarchTalent) {
    let poolKey = kind;
    if (kind === 'hire') poolKey = Math.random() < 0.52 ? 'hire_good' : 'hire_boss';
    const pool = MONARCH_REMARKS[poolKey] || MONARCH_REMARKS.hire_good;
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (kind === 'auto_on' && monarchTalent && monarchTalent.hobby && Math.random() < 0.55) {
      line += `（寡人順便去忙「${monarchTalent.hobby.name}」了。）`;
    }
    return line;
  }

  function buildDeathEpitaph(talent, cause) {
    const trs = (talent.traits || []).map(id => TRAIT_MAP[id]).filter(Boolean);
    const mainTr = trs.find(tr => tr.cat === 'national') || trs.find(tr => tr.cat !== 'flaw') || trs[0];
    const flawTr = trs.find(tr => tr.cat === 'flaw');
    const causeLine = cause === 'battle' ? '力戰不退，終與麾下將士同歸黃土。'
      : (cause === 'siege' ? '登陴固守至最後一刻，城破之日以身殉職。'
      : (cause === 'raze' ? '遭逢屠城大劫，滿城煙塵之中竟無倖免。'
      : (cause === 'assassinate' ? '異邦折節，雖身陷險境猶不屈膝，天下為之震動。'
      : '鞠躬盡瘁，終歸於山陵，宗廟為之縞素。')));
    const echo1 = mainTr ? `生前素負「${mainTr.name}」之譽，` : '平生忠謹任事，';
    const echo2 = flawTr ? `世人雖偶議其「${flawTr.name}」，今日追思亦添幾分唏噓。` : '如今斯人已逝，唯餘舊檔數行供後人憑弔。';
    return `${echo1}${causeLine}${echo2}`;
  }

  function killTalent(state, talent, reasonText, onEvent, cause) {
    if (!talent || !talent.alive) return;
    talent.alive = false;
    const wasRole = talent.role;
    const natId = talent.nationId;
    const nodeId = talent.nodeId;
    const nat = natId >= 0 ? state.nations[natId] : null;
    const actualCause = wasRole === 'monarch' ? 'monarch' : (cause || 'siege');

    if (wasRole === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (wasRole === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    } else if (wasRole === 'envoy' && natId >= 0) {
      const roster = state.envoyRoster && state.envoyRoster[natId];
      if (roster) state.envoyRoster[natId] = roster.filter(p => p.id !== talent.roleTargetId);
      for (const ev of [...state.envoys]) {
        if (ev.personId === talent.roleTargetId) {
          state.caravans = state.caravans.filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
        }
      }
    }

    addTalentLog(state, talent, reasonText || '殞命於亂世');
    const deathInfo = {
      name: talent.name,
      seed: talent.seed,
      role: wasRole,
      color: nat ? nat.color.fill : '#7d7466',
      cause: actualCause,
      reasonText: reasonText || `「${talent.name}」殞命於亂世`,
      traits: [...(talent.traits || [])],
      epitaph: buildDeathEpitaph(talent, actualCause),
      logs: [...(talent.logs || [])]
    };

    talent.role = 'idle';
    talent.roleTargetId = null;

    if (wasRole === 'monarch' && natId >= 0 && !state.nations[natId]?.eliminated) {
      succeedMonarch(state, natId, onEvent);
      if (onEvent && natId === state.playerNationId) {
        onEvent({ title: deathInfo.reasonText, severity: 'urgent', nodeId, nationId: natId, kind: 'talent_death', deathInfo });
      }
    } else if (onEvent && natId === state.playerNationId && reasonText) {
      onEvent({ title: reasonText, severity: 'important', nodeId, nationId: natId, kind: 'talent_death', deathInfo });
    }
  }

  function onCityRazed(state, node, onEvent) {
    if (!state.talents || !node) return;
    const victims = state.talents.filter(t => t.alive && (t.nodeId === node.id || (t.role === 'governor' && t.roleTargetId === node.id)));
    for (const v of victims) {
      killTalent(state, v, `「${v.name}」於${LGZ.getDisplayName(node)}屠城浩劫中殉難`, onEvent, 'raze');
    }
    node.governorId = null;
  }

  function onCityCaptured(state, node, oldOwnerId, newOwnerId, onEvent) {
    if (!state.talents || !node) return;
    if (node.governorId) {
      const oldGov = getTalentById(state, node.governorId);
      node.governorId = null;
      if (oldGov && oldGov.alive) {
        if (Math.random() < 0.15) {
          killTalent(state, oldGov, `城主「${oldGov.name}」於${LGZ.getDisplayName(node)}城破時殉國`, onEvent, 'siege');
        } else if (oldGov.role !== 'monarch') {
          const oldNat = oldOwnerId >= 0 ? state.nations[oldOwnerId] : null;
          const escapeNode = (oldNat && !oldNat.eliminated) ? oldNat.capitalId : node.id;
          releaseTalentToIdle(state, oldGov, escapeNode);
          if (oldOwnerId === -2) oldGov.nationId = newOwnerId >= 0 ? newOwnerId : -1;
        }
      }
    }
    for (const t of state.talents) {
      if (t.alive && t.role === 'idle' && t.nodeId === node.id) {
        t.nationId = newOwnerId >= 0 ? newOwnerId : -1;
      }
    }
    if (newOwnerId >= 0 && newOwnerId !== state.playerNationId) {
      const pick = autoPickBestIdle(state, newOwnerId, 'governor', node.id);
      assignGovernor(state, newOwnerId, node.id, pick.id);
    }
  }

  function onLegionDestroyed(state, legion, onEvent) {
    if (!legion || !legion.generalId) return;
    const gen = getTalentById(state, legion.generalId);
    if (gen && gen.alive) {
      killTalent(state, gen, `「${legion.name}」全軍覆沒，主將「${gen.name}」戰死沙場`, onEvent, 'battle');
    }
    legion.generalId = null;
  }

  /* ==================== PERIODIC TICK: ACADEMY SCHOLARS & ENVOY ASSASSINATION ==================== */
  function tickTalents(state, dt, onEvent) {
    if (!state.talents) return;
    state.talentTickAcc = (state.talentTickAcc || 0) + dt;
    if (state.talentTickAcc < 15) return;
    state.talentTickAcc -= 15;

    const dDays = 15 / (LGZ.DAY_SEC || 2.6667);
    for (const t of state.talents) {
      if (!t.alive) continue;
      if (t.hobby) {
        t.hobby.remDays = (t.hobby.remDays || 0) - dDays;
        if (t.hobby.remDays <= 0) {
          const hm = HOBBY_MAP[t.hobby.id];
          if (hm && hm.endLog) addTalentLog(state, t, hm.endLog.replace('{pet}', t.hobby.petName || ''));
          t.hobby = null;
          t.hobbyCoolDays = 90 + Math.floor(Math.random() * 150);
        }
      } else {
        t.hobbyCoolDays = (t.hobbyCoolDays !== undefined ? t.hobbyCoolDays : (60 + Math.floor(Math.random() * 180))) - dDays;
        if (t.hobbyCoolDays <= 0) {
          if (Math.random() < 0.45) assignRandomHobby(state, t, Math.random, false);
          else t.hobbyCoolDays = 75 + Math.floor(Math.random() * 120);
        }
      }
    }

    for (const nat of state.nations) {
      if (nat.eliminated) continue;
      const acCities = state.nodes.filter(n => n.ownerId === nat.id && n.level > 0 && n.buildings.some(b => b.type === 'academy'));
      if (!acCities.length) continue;
      nat.scholarTimer = (nat.scholarTimer || 140) - 15;
      if (nat.scholarTimer <= 0) {
        nat.scholarTimer = 165;
        const idleCount = getVisibleIdleTalents(state, nat.id).length;
        if (idleCount < 12) {
          const host = acCities[Math.floor(Math.random() * acCities.length)];
          const fresh = createTalent(state, { nationId: nat.id, nodeId: host.id, role: 'idle' });
          if (nat.id === state.playerNationId && onEvent) {
            onEvent({
              title: `${LGZ.getDisplayName(host)}學宮舉薦賢才「${fresh.name}」入仕候選`,
              severity: 'world', nodeId: host.id, nationId: nat.id
            });
          }
        }
      }
    }

    if (LGZ.Diplomacy) {
      for (const ev of [...state.envoys]) {
        if (ev.state !== 'stationed' || ev.mission === 'summit') continue;
        const p = LGZ.Diplomacy.getPair(state, ev.nationId, ev.targetNationId);
        if (!p) continue;
        let risk = 0;
        if (ev.mission === 'spy') risk = 0.0045;
        else if (p.rel <= -35) risk = 0.0020;
        if (risk <= 0 || Math.random() >= risk) continue;

        const homeNat = state.nations[ev.nationId];
        const hostNat = state.nations[ev.targetNationId];
        if (!homeNat || !hostNat || homeNat.eliminated || hostNat.eliminated) continue;
        const tal = ev.talentId ? getTalentById(state, ev.talentId) : getEnvoyTalent(state, ev.personId);
        const evName = ev.name || (tal ? tal.name : '使節');

        LGZ.Diplomacy.adjustRitualLaw(state, -6);
        LGZ.Diplomacy.adjustReputation(state, hostNat.id, -12);
        LGZ.Diplomacy.adjustRelation(state, homeNat.id, hostNat.id, -35);
        p.justWarFor = homeNat.id;

        if (tal) {
          killTalent(state, tal, `驚變！${homeNat.name}駐${hostNat.name}使節「${evName}」遭暗算遇害`, onEvent, 'assassinate');
        } else {
          state.caravans = state.caravans.filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
          if (onEvent && (homeNat.id === state.playerNationId || hostNat.id === state.playerNationId)) {
            onEvent({
              title: `驚變！${homeNat.name}駐${hostNat.name}使節「${evName}」遭暗算遇害（禮法 -6 · ${hostNat.name}聲譽 -12）`,
              severity: 'urgent', nodeId: hostNat.capitalId, nationId: state.playerNationId, autoPause: homeNat.id === state.playerNationId
            });
          }
        }
      }
    }
  }

  LGZ.Talents = {
    TRAITS, TRAIT_MAP, CAT_LABELS, HOBBY_POOL, HOBBY_MAP, assignRandomHobby,
    syncIds, createTalent, rollThreeTraits, isTraitActiveForRole, addTalentLog,
    buildAppointmentQuote, buildMonarchRemark, buildDeathEpitaph,
    getTalentById, getMonarchTalent, getCityGovernor, getLegionGeneral, getEnvoyTalent,
    getNodeIdleTalents, getVisibleIdleTalents,
    getTalentSalary, getNationPayrollPerMonth, getNationPayrollPerMin,
    getNationAuraMods, getCityGovMods, getGeneralMods, getEnvoyMods,
    scoreTalentForRole, releaseTalentToIdle, assignGovernor, assignGeneral, assignEnvoyTalent, replaceEnvoyTalent, autoPickBestIdle,
    initWorldTalents, succeedMonarch, killTalent, onCityRazed, onCityCaptured, onLegionDestroyed, tickTalents
  };
})();
