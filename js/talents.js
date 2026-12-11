window.LGZ = window.LGZ || {};

(function() {
  'use strict';

  /* ==================== 173 CONTEXT-GATED TRAITS (3 Rarities: common/fine/rare + 諸子百家 Academy-Exclusive + Split Flaws) ==================== */
  const TRAITS = [
    // --- 1. 辯論與外交 (26) — 僅任使節時生效 ---
    { id: 'db01', name: '舌粲蓮花', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { summitScore: 2.5 }, desc: '朝饗陳詞評分 +2.5' },
    { id: 'db02', name: '笑裡藏刀', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { spyPct: 0.08 }, desc: '駐外諜報進度 +8%' },
    { id: 'db03', name: '指鹿為馬', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { treatyCostPct: -0.07 }, desc: '議約所需金錢 -7%' },
    { id: 'db04', name: '長袖善舞', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { tradePct: 0.08 }, desc: '通商與糴糧收益 +8%' },
    { id: 'db05', name: '不辱君命', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { envoySpdPct: 0.10 }, desc: '軺車出使速度 +10%' },
    { id: 'db06', name: '縱橫捭闔', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { treatyCostPct: -0.05, summitScore: 1.5 }, desc: '議約省金 5% · 朝饗 +1.5' },
    { id: 'db07', name: '溫潤如玉', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { tradePct: 0.05, summitScore: 1.5 }, desc: '通商／糴糧 +5% · 朝饗 +1.5' },
    { id: 'db08', name: '言簡意賅', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { envoySpdPct: 0.07, treatyCostPct: -0.04 }, desc: '出使 +7% · 議約省金 4%' },
    { id: 'db09', name: '茶寮聽風', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { spyPct: 0.07 }, desc: '駐外諜報進度 +7%' },
    { id: 'db10', name: '以禮服人', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { summitScore: 2.0 }, desc: '朝饗陳詞評分 +2' },
    { id: 'db11', name: '市井交游', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { tradePct: 0.07 }, desc: '通商與糴糧收益 +7%' },
    { id: 'db12', name: '察言觀色', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { spyPct: 0.05, treatyCostPct: -0.04 }, desc: '諜報 +5% · 議約省金 4%' },
    { id: 'db13', name: '引經據典', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { summitScore: 2.2 }, desc: '朝饗陳詞評分 +2.2' },
    { id: 'db14', name: '巧舌如簧', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { treatyCostPct: -0.08 }, desc: '議約所需金錢 -8%' },
    { id: 'db15', name: '輕車熟路', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { envoySpdPct: 0.09 }, desc: '軺車出使速度 +9%' },
    { id: 'db16', name: '貨通四海', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { tradePct: 0.09 }, desc: '通商與糴糧收益 +9%' },
    { id: 'db17', name: '暗度陳倉', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { spyPct: 0.09 }, desc: '駐外諜報進度 +9%' },
    { id: 'db18', name: '不卑不亢', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { summitScore: 1.8, envoySpdPct: 0.04 }, desc: '朝饗 +1.8 · 出使 +4%' },
    { id: 'db19', name: '酒席定約', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { tradePct: 0.06, treatyCostPct: -0.04 }, desc: '通商／糴糧 +6% · 議約省金 4%' },
    { id: 'db20', name: '耳報神通', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { spyPct: 0.06, envoySpdPct: 0.06 }, desc: '諜報 +6% · 出使 +6%' },
    { id: 'db21', name: '折衝樽俎', cat: 'debate', rarity: 'rare',   appliesTo: ['envoy'], eff: { summitScore: 3.2, treatyCostPct: -0.07 }, desc: '朝饗 +3.2 · 議約省金 7%' },
    { id: 'db22', name: '寸舌退兵', cat: 'debate', rarity: 'rare',   appliesTo: ['envoy'], eff: { treatyCostPct: -0.11, envoySpdPct: 0.07 }, desc: '議約省金 11% · 出使 +7%' },
    { id: 'db23', name: '奇貨可居', cat: 'debate', rarity: 'rare',   appliesTo: ['envoy'], eff: { tradePct: 0.13, treatyCostPct: -0.04 }, desc: '通商／糴糧 +13% · 議約省金 4%' },
    { id: 'db24', name: '密網羅織', cat: 'debate', rarity: 'rare',   appliesTo: ['envoy'], eff: { spyPct: 0.13, envoySpdPct: 0.05 }, desc: '諜報進度 +13% · 出使 +5%' },
    { id: 'db25', name: '風塵僕僕', cat: 'debate', rarity: 'common', appliesTo: ['envoy'], eff: { envoySpdPct: 0.08, tradePct: 0.04 }, desc: '出使 +8% · 通商／糴糧 +4%' },
    { id: 'db26', name: '合縱連橫', cat: 'debate', rarity: 'fine',   appliesTo: ['envoy'], eff: { summitScore: 2.0, spyPct: 0.06 }, desc: '朝饗 +2 · 諜報 +6%' },

    // --- 2. 軍事 — 將領野戰 (36) + 城主守城/軍務 (14) = 50 ---
    { id: 'ml01', name: '兵貴神速', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { marchPct: 0.08 }, desc: '軍團行軍速度 +8%' },
    { id: 'ml02', name: '身先士卒', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { atkPct: 0.07 }, desc: '軍團野戰攻擊 +7%' },
    { id: 'ml03', name: '不動如山', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { defPct: 0.07 }, desc: '軍團野戰防禦 +7%' },
    { id: 'ml04', name: '愛兵如子', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { upkeepPct: -0.08 }, desc: '軍團耗糧 -8%' },
    { id: 'ml05', name: '治軍嚴明', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { xpPct: 0.10 }, desc: '軍團經驗獲取 +10%' },
    { id: 'ml06', name: '奇正相生', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.05, defPct: 0.04 }, desc: '軍團攻擊 +5% · 防禦 +4%' },
    { id: 'ml07', name: '百步穿楊', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.08 }, desc: '軍團野戰攻擊 +8%' },
    { id: 'ml08', name: '鐵壁合圍', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { defPct: 0.08 }, desc: '軍團野戰防禦 +8%' },
    { id: 'ml09', name: '倍道兼行', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { marchPct: 0.06, upkeepPct: -0.05 }, desc: '行軍 +6% · 耗糧 -5%' },
    { id: 'ml10', name: '老馬識途', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { marchPct: 0.07 }, desc: '軍團行軍速度 +7%' },
    { id: 'ml11', name: '省糧節用', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { upkeepPct: -0.09 }, desc: '軍團耗糧 -9%' },
    { id: 'ml12', name: '百戰餘生', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { defPct: 0.05, xpPct: 0.08 }, desc: '防禦 +5% · 經驗 +8%' },
    { id: 'ml13', name: '枕戈待旦', cat: 'military', rarity: 'fine',   appliesTo: ['governor'], eff: { cityDefPct: 0.09 }, desc: '本城城垣戰力 +9%' },
    { id: 'ml14', name: '堅壁清野', cat: 'military', rarity: 'fine',   appliesTo: ['governor'], eff: { siegeDrainPct: -0.09 }, desc: '本城圍城耗糧 -9%' },
    { id: 'ml15', name: '尚武練卒', cat: 'military', rarity: 'fine',   appliesTo: ['governor'], eff: { recruitPct: 0.09 }, desc: '本城徵召與補員 +9%' },
    { id: 'ml16', name: '深溝高壘', cat: 'military', rarity: 'common', appliesTo: ['governor'], eff: { cityDefPct: 0.08 }, desc: '本城城垣戰力 +8%' },
    { id: 'ml17', name: '嚴查奸細', cat: 'military', rarity: 'common', appliesTo: ['governor'], eff: { cityDefPct: 0.06, siegeDrainPct: -0.05 }, desc: '城垣 +6% · 圍城省糧 5%' },
    { id: 'ml18', name: '寓兵於農', cat: 'military', rarity: 'common', appliesTo: ['governor'], eff: { recruitPct: 0.07, cityGrainPct: 0.03 }, desc: '徵補 +7% · 本城產糧 +3%' },
    { id: 'ml19', name: '登陴固守', cat: 'military', rarity: 'fine',   appliesTo: ['governor'], eff: { cityDefPct: 0.10 }, desc: '本城城垣戰力 +10%' },
    { id: 'ml20', name: '軍械精良', cat: 'military', rarity: 'fine',   appliesTo: ['governor'], eff: { recruitPct: 0.08, cityDefPct: 0.04 }, desc: '徵補 +8% · 城垣 +4%' },
    // Expanded General traits (ml21–ml44, +24 -> total 36 general)
    { id: 'ml21', name: '銳不可當', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.09 }, desc: '軍團野戰攻擊 +9%' },
    { id: 'ml22', name: '固若金湯', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { defPct: 0.09 }, desc: '軍團野戰防禦 +9%' },
    { id: 'ml23', name: '疾如風雷', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { marchPct: 0.10 }, desc: '軍團行軍速度 +10%' },
    { id: 'ml24', name: '善撫士卒', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { upkeepPct: -0.06, defPct: 0.04 }, desc: '耗糧 -6% · 防禦 +4%' },
    { id: 'ml25', name: '先聲奪人', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { atkPct: 0.06, marchPct: 0.04 }, desc: '攻擊 +6% · 行軍 +4%' },
    { id: 'ml26', name: '臨陣不亂', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { defPct: 0.06, xpPct: 0.05 }, desc: '防禦 +6% · 經驗 +5%' },
    { id: 'ml27', name: '破釜沉舟', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { atkPct: 0.12, defPct: -0.03 }, desc: '野戰攻擊 +12% · 防禦 -3%' },
    { id: 'ml28', name: '以逸待勞', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { defPct: 0.11, upkeepPct: -0.07 }, desc: '野戰防禦 +11% · 耗糧 -7%' },
    { id: 'ml29', name: '千里奔襲', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { marchPct: 0.12, atkPct: 0.06 }, desc: '行軍速度 +12% · 攻擊 +6%' },
    { id: 'ml30', name: '因糧於敵', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { upkeepPct: -0.13, marchPct: 0.04 }, desc: '軍團耗糧 -13% · 行軍 +4%' },
    { id: 'ml31', name: '練兵成精', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { xpPct: 0.15, defPct: 0.05 }, desc: '經驗獲取 +15% · 防禦 +5%' },
    { id: 'ml32', name: '善用車陣', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.06, defPct: 0.05 }, desc: '攻擊 +6% · 防禦 +5%' },
    { id: 'ml33', name: '輕騎突陣', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { marchPct: 0.06, atkPct: 0.05 }, desc: '行軍 +6% · 攻擊 +5%' },
    { id: 'ml34', name: '重甲結陣', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { defPct: 0.07, marchPct: -0.02 }, desc: '野戰防禦 +7% · 行軍 -2%' },
    { id: 'ml35', name: '賞罰分明', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { xpPct: 0.08, upkeepPct: -0.04 }, desc: '經驗 +8% · 耗糧 -4%' },
    { id: 'ml36', name: '夜襲專家', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.07, marchPct: 0.06 }, desc: '攻擊 +7% · 行軍 +6%' },
    { id: 'ml37', name: '料敵機先', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { atkPct: 0.08, defPct: 0.08 }, desc: '野戰攻擊 +8% · 防禦 +8%' },
    { id: 'ml38', name: '善斷糧道', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.06, upkeepPct: -0.06 }, desc: '攻擊 +6% · 耗糧 -6%' },
    { id: 'ml39', name: '軍紀如鐵', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { defPct: 0.05, upkeepPct: -0.06 }, desc: '防禦 +5% · 耗糧 -6%' },
    { id: 'ml40', name: '敢戰先登', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { atkPct: 0.08, xpPct: 0.06 }, desc: '攻擊 +8% · 經驗 +6%' },
    { id: 'ml41', name: '運籌帷幄', cat: 'military', rarity: 'rare',   appliesTo: ['general'], eff: { atkPct: 0.07, defPct: 0.06, xpPct: 0.08 }, desc: '攻擊 +7% · 防禦 +6% · 經驗 +8%' },
    { id: 'ml42', name: '循序進兵', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { defPct: 0.06, upkeepPct: -0.05 }, desc: '防禦 +6% · 耗糧 -5%' },
    { id: 'ml43', name: '善識地利', cat: 'military', rarity: 'common', appliesTo: ['general'], eff: { marchPct: 0.07, defPct: 0.04 }, desc: '行軍 +7% · 防禦 +4%' },
    { id: 'ml44', name: '號令如山', cat: 'military', rarity: 'fine',   appliesTo: ['general'], eff: { xpPct: 0.11, atkPct: 0.04 }, desc: '經驗 +11% · 攻擊 +4%' },
    // Expanded Governor-military traits (ml45–ml50, +6 -> total 14)
    { id: 'ml45', name: '一夫當關', cat: 'military', rarity: 'rare',   appliesTo: ['governor'], eff: { cityDefPct: 0.14, siegeDrainPct: -0.06 }, desc: '城垣戰力 +14% · 圍城省糧 6%' },
    { id: 'ml46', name: '全民皆兵', cat: 'military', rarity: 'rare',   appliesTo: ['governor'], eff: { recruitPct: 0.13, cityDefPct: 0.06 }, desc: '徵補 +13% · 城垣 +6%' },
    { id: 'ml47', name: '烽燧嚴明', cat: 'military', rarity: 'common', appliesTo: ['governor'], eff: { cityDefPct: 0.07, recruitPct: 0.04 }, desc: '城垣 +7% · 徵補 +4%' },
    { id: 'ml48', name: '積薪待圍', cat: 'military', rarity: 'common', appliesTo: ['governor'], eff: { siegeDrainPct: -0.08, cityGranaryPct: 0.05 }, desc: '圍城省糧 8% · 城糧上限 +5%' },
    { id: 'ml49', name: '選募精銳', cat: 'military', rarity: 'fine',   appliesTo: ['governor'], eff: { recruitPct: 0.10 }, desc: '本城徵召與補員 +10%' },
    { id: 'ml50', name: '修繕城垣', cat: 'military', rarity: 'common', appliesTo: ['governor'], eff: { cityDefPct: 0.06, cityBuildPct: 0.06 }, desc: '城垣 +6% · 建造 +6%' },

    // --- 3. 地方治理 (38) — 僅任城主（含國君治首都）時生效 ---
    { id: 'gv01', name: '勸課農桑', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGrainPct: 0.08 }, desc: '本城產糧 +8%' },
    { id: 'gv02', name: '錙銖必較', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGoldPct: 0.08 }, desc: '本城稅收 +8%' },
    { id: 'gv03', name: '清靜無為', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityPopRatePct: 0.09 }, desc: '本城人口成長 +9%' },
    { id: 'gv04', name: '大興土木', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityBuildPct: 0.09 }, desc: '本城建造速度 +9%' },
    { id: 'gv05', name: '廣積糧倉', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGranaryPct: 0.10 }, desc: '本城存糧上限 +10%' },
    { id: 'gv06', name: '招撫流民', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityPopCapPct: 0.08 }, desc: '本城人口上限 +8%' },
    { id: 'gv07', name: '興修水利', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGrainPct: 0.07, cityPopRatePct: 0.04 }, desc: '本城產糧 +7% · 人口成長 +4%' },
    { id: 'gv08', name: '通商惠工', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGoldPct: 0.07, cityPopCapPct: 0.04 }, desc: '本城稅收 +7% · 人口上限 +4%' },
    { id: 'gv09', name: '精打細算', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGoldPct: 0.06, cityBuildPct: 0.05 }, desc: '本城稅收 +6% · 建造 +5%' },
    { id: 'gv10', name: '勤政愛民', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityPopRatePct: 0.07, cityGrainPct: 0.04 }, desc: '人口成長 +7% · 產糧 +4%' },
    { id: 'gv11', name: '善理倉廩', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGranaryPct: 0.08, cityGrainPct: 0.04 }, desc: '城糧上限 +8% · 產糧 +4%' },
    { id: 'gv12', name: '營造奇巧', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityBuildPct: 0.10 }, desc: '本城建造速度 +10%' },
    { id: 'gv13', name: '夜市繁華', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGoldPct: 0.09 }, desc: '本城稅收 +9%' },
    { id: 'gv14', name: '五穀豐登', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGrainPct: 0.09 }, desc: '本城產糧 +9%' },
    { id: 'gv15', name: '安居樂業', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityPopCapPct: 0.07, cityPopRatePct: 0.05 }, desc: '人口上限 +7% · 成長 +5%' },
    { id: 'gv16', name: '明察秋毫', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGoldPct: 0.07 }, desc: '本城稅收 +7%' },
    { id: 'gv17', name: '深耕易耨', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGrainPct: 0.07 }, desc: '本城產糧 +7%' },
    { id: 'gv18', name: '度量衡一', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGoldPct: 0.05, cityGranaryPct: 0.06 }, desc: '稅收 +5% · 城糧上限 +6%' },
    { id: 'gv19', name: '輕徭薄賦', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityPopRatePct: 0.10 }, desc: '本城人口成長 +10%' },
    { id: 'gv20', name: '畫地為坊', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityPopCapPct: 0.09 }, desc: '本城人口上限 +9%' },
    { id: 'gv21', name: '督工甚嚴', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityBuildPct: 0.08 }, desc: '本城建造速度 +8%' },
    { id: 'gv22', name: '開渠引河', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGrainPct: 0.06, cityGranaryPct: 0.06 }, desc: '產糧 +6% · 城糧上限 +6%' },
    { id: 'gv23', name: '百工匯聚', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityBuildPct: 0.06, cityGoldPct: 0.05 }, desc: '建造 +6% · 稅收 +5%' },
    { id: 'gv24', name: '仁政清名', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityPopCapPct: 0.06, cityPopRatePct: 0.06 }, desc: '人口上限 +6% · 成長 +6%' },
    { id: 'gv25', name: '積穀防饑', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGranaryPct: 0.09 }, desc: '本城存糧上限 +9%' },
    { id: 'gv26', name: '沃野千里', cat: 'govern', rarity: 'rare',   appliesTo: ['governor'], eff: { cityGrainPct: 0.13, cityGranaryPct: 0.08 }, desc: '本城產糧 +13% · 城糧上限 +8%' },
    { id: 'gv27', name: '貨殖巨賈', cat: 'govern', rarity: 'rare',   appliesTo: ['governor'], eff: { cityGoldPct: 0.13, cityPopCapPct: 0.06 }, desc: '本城稅收 +13% · 人口上限 +6%' },
    { id: 'gv28', name: '鬼斧神工', cat: 'govern', rarity: 'rare',   appliesTo: ['governor'], eff: { cityBuildPct: 0.15, cityDefPct: 0.05 }, desc: '建造速度 +15% · 城垣 +5%' },
    { id: 'gv29', name: '萬民歸附', cat: 'govern', rarity: 'rare',   appliesTo: ['governor'], eff: { cityPopRatePct: 0.13, cityPopCapPct: 0.09 }, desc: '人口成長 +13% · 上限 +9%' },
    { id: 'gv30', name: '清丈田畝', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGrainPct: 0.05, cityGoldPct: 0.05 }, desc: '產糧 +5% · 稅收 +5%' },
    { id: 'gv31', name: '開坊設肆', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGoldPct: 0.06, cityPopRatePct: 0.04 }, desc: '稅收 +6% · 人口成長 +4%' },
    { id: 'gv32', name: '平糶濟民', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGranaryPct: 0.09, cityPopRatePct: 0.05 }, desc: '城糧上限 +9% · 人口成長 +5%' },
    { id: 'gv33', name: '冶鐵鑄農', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGrainPct: 0.08, cityBuildPct: 0.05 }, desc: '產糧 +8% · 建造 +5%' },
    { id: 'gv34', name: '修橋補路', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityBuildPct: 0.07, cityPopCapPct: 0.04 }, desc: '建造 +7% · 人口上限 +4%' },
    { id: 'gv35', name: '鹽鐵專賣', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGoldPct: 0.10, cityPopRatePct: -0.02 }, desc: '稅收 +10% · 人口成長 -2%' },
    { id: 'gv36', name: '編戶齊民', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityPopCapPct: 0.08, recruitPct: 0.05 }, desc: '人口上限 +8% · 徵補 +5%' },
    { id: 'gv37', name: '社倉義賑', cat: 'govern', rarity: 'common', appliesTo: ['governor'], eff: { cityGranaryPct: 0.08, siegeDrainPct: -0.05 }, desc: '城糧上限 +8% · 圍城省糧 5%' },
    { id: 'gv38', name: '循吏廉能', cat: 'govern', rarity: 'fine',   appliesTo: ['governor'], eff: { cityGoldPct: 0.06, cityGrainPct: 0.06 }, desc: '稅收 +6% · 產糧 +6%' },

    // --- 4. 全國加成 (20，稀有大才！) — 只要在朝任職即對全國生效 ---
    { id: 'nt01', name: '王佐之才', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGoldPct: 0.05 }, desc: '【全國】全國稅收 +5%' },
    { id: 'nt02', name: '社稷之器', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGrainPct: 0.05 }, desc: '【全國】全國產糧 +5%' },
    { id: 'nt03', name: '國士無雙', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natXpPct: 0.08 }, desc: '【全國】全國軍團經驗 +8%' },
    { id: 'nt04', name: '萬世師表', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natRepRate: 0.04, natPopRatePct: 0.04 }, desc: '【全國】聲譽緩步回升 · 人口成長 +4%' },
    { id: 'nt05', name: '海納百川', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natPopRatePct: 0.06 }, desc: '【全國】全國人口成長 +6%' },
    { id: 'nt06', name: '富國強兵', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGoldPct: 0.03, natGrainPct: 0.03 }, desc: '【全國】全國稅糧各 +3%' },
    { id: 'nt07', name: '名動列國', cat: 'national', rarity: 'fine', appliesTo: ['any'], eff: { natRepRate: 0.04 }, desc: '【全國】國家聲譽緩步回升' },
    { id: 'nt08', name: '經世濟民', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGrainPct: 0.06 }, desc: '【全國】全國產糧 +6%' },
    { id: 'nt09', name: '陶朱遺風', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGoldPct: 0.06 }, desc: '【全國】全國稅收 +6%' },
    { id: 'nt10', name: '天下歸心', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natPopRatePct: 0.05, natRepRate: 0.03 }, desc: '【全國】人口成長 +5% · 聲譽微增' },
    { id: 'nt11', name: '兵學宗師', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natXpPct: 0.09 }, desc: '【全國】全國軍團經驗 +9%' },
    { id: 'nt12', name: '禮樂教化', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGoldPct: 0.03, natRepRate: 0.04 }, desc: '【全國】全國稅收 +3% · 聲譽緩步回升' },
    { id: 'nt13', name: '生聚教訓', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natPopRatePct: 0.07 }, desc: '【全國】全國人口成長 +7%' },
    { id: 'nt14', name: '燮理陰陽', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGrainPct: 0.04, natPopRatePct: 0.04 }, desc: '【全國】全國產糧與人口成長 +4%' },
    { id: 'nt15', name: '管晏之風', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGoldPct: 0.04, natXpPct: 0.05 }, desc: '【全國】稅收 +4% · 軍團經驗 +5%' },
    { id: 'nt16', name: '安邦定國', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natGrainPct: 0.04, natXpPct: 0.05 }, desc: '【全國】產糧 +4% · 軍團經驗 +5%' },
    { id: 'nt17', name: '德配天地', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natRepRate: 0.06 }, desc: '【全國】國家聲譽顯著回升' },
    { id: 'nt18', name: '興利除弊', cat: 'national', rarity: 'fine', appliesTo: ['any'], eff: { natGoldPct: 0.04 }, desc: '【全國】全國稅收 +4%' },
    { id: 'nt19', name: '重農抑末', cat: 'national', rarity: 'fine', appliesTo: ['any'], eff: { natGrainPct: 0.05, natGoldPct: -0.01 }, desc: '【全國】產糧 +5% · 稅收 -1%' },
    { id: 'nt20', name: '尚賢使能', cat: 'national', rarity: 'rare', appliesTo: ['any'], eff: { natPopRatePct: 0.04, natGoldPct: 0.03 }, desc: '【全國】人口成長 +4% · 稅收 +3%' },

    // --- 5. 諸子百家 · 學宮專屬奇才詞條 (10) ---
    { id: 'bj01', name: '墨守巧築', cat: 'govern',   rarity: 'rare', academyOnly: true, school: '墨家', appliesTo: ['governor'], eff: { cityDefPct: 0.14, cityBuildPct: 0.12 }, desc: '【墨家】城垣戰力 +14% · 建造速度 +12%' },
    { id: 'bj02', name: '神農遺業', cat: 'govern',   rarity: 'rare', academyOnly: true, school: '農家', appliesTo: ['governor'], eff: { cityGrainPct: 0.15, cityGranaryPct: 0.12 }, desc: '【農家】本城產糧 +15% · 城糧上限 +12%' },
    { id: 'bj03', name: '玄德無為', cat: 'govern',   rarity: 'rare', academyOnly: true, school: '道家', appliesTo: ['governor'], eff: { cityPopRatePct: 0.14, cityPopCapPct: 0.10 }, desc: '【道家】人口成長 +14% · 人口上限 +10%' },
    { id: 'bj04', name: '變法圖強', cat: 'national', rarity: 'rare', academyOnly: true, school: '法家', appliesTo: ['any'],      eff: { natGoldPct: 0.08, natXpPct: 0.06 }, desc: '【法家】全國稅收 +8% · 軍團經驗 +6%' },
    { id: 'bj05', name: '仁德化民', cat: 'national', rarity: 'rare', academyOnly: true, school: '儒家', appliesTo: ['any'],      eff: { natRepRate: 0.07, natPopRatePct: 0.07 }, desc: '【儒家】聲譽回升 · 全國人口成長 +7%' },
    { id: 'bj06', name: '兵聖遺風', cat: 'military', rarity: 'rare', academyOnly: true, school: '兵家', appliesTo: ['general'],  eff: { atkPct: 0.13, defPct: 0.11, xpPct: 0.10 }, desc: '【兵家】野戰攻 +13% · 防 +11% · 經驗 +10%' },
    { id: 'bj07', name: '用兵如神', cat: 'military', rarity: 'rare', academyOnly: true, school: '兵家', appliesTo: ['general'],  eff: { marchPct: 0.14, upkeepPct: -0.12, atkPct: 0.08 }, desc: '【兵家】行軍 +14% · 耗糧 -12% · 攻 +8%' },
    { id: 'bj08', name: '縱橫兼行', cat: 'debate',   rarity: 'rare', academyOnly: true, school: '縱橫家', appliesTo: ['envoy'],  eff: { tradePct: 0.14, spyPct: 0.14, dualTradeSpy: 1 }, desc: '【縱橫家】通商／糴糧 +14% · 諜報 +14% · 駐外自動通商、糴糧、諜報三策並行' },
    { id: 'bj09', name: '朝饗雄辯', cat: 'debate',   rarity: 'rare', academyOnly: true, school: '名家', appliesTo: ['envoy'],    eff: { summitScore: 4.5, treatyCostPct: -0.10 }, desc: '【名家】朝饗陳詞 +4.5 · 議約省金 10%' },
    { id: 'bj10', name: '觀象授時', cat: 'national', rarity: 'rare', academyOnly: true, school: '陰陽家', appliesTo: ['any'],    eff: { natGrainPct: 0.07, natGoldPct: 0.05 }, desc: '【陰陽家】全國產糧 +7% · 全國稅收 +5%' },

    // --- 6. 負面脾性 (28: 18 小疵 minor + 10 大癖 major) — 僅於對應職位發作 ---
    { id: 'fl01', name: '好酒誤事', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['general'],  eff: { marchPct: -0.06 }, desc: '將領：行軍速度 -6%' },
    { id: 'fl02', name: '紙上談兵', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['general'],  eff: { atkPct: -0.05 }, desc: '將領：野戰攻擊 -5%' },
    { id: 'fl03', name: '剛愎自用', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['envoy'],    eff: { treatyCostPct: 0.06 }, desc: '使節：議約金錢 +6%' },
    { id: 'fl04', name: '口拙木訥', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['envoy'],    eff: { summitScore: -2.0 }, desc: '使節：朝饗評分 -2' },
    { id: 'fl05', name: '優柔寡斷', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { cityBuildPct: -0.07 }, desc: '城主：本城建造速度 -7%' },
    { id: 'fl06', name: '一毛不拔', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['envoy'],    eff: { tradePct: -0.06 }, desc: '使節：通商與糴糧收益 -6%' },
    { id: 'fl07', name: '苛政猛虎', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['governor'], eff: { cityPopRatePct: -0.08 }, desc: '城主：本城人口成長 -8%' },
    { id: 'fl08', name: '好大喜功', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['general'],  eff: { upkeepPct: 0.07 }, desc: '將領：軍團耗糧 +7%' },
    { id: 'fl09', name: '膽小怕事', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['general'],  eff: { defPct: -0.05 }, desc: '將領：野戰防禦 -5%' },
    { id: 'fl10', name: '不善理財', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { cityGoldPct: -0.06 }, desc: '城主：本城稅收 -6%' },
    { id: 'fl11', name: '疏於農務', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { cityGrainPct: -0.06 }, desc: '城主：本城產糧 -6%' },
    { id: 'fl12', name: '畏妻如虎', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['envoy'],    eff: { envoySpdPct: -0.07 }, desc: '使節：出使行速 -7%' },
    { id: 'fl13', name: '高枕無憂', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { cityDefPct: -0.07 }, desc: '城主：本城城垣 -7%' },
    { id: 'fl14', name: '藏私匿報', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['envoy'],    eff: { spyPct: -0.07 }, desc: '使節：諜報進度 -7%' },
    { id: 'fl15', name: '奢靡成性', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['any'],      eff: { natGoldPct: -0.03 }, desc: '任職：全國稅收 -3%' },
    { id: 'fl16', name: '眼高手低', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { cityBuildPct: -0.05, cityGoldPct: -0.03 }, desc: '城主：建造 -5% · 稅收 -3%' },
    { id: 'fl17', name: '治軍鬆懈', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['general'],  eff: { xpPct: -0.07 }, desc: '將領：軍團經驗 -7%' },
    { id: 'fl18', name: '倉廩疏漏', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { cityGranaryPct: -0.07 }, desc: '城主：城糧上限 -7%' },
    { id: 'fl19', name: '多疑猜忌', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['governor'], eff: { recruitPct: -0.06 }, desc: '城主：本城徵補 -6%' },
    { id: 'fl20', name: '言多必失', cat: 'flaw', rarity: 'common', flawTier: 'minor', appliesTo: ['envoy'],    eff: { summitScore: -1.5, spyPct: -0.04 }, desc: '使節：朝饗 -1.5 · 諜報 -4%' },
    { id: 'fl21', name: '貪墨成癖', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['governor'], eff: { cityGoldPct: -0.09, cityGrainPct: -0.04 }, desc: '城主：稅收 -9% · 產糧 -4%' },
    { id: 'fl22', name: '輕敵冒進', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['general'],  eff: { defPct: -0.08, upkeepPct: 0.05 }, desc: '將領：防禦 -8% · 耗糧 +5%' },
    { id: 'fl23', name: '畏戰逡巡', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['general'],  eff: { atkPct: -0.07, marchPct: -0.06 }, desc: '將領：攻擊 -7% · 行軍 -6%' },
    { id: 'fl24', name: '傲慢無禮', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['envoy'],    eff: { summitScore: -2.5, treatyCostPct: 0.07 }, desc: '使節：朝饗 -2.5 · 議約費 +7%' },
    { id: 'fl25', name: '橫徵暴斂', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['governor'], eff: { cityPopRatePct: -0.09, cityPopCapPct: -0.05 }, desc: '城主：人口成長 -9% · 上限 -5%' },
    { id: 'fl26', name: '鋪張浪費', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['any'],      eff: { natGrainPct: -0.03 }, desc: '任職：全國產糧 -3%' },
    { id: 'fl27', name: '喜怒無常', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['general'],  eff: { xpPct: -0.09, defPct: -0.04 }, desc: '將領：經驗 -9% · 防禦 -4%' },
    { id: 'fl28', name: '疏漏機密', cat: 'flaw', rarity: 'common', flawTier: 'major', appliesTo: ['envoy'],    eff: { spyPct: -0.10, tradePct: -0.04 }, desc: '使節：諜報 -10% · 通商／糴糧 -4%' },

    // --- 7. 彩蛋專屬詞條 (1) ---
    { id: 'ee_monkey', name: '沐猴而冠', cat: 'debate', rarity: 'fine', easterEggOnly: true, appliesTo: ['envoy'], eff: { summitScore: 2.5, treatyCostPct: -0.06 }, desc: '使節：朝饗陳詞 +2.5 · 議約省金 6%（雖衣冠楚楚，終難掩山林野趣）' }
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

  /* Unified Trait Grammar: Color + Prefix ALWAYS by actual appliesTo */
  function getTraitDisplayMeta(tr) {
    if (!tr) return { prefix: '才', cls: 'trait-govern', color: '#2f7d5b', bg: 'rgba(47,125,91,0.14)', border: 'rgba(47,125,91,0.42)' };
    if (tr.cat === 'flaw') {
      return { prefix: '缺', cls: 'trait-flaw', color: '#7a2020', bg: 'rgba(138,38,30,0.14)', border: 'rgba(138,38,30,0.45)' };
    }
    const ap = tr.appliesTo || [];
    if (ap.includes('any')) {
      return { prefix: '國', cls: 'trait-national', color: '#9c6b14', bg: 'rgba(184,130,36,0.18)', border: 'rgba(184,130,36,0.52)' };
    }
    if (ap.includes('governor')) {
      return { prefix: '城', cls: 'trait-govern', color: '#246b4c', bg: 'rgba(47,125,91,0.14)', border: 'rgba(47,125,91,0.42)' };
    }
    if (ap.includes('general')) {
      return { prefix: '將', cls: 'trait-military', color: '#a8382e', bg: 'rgba(168,56,46,0.14)', border: 'rgba(168,56,46,0.42)' };
    }
    if (ap.includes('envoy')) {
      return { prefix: '使', cls: 'trait-envoy', color: '#2c5b8c', bg: 'rgba(44,102,148,0.14)', border: 'rgba(44,102,148,0.42)' };
    }
    return { prefix: '城', cls: 'trait-govern', color: '#246b4c', bg: 'rgba(47,125,91,0.14)', border: 'rgba(47,125,91,0.42)' };
  }

  /* ==================== TEMPORARY HOBBY / RECENT LIFE SYSTEM ==================== */
  const PET_PREFIXES = ['烏','雪','赤','青','玄','白','蒼','金','鐵','花','小','大','阿','老','墨','霜','疾','錦','玉','飛'];
  const PET_SUFFIXES = ['雲','羽','風','電','狼','虎','福','橘','眉','球','牙','尾','爪','翼','駒','星','霜','靈','呆','圓'];
  function pickUniquePetName(state, rng) {
    const r = rng || Math.random;
    const used = new Set();
    for (const t of ((state && state.talents) || [])) {
      if (t.alive && t.hobby && t.hobby.petName) used.add(t.hobby.petName);
    }
    for (let i = 0; i < 24; i++) {
      const cand = PET_PREFIXES[Math.floor(r() * PET_PREFIXES.length)] + PET_SUFFIXES[Math.floor(r() * PET_SUFFIXES.length)];
      if (!used.has(cand)) return cand;
    }
    return PET_PREFIXES[Math.floor(r() * PET_PREFIXES.length)] + PET_SUFFIXES[Math.floor(r() * PET_SUFFIXES.length)];
  }
  const HOBBY_POOL = [
    { id: 'hb_dog',     name: '豢養愛犬', visual: 'pet_dog',     isPet: true,  eff: { cityPopRatePct: 0.04, defPct: 0.03 }, desc: '近況：愛犬相伴（人口成長 +4% · 野戰防禦 +3%）', gainLog: '偶得忠犬「{pet}」，日夕相隨、寸步不離', endLog: '愛犬「{pet}」年邁歸去，悵然久之' },
    { id: 'hb_cat',     name: '沉迷吸貓', visual: 'pet_cat',     isPet: true,  eff: { cityPopRatePct: 0.05, summitScore: 1.0 }, desc: '近況：案頭養貓（人口成長 +5% · 朝饗 +1）', gainLog: '收留靈貓「{pet}」，批閱公文時常趴於竹簡之上', endLog: '愛貓「{pet}」翻牆出走，另尋新主' },
    { id: 'hb_hawk',    name: '臂鷹走馬', visual: 'pet_hawk',    isPet: true,  nomadWeight: 3, eff: { marchPct: 0.05, spyPct: 0.04 }, desc: '近況：馴養猛禽（行軍 +5% · 諜報 +4%）', gainLog: '馴得俊鷹「{pet}」，常於校場放飛巡天', endLog: '愛鷹「{pet}」振翅入雲，杳然遠去' },
    { id: 'hb_crane',   name: '庭前養鶴', visual: 'pet_crane',   isPet: true,  eff: { summitScore: 2.0, cityBuildPct: 0.04 }, desc: '近況：雅蓄仙鶴（朝饗 +2 · 建造 +4%）', gainLog: '於府邸蓄養丹頂鶴「{pet}」，頗有高士風骨', endLog: '仙鶴「{pet}」隨群南飛，徒留清韻' },
    { id: 'hb_fox',     name: '豢養靈狐', visual: 'pet_fox',     isPet: true,  eff: { spyPct: 0.06, treatyCostPct: -0.04 }, desc: '近況：飼養靈狐（諜報 +6% · 議約省金 4%）', gainLog: '於山野拾得幼狐「{pet}」，機敏異常', endLog: '靈狐「{pet}」羽翼漸豐，重歸山林' },
    { id: 'hb_deer',    name: '林苑養鹿', visual: 'pet_deer',    isPet: true,  eff: { cityGrainPct: 0.04, cityPopCapPct: 0.04 }, desc: '近況：豢養小鹿（產糧 +4% · 人口上限 +4%）', gainLog: '府中圈養斑鹿「{pet}」，見者皆讚祥瑞', endLog: '斑鹿「{pet}」放歸山澤，不再圈養' },
    { id: 'hb_horse',   name: '相馬愛駒', visual: 'pet_horse',   isPet: true,  nomadWeight: 3, eff: { marchPct: 0.05, envoySpdPct: 0.06 }, desc: '近況：親飼駿駒（行軍 +5% · 出使 +6%）', gainLog: '得駿駒「{pet}」，每日親手刷毛餵料', endLog: '駿駒「{pet}」已撥充軍中坐騎' },
    { id: 'hb_goose',   name: '蓄養兇鵝', visual: 'pet_goose',   isPet: true,  eff: { cityDefPct: 0.05, atkPct: 0.03 }, desc: '近況：大白鵝看門（城垣 +5% · 野戰攻擊 +3%）', gainLog: '養了隻脾氣暴躁的大白鵝「{pet}」，連副將都不敢靠近營帳', endLog: '兇鵝「{pet}」追咬巡卒太甚，無奈送往鄉間' },
    { id: 'hb_pig',     name: '迷上相豬', visual: 'pet_pig',     isPet: true,  eff: { cityGrainPct: 0.05, upkeepPct: -0.04 }, desc: '近況：親養肥豬（產糧 +5% · 耗糧 -4%）', gainLog: '近來迷上養肥豬「{pet}」，逢人便誇其體態勻稱', endLog: '愛豬「{pet}」實在太胖走不動，只好留於莊園享福' },
    { id: 'hb_cricket', name: '沉迷鬥蟋', visual: 'quirk_cricket', eff: { cityGoldPct: 0.04, tradePct: 0.05 }, desc: '近況：促織成癖（稅收 +4% · 通商／糴糧 +5%）', gainLog: '近來沉迷鬥蟋蟀，私下常與幕僚開盤小賭', endLog: '常勝蟋蟀敗給書童的草蟲，從此封罐不鬥' },
    { id: 'hb_divine',  name: '逢事必卜', visual: 'quirk_divine', eff: { summitScore: 1.5, defPct: 0.04 }, desc: '近況：龜甲問卜（朝饗 +1.5 · 防禦 +4%）', gainLog: '連午膳吃啥都要炙龜占卜，左右哭笑不得', endLog: '連卜三卦皆不準，終於把龜甲收進箱底' },
    { id: 'hb_foodie',  name: '遍嚐怪菜', visual: 'quirk_foodie', eff: { cityPopRatePct: 0.04, upkeepPct: -0.04 }, desc: '近況：鑽研奇膳（人口成長 +4% · 耗糧 -4%）', gainLog: '迷上研發暗黑料理並強迫部屬試吃，廚師集體請假', endLog: '吃壞肚子臥床三日，發誓乖乖吃清粥小菜' },
    { id: 'hb_rock',    name: '拜石成癡', visual: 'quirk_rock',   eff: { cityBuildPct: 0.05, cityDefPct: 0.04 }, desc: '近況：蒐集奇石（建造 +5% · 城垣 +4%）', gainLog: '偶見怪石便對之行禮稱兄，搬滿整個庭院', endLog: '院子再也塞不下石頭，只好暫歇此癖' },
    { id: 'hb_story',   name: '愛吹牛皮', visual: 'quirk_story',  eff: { treatyCostPct: -0.05, xpPct: 0.05 }, desc: '近況：說書講古（議約省金 5% · 經驗 +5%）', gainLog: '近來迷上拉著賓客說書吹牛，把自己說成戰神轉世', endLog: '同個故事講了三十遍，連親衛都會背了' },
    { id: 'hb_sing',    name: '走調高歌', visual: 'art_sing',     eff: { atkPct: 0.04, summitScore: -0.5 }, desc: '近況：酷愛高歌（野戰攻擊 +4% · 朝饗 -0.5）', gainLog: '近來逢人必高歌一曲，雖五音不全卻自我陶醉', endLog: '連唱三日啞了嗓子，眾人暗自鬆了口氣' },
    { id: 'hb_stargaze',name: '夜半數星', visual: 'quirk_stargaze',eff: { spyPct: 0.05, envoySpdPct: 0.04 }, desc: '近況：失眠觀星（諜報 +5% · 出使 +4%）', gainLog: '近來半夜睡不著常爬上屋頂數星星，被巡兵誤認刺客', endLog: '作息終於恢復正常，不再半夜上屋頂' },
    { id: 'hb_surf',    name: '弄潮逐浪', visual: 'sport_surf',   eff: { marchPct: 0.05, envoySpdPct: 0.05 }, desc: '近況：踏板逐浪（行軍 +5% · 出使 +5%）', gainLog: '迷上踩著木板在急流中弄潮逐浪，濕身返府亦樂此不疲', endLog: '水勢轉寒，暫時收起弄潮木板' },
    { id: 'hb_chariot', name: '飆車御馬', visual: 'sport_chariot',nomadWeight: 2, eff: { marchPct: 0.05, atkPct: 0.03 }, desc: '近況：駕車馳騁（行軍 +5% · 攻擊 +3%）', gainLog: '酷愛親駕戰車於郊外疾馳過彎，嚇壞不少路人', endLog: '車軸跑斷兩回後，總算收心慢行' },
    { id: 'hb_read',    name: '手不釋卷', visual: 'art_read',     eff: { cityBuildPct: 0.05, summitScore: 1.5 }, desc: '近況：嗜讀古籍（建造 +5% · 朝饗 +1.5）', gainLog: '近來埋首竹簡古籍，連吃飯都捧著書卷', endLog: '藏書盡數翻遍，暫別書齋' },
    { id: 'hb_qin',     name: '撫琴雅興', visual: 'art_qin',      eff: { summitScore: 2.0, cityPopRatePct: 0.03 }, desc: '近況：清夜撫琴（朝饗 +2 · 人口成長 +3%）', gainLog: '得一張古桐琴，常於月下撫弄自娛', endLog: '琴弦斷裂，興致亦隨之淡去' },
    { id: 'hb_chess',   name: '殘局棋癡', visual: 'art_chess',    eff: { defPct: 0.05, cityDefPct: 0.04 }, desc: '近況：迷戀手談（野戰防禦 +5% · 城垣 +4%）', gainLog: '常微服去巷口找老翁下殘局，輸了便賴著重來', endLog: '終於贏了巷口老翁一盤，心滿意足收手' },
    { id: 'hb_hunt',    name: '射獵馳騁', visual: 'sport_hunt',   nomadWeight: 3, eff: { atkPct: 0.04, xpPct: 0.05 }, desc: '近況：彎弓校獵（攻擊 +4% · 經驗 +5%）', gainLog: '閒暇便攜弓入林校獵，箭法愈發精進', endLog: '政務繁忙，暫收弓矢' },
    { id: 'hb_sword',   name: '聞雞舞劍', visual: 'sport_sword',  eff: { atkPct: 0.04, defPct: 0.03 }, desc: '近況：晨起練劍（攻擊 +4% · 防禦 +3%）', gainLog: '每日天未亮便在院中舞劍，精神抖擻', endLog: '劍法小成，改回尋常操練' },
    { id: 'hb_wine',    name: '好飲佳釀', visual: 'life_wine',    eff: { atkPct: 0.05, cityGoldPct: -0.02 }, desc: '近況：嗜酒豪飲（野戰攻擊 +5% · 本城稅收 -2%）', gainLog: '近來四處搜羅陳年佳釀，常與部屬痛飲達旦', endLog: '大夫勸戒酒傷身，只得暫封酒罈' },
    { id: 'hb_tea',     name: '烹茶煮茗', visual: 'life_tea',     eff: { cityGoldPct: 0.04, treatyCostPct: -0.04 }, desc: '近況：精研茶道（稅收 +4% · 議約省金 4%）', gainLog: '迷上以山泉烹茶會客，席間談笑甚歡', endLog: '好茶喝罄，茶興漸歇' },
    { id: 'hb_flower',  name: '蒔花弄草', visual: 'life_flower',  eff: { cityPopCapPct: 0.04, cityPopRatePct: 0.04 }, desc: '近況：植梅養蘭（人口上限 +4% · 成長 +4%）', gainLog: '於庭院親手蒔花養蘭，怡然自得', endLog: '花期已過，交予園丁照料' }
  ];
  const HOBBY_MAP = {};
  for (const h of HOBBY_POOL) HOBBY_MAP[h.id] = h;

  function assignRandomHobby(state, talent, rng, silent) {
    if (!talent || !talent.alive) return null;
    const r = rng || Math.random;
    const weighted = [];
    for (const h of HOBBY_POOL) {
      if (talent.lastHobbyId && h.id === talent.lastHobbyId) continue;
      const w = (talent.culture === 'nomad' && h.nomadWeight) ? h.nomadWeight : 1;
      for (let i = 0; i < w; i++) weighted.push(h);
    }
    const pick = weighted.length ? weighted[Math.floor(r() * weighted.length)] : HOBBY_POOL[0];
    const petSeed = Math.floor(r() * 899999 + 100000);
    const petName = pick.isPet ? pickUniquePetName(state, r) : null;
    const durDays = 180 + Math.floor(r() * 541);
    talent.lastHobbyId = pick.id;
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

  function getRankMeta(rankIdx, isBarbarian) {
    if (LGZ.getSubjectRankMeta) return LGZ.getSubjectRankMeta(rankIdx, isBarbarian);
    const arr = LGZ.SUBJECT_RANKS || [
      { idx: 0, key: 'li', name: '隸', title: '隸臣', salary: 6, retainerSalary: 3, hireCost: 16, govPct: -0.02, genPct: -0.02, envPct: -0.02, summitFlat: -0.5, bg: 'rgba(120,106,86,0.14)', col: '#5c5244', border: 'rgba(120,106,86,0.34)' },
      { idx: 1, key: 'shu', name: '庶', title: '庶士', salary: 9, retainerSalary: 5, hireCost: 24, govPct: 0, genPct: 0, envPct: 0, summitFlat: 0, bg: 'rgba(63,115,72,0.14)', col: '#2e5936', border: 'rgba(63,115,72,0.34)' },
      { idx: 2, key: 'shi', name: '士', title: '士', salary: 12, retainerSalary: 7, hireCost: 36, govPct: 0.02, genPct: 0.01, envPct: 0.02, summitFlat: 0.5, bg: 'rgba(43,108,133,0.14)', col: '#1f4e63', border: 'rgba(43,108,133,0.35)' },
      { idx: 3, key: 'dafu', name: '大夫', title: '大夫', salary: 18, retainerSalary: 11, hireCost: 60, govPct: 0.05, genPct: 0.03, envPct: 0.05, summitFlat: 1.5, bg: 'rgba(181,128,36,0.18)', col: '#7a5210', border: 'rgba(181,128,36,0.45)' },
      { idx: 4, key: 'qing', name: '卿', title: '卿相', salary: 26, retainerSalary: 16, hireCost: 90, govPct: 0.08, genPct: 0.05, envPct: 0.08, summitFlat: 2.5, bg: 'rgba(168,56,46,0.16)', col: '#8a261e', border: 'rgba(168,56,46,0.42)' }
    ];
    const i = Math.max(0, Math.min(arr.length - 1, (rankIdx === undefined || rankIdx === null) ? 2 : rankIdx));
    return arr[i];
  }

  function getRankMetaForNation(state, rankIdx, nationId) {
    const nat = (state && state.nations && nationId >= 0) ? state.nations[nationId] : null;
    const isBarb = !!(nat && (nat.nomadic || nat.isBarbarian));
    return getRankMeta(rankIdx, isBarb);
  }

  function hasRareTrait(talent) {
    return (talent && talent.traits || []).some(tid => {
      const tr = TRAIT_MAP[tid];
      return tr && (tr.rarity === 'rare' || tr.academyOnly || tr.cat === 'national');
    });
  }

  function getRecruitCost(talent) {
    if (!talent) return 36;
    const meta = getRankMeta(talent.rankIdx);
    const hasNat = (talent.traits || []).some(tid => TRAIT_MAP[tid] && TRAIT_MAP[tid].cat === 'national');
    const hasAcad = (talent.traits || []).some(tid => TRAIT_MAP[tid] && TRAIT_MAP[tid].academyOnly);
    let cost = (meta.hireCost || 36) + (hasNat ? 18 : 0) + (hasAcad ? 14 : 0);
    if (talent.role === 'idle' && (talent.idleYears || 0) >= 3) {
      cost = Math.max(10, Math.round(cost * 0.70)); // 鬱鬱久居 30% discount
    }
    return cost;
  }

  function canRecruitTalent(state, nationId, talent) {
    if (!talent || !talent.alive || talent.role !== 'idle') return { ok: false, reason: '非在野狀態' };
    if (talent.isExileMonarch && talent.exileKillerNationId === nationId) {
      return { ok: false, reason: '亡國血仇，拒不仕敵' };
    }
    return { ok: true };
  }

  function getCurrentYear(state) {
    const daySec = LGZ.DAY_SEC || (150 / 90);
    const elapsedYears = Math.floor(Math.floor((state.elapsedSec || 0) / daySec) / 360);
    return (state.baseYear || 400) + elapsedYears;
  }

  function getTalentAge(state, t) {
    if (!t) return 28;
    const curYr = getCurrentYear(state);
    if (t.birthYear === undefined || t.birthYear === null) return 28;
    return Math.max(16, curYr - t.birthYear);
  }

  function getAgeTier(state, t) {
    const age = getTalentAge(state, t);
    if (age < 30) return { key: 'young', label: '弱冠', isElder: false, age };
    if (age < 45) return { key: 'prime', label: '壯年', isElder: false, age };
    if (age < 58) return { key: 'mature', label: '知命', isElder: false, age };
    return { key: 'elder', label: '垂暮', isElder: true, age };
  }

  function initLifespanFields(state, t, rng, ageMin, ageMax) {
    const r = rng || Math.random;
    const curYr = getCurrentYear(state);
    const initAge = ageMin + Math.floor(r() * Math.max(1, ageMax - ageMin + 1));
    t.birthYear = curYr - initAge;
    t.age = initAge;
    t.retireAge = Math.max(initAge + 4, 60 + Math.floor(r() * 9)); // guard: >= initAge + 4
    t.deathAge = Math.max(initAge + 5, t.retireAge + 2, 66 + Math.floor(r() * 17)); // guard: >= initAge + 5
    t.suddenDeathAge = (r() < 0.10) ? Math.max(initAge + 3, 42 + Math.floor(r() * 18)) : null; // guard: >= initAge + 3
    t.deathCause = r() < 0.5 ? 'illness' : 'exhaustion';
  }

  function getRenownThreshold(t) {
    const r = (t && t.rankIdx !== undefined && t.rankIdx !== null) ? t.rankIdx : 2;
    if (r === 0) return 20;
    if (r === 1) return 35;
    if (r === 2) return 55;
    if (r === 3) return 85;
    return 70;
  }

  function getDismissRepCost(t) {
    const r = (t && t.rankIdx !== undefined && t.rankIdx !== null) ? t.rankIdx : 2;
    return [1, 2, 4, 7, 12][Math.max(0, Math.min(4, r))];
  }

  function getRetirementPension(t) {
    const r = (t && t.rankIdx !== undefined && t.rankIdx !== null) ? t.rankIdx : 2;
    return [20, 35, 55, 95, 150][Math.max(0, Math.min(4, r))];
  }

  function resetTalentMood(t) {
    if (!t) return;
    t.resentment = 0;
    t.pendingReward = false;
    t.devotionRem = 0;
    t.modestCount = 0;
  }

  function getRewardOptions(t, isBarbarian) {
    const r = (t && t.rankIdx !== undefined && t.rankIdx !== null) ? t.rankIdx : 2;
    const nextMeta = r < 4 ? getRankMeta(r + 1, isBarbarian) : null;
    if (r <= 1) {
      return {
        mustPromote: true,
        canPromote: true,
        nextRankName: nextMeta ? nextMeta.name : (isBarbarian ? '勇士' : '士'),
        nextSalary: nextMeta ? nextMeta.salary : 12,
        generous: null, modest: null
      };
    }
    const genGold = r === 2 ? 40 : (r === 3 ? 65 : 90);
    const genGrain = r === 2 ? 50 : (r === 3 ? 80 : 110);
    return {
      mustPromote: false,
      canPromote: r < 4,
      nextRankName: nextMeta ? nextMeta.name : null,
      nextSalary: nextMeta ? nextMeta.salary : null,
      generous: { gold: genGold, grain: genGrain },
      modest: { gold: Math.round(genGold * 0.45), grain: Math.round(genGrain * 0.45) }
    };
  }

  function resolveReward(state, talentId, choice, onEvent) {
    const t = getTalentById(state, talentId);
    if (!t || !t.alive || t.role === 'monarch' || t.role === 'idle' || t.nationId < 0) return false;
    const nat = state.nations[t.nationId];
    if (!nat || nat.eliminated) return false;
    const isBarb = !!(nat.nomadic || nat.isBarbarian);
    const thr = getRenownThreshold(t);
    const opts = getRewardOptions(t, isBarb);
    t.renown = Math.max(0, Math.round(((t.renown || 0) - thr) * 10) / 10);
    t.pendingReward = false;

    if (choice === 'promote' && (opts.mustPromote || opts.canPromote)) {
      t.rankIdx = Math.min(4, (t.rankIdx ?? 2) + 1);
      t.resentment = 0;
      t.devotionRem = 180;
      t.modestCount = 0;
      const newMeta = getRankMeta(t.rankIdx, isBarb);
      addTalentLog(state, t, `論功行賞，蒙君拔擢晉位「${newMeta.name}」，感激歸心（180日）`);
      if (onEvent && t.nationId === state.playerNationId) {
        onEvent({ title: `拔擢「${t.name}」晉位「${newMeta.name}」（月俸 ${getTalentSalary(t)} 金 · 歸心 180 日）`, severity: 'world', nodeId: nat.capitalId, nationId: t.nationId });
      }
      return true;
    }
    if (choice === 'generous' && opts.generous) {
      const actualGrain = Math.min(Math.max(0, Math.floor(nat.grain || 0)), opts.generous.grain);
      nat.gold = Math.max(-9999, (nat.gold || 0) - opts.generous.gold);
      nat.grain = Math.max(0, (nat.grain || 0) - actualGrain);
      t.resentment = 0;
      t.devotionRem = 180;
      t.modestCount = 0;
      const grainTxt = actualGrain > 0 ? `·${actualGrain}糧` : '';
      addTalentLog(state, t, `蒙君厚賞${actualGrain > 0 ? '金糧' : '黃金'}（${opts.generous.gold}金${grainTxt}），感激涕零、忠心歸附（180日）`);
      if (onEvent && t.nationId === state.playerNationId) {
        onEvent({ title: `厚賞「${t.name}」${opts.generous.gold} 金${actualGrain > 0 ? `、${actualGrain} 糧` : ''}，感念主恩，竭誠效命（180 日）`, severity: 'world', nodeId: nat.capitalId, nationId: t.nationId });
      }
      return true;
    }
    if (choice === 'modest' && opts.modest) {
      const actualGrain = Math.min(Math.max(0, Math.floor(nat.grain || 0)), opts.modest.grain);
      nat.gold = Math.max(-9999, (nat.gold || 0) - opts.modest.gold);
      nat.grain = Math.max(0, (nat.grain || 0) - actualGrain);
      t.modestCount = (t.modestCount || 0) + 1;
      if (t.modestCount >= 2) {
        t.resentment = Math.min(2, (t.resentment || 0) + 1);
        t.devotionRem = 0;
        t.modestCount = 0;
        addTalentLog(state, t, `屢獲薄賞，心中頗生怨懟`);
      } else {
        const grainTxt = actualGrain > 0 ? `·${actualGrain}糧` : '';
        addTalentLog(state, t, `獲薄賞${actualGrain > 0 ? '金糧' : '黃金'}（${opts.modest.gold}金${grainTxt}），聊以慰藉`);
      }
      return true;
    }
    // 'stingy' (吝賞不封)
    t.resentment = Math.min(2, (t.resentment || 0) + 1);
    t.devotionRem = 0;
    addTalentLog(state, t, '有功未賞，心生怨懟、意氣漸消');
    if (onEvent && t.nationId === state.playerNationId) {
      onEvent({ title: `吝賞「${t.name}」，其心生怨懟，任事漸怠`, severity: 'important', nodeId: nat.capitalId, nationId: t.nationId });
    }
    return true;
  }

  function addRenown(state, talent, delta) {
    if (!talent || !talent.alive || talent.role === 'monarch' || talent.role === 'idle') return;
    let d = delta || 0;
    if (d > 0 && getTalentAge(state, talent) >= 50) d *= 1.25;
    talent.renown = Math.max(0, Math.round(((talent.renown || 0) + d) * 10) / 10);
    if (talent.nationId >= 0 && !talent.pendingReward && talent.renown >= getRenownThreshold(talent)) {
      talent.pendingReward = true;
    }
  }

  function syncIds(state) {
    for (const t of (state.talents || [])) {
      if (t.id >= nextTalentId) nextTalentId = t.id + 1;
      if (t.homeNodeId === undefined || t.homeNodeId === null) {
        const nd = state.nodes && state.nodes[t.nodeId];
        t.homeNodeId = (nd && nd.level > 0) ? nd.id : pickRandomCityNodeId(state);
      }
      if (!t.culture) t.culture = 'huaxia';
      if (!t.gender) t.gender = 'M';
      if (t.role === 'monarch') {
        t.rankIdx = null;
      } else if (t.rankIdx === undefined || t.rankIdx === null) {
        t.rankIdx = 2;
      }
      if (t.renown === undefined || t.renown === null) t.renown = 0;
      if (t.resentment === undefined || t.resentment === null) t.resentment = 0;
      if (t.devotionRem === undefined || t.devotionRem === null) t.devotionRem = 0;
      if (t.pendingReward === undefined) t.pendingReward = false;
      if (t.idleYears === undefined || t.idleYears === null) t.idleYears = 0;
      if (t.idleDays === undefined || t.idleDays === null) t.idleDays = 0;
      if (t.birthYear === undefined || t.birthYear === null) {
        initLifespanFields(state, t, Math.random, t.role === 'idle' ? 20 : 24, t.role === 'idle' ? 32 : 44);
      }
      t.age = getTalentAge(state, t);
      if (t.eerie && !t.isEerie) t.isEerie = true;
      else if (t.isEerie && !t.eerie) t.eerie = true;
      if (t.role === 'idle' && (t.migrateDays === undefined || t.migrateDays === null)) {
        t.migrateDays = 90 + Math.floor(Math.random() * 90);
      }
      if (t.easterEgg === 'time_traveler') state.spawnedTimeTraveler = true;
      if (t.easterEgg && (!t.name || t.name === '無名氏') && LGZ.pickEasterEggName) {
        t.name = LGZ.pickEasterEggName(state, t.easterEgg, Math.random);
      }
    }
    // Self-heal detached envoy talents (e.g. from older saves hit by stale-array replacement bug)
    if (state.envoyRoster) {
      for (const t of (state.talents || [])) {
        if (!t.alive || t.role !== 'envoy' || t.nationId < 0) continue;
        const nat = state.nations && state.nations[t.nationId];
        if (!nat || nat.eliminated) continue;
        if (!state.envoyRoster[t.nationId]) state.envoyRoster[t.nationId] = [];
        const roster = state.envoyRoster[t.nationId];
        const personId = t.roleTargetId || (50000 + t.id);
        const found = roster.some(p => p.id === personId || p.talentId === t.id);
        if (!found) {
          const cap = (LGZ.Diplomacy && LGZ.Diplomacy.getEnvoyCap) ? LGZ.Diplomacy.getEnvoyCap(state, t.nationId) : 1;
          if (roster.length < cap) {
            t.roleTargetId = personId;
            roster.push({
              id: personId,
              talentId: t.id,
              name: t.name,
              seed: t.seed,
              temperament: t.temperament,
              locked: !!t.locked,
              lastPayout: 0,
              totalEarned: 0,
              logs: [`${LGZ.Diplomacy ? LGZ.Diplomacy.getShortDate(state) : '當世'} · 復核使節名錄，候命於都城`]
            });
          } else {
            t.role = 'retainer';
            t.roleTargetId = null;
            t.nodeId = nat.capitalId;
          }
        }
      }
    }
  }

  function rollThreeTraits(rng, opts) {
    const r = rng || Math.random;
    const o = opts || {};
    const allowRare = o.allowRare !== false;
    const fromAcademy = !!o.fromAcademy;
    const picked = [];
    const usedIds = new Set();
    let hasNational = false;
    let hasRare = false;

    if (o.fixedTrait && TRAIT_MAP[o.fixedTrait]) {
      picked.push(o.fixedTrait);
      usedIds.add(o.fixedTrait);
    }

    const filterRarity = (arr) => arr.filter(t => {
      if (t.easterEggOnly) return false;
      if (t.academyOnly && !fromAcademy) return false;
      if (!allowRare && t.rarity === 'rare') return false;
      return true;
    });

    const academyPool = fromAcademy ? TRAITS.filter(t => t.academyOnly) : [];
    const byCat = {
      debate: filterRarity(TRAITS.filter(t => t.cat === 'debate' && !t.academyOnly)),
      military: filterRarity(TRAITS.filter(t => t.cat === 'military' && !t.academyOnly)),
      govern: filterRarity(TRAITS.filter(t => t.cat === 'govern' && !t.academyOnly)),
      national: filterRarity(TRAITS.filter(t => t.cat === 'national' && !t.academyOnly)),
      flawMinor: TRAITS.filter(t => t.cat === 'flaw' && t.flawTier !== 'major'),
      flawMajor: TRAITS.filter(t => t.cat === 'flaw' && t.flawTier === 'major')
    };

    // Academy-spawned scholars have ~24% chance to carry a 諸子百家 trait
    if (fromAcademy && academyPool.length && picked.length < 3 && r() < 0.24) {
      const cand = academyPool[Math.floor(r() * academyPool.length)];
      if (cand && !usedIds.has(cand.id)) {
        usedIds.add(cand.id);
        picked.push(cand.id);
        hasRare = true;
        if (cand.cat === 'national') hasNational = true;
      }
    }

    while (picked.length < 3) {
      let tries = 0;
      while (tries++ < 35) {
        const roll = r();
        let pool;
        if (allowRare && !hasNational && roll < 0.025 && byCat.national.length) {
          pool = byCat.national;
        } else if (roll < 0.145) {
          pool = byCat.flawMinor;
        } else if (roll < 0.205) {
          pool = byCat.flawMajor;
        } else if (roll < 0.42) {
          pool = byCat.debate;
        } else if (roll < 0.72) {
          pool = byCat.military;
        } else {
          pool = byCat.govern;
        }
        if (!pool || !pool.length) pool = byCat.govern;
        // Weight rarity within pool: common 62%, fine 30%, rare 8%
        const rRoll = r();
        let sub = pool;
        if (pool !== byCat.flawMinor && pool !== byCat.flawMajor) {
          const wantRar = (!allowRare || hasRare) ? (rRoll < 0.66 ? 'common' : 'fine') : (rRoll < 0.60 ? 'common' : (rRoll < 0.90 ? 'fine' : 'rare'));
          const filtered = pool.filter(x => x.rarity === wantRar);
          if (filtered.length) sub = filtered;
        }
        const cand = sub[Math.floor(r() * sub.length)];
        if (cand && !usedIds.has(cand.id)) {
          usedIds.add(cand.id);
          picked.push(cand.id);
          if (cand.cat === 'national') hasNational = true;
          if (cand.rarity === 'rare') hasRare = true;
          break;
        }
      }
      if (tries >= 35) break;
    }
    return picked;
  }

  const EASTER_EGG_KEYS = ['lizard', 'yellow_dog', 'patrick', 'cat', 'time_traveler', 'orangutan'];

  function createTalent(state, opts, rng) {
    const r = rng || Math.random;
    const o = opts || {};
    const seed = o.seed || Math.floor(r() * 899999 + 100000);
    const culture = o.culture || 'huaxia';
    const initNodeId = o.nodeId !== undefined ? o.nodeId : 0;
    const initNode = state.nodes && state.nodes[initNodeId];
    const homeNodeId = o.homeNodeId !== undefined
      ? o.homeNodeId
      : ((initNode && initNode.level > 0) ? initNodeId : pickRandomCityNodeId(state, r));
    const role = o.role || 'idle';
    const rankIdx = role === 'monarch'
      ? null
      : (o.rankIdx !== undefined ? o.rankIdx : (role === 'idle' ? (r() < 0.42 ? 1 : 2) : 2));

    // Layer 1: 6 Easter-egg archetypes (~1.08% total, 0.18% each, NON-MONARCH ONLY)
    let easterEgg = o.easterEgg || null;
    if (!easterEgg && role !== 'monarch' && !o.skipEasterEgg && !o.name && r() < 0.0108) {
      const avail = state.spawnedTimeTraveler
        ? EASTER_EGG_KEYS.filter(k => k !== 'time_traveler')
        : EASTER_EGG_KEYS;
      easterEgg = avail[Math.floor(r() * avail.length)];
    }
    if (easterEgg === 'time_traveler') state.spawnedTimeTraveler = true;

    // Layer 2: 5% Female (all roles including monarchs; time_traveler is always M)
    const gender = o.gender || (easterEgg === 'time_traveler' ? 'M' : (r() < 0.05 ? 'F' : 'M'));

    // Name generation
    let name = o.name;
    if (!name) {
      if (easterEgg && LGZ.pickEasterEggName) {
        name = LGZ.pickEasterEggName(state, easterEgg, r);
      } else if (culture === 'nomad' && LGZ.generateBarbarianName) {
        name = LGZ.generateBarbarianName(state, r, gender);
      } else {
        name = LGZ.generatePersonName(state, o.nameRole || 'civil', r, gender);
      }
    }

    // Traits
    const traits = o.traits || rollThreeTraits(r, {
      allowRare: o.allowRare !== false,
      fromAcademy: !!o.fromAcademy,
      fixedTrait: easterEgg === 'orangutan' ? 'ee_monkey' : o.fixedTrait
    });

    // Layer 3: 3% Eerie (mutually exclusive with Easter eggs)
    const eerie = !easterEgg && !!(LGZ.Portraits && LGZ.Portraits.getEerieType && LGZ.Portraits.getEerieType(seed, { gender, easterEgg }) >= 0);

    const t = {
      id: nextTalentId++,
      name,
      seed,
      gender,
      easterEgg,
      eerie,
      isEerie: eerie,
      culture,
      temperament: LGZ.Portraits ? LGZ.Portraits.getTemperament(seed, { gender, easterEgg }) : '溫雅端方',
      traits,
      nationId: o.nationId !== undefined ? o.nationId : -1,
      nodeId: initNodeId,
      homeNodeId,
      role, // 'idle' | 'retainer' | 'monarch' | 'governor' | 'envoy' | 'general'
      rankIdx, // 0:隸 1:庶 2:士 3:大夫 4:卿 (null for monarch)
      renown: o.renown || 0,
      resentment: 0,
      devotionRem: 0,
      pendingReward: false,
      idleYears: 0,
      idleDays: 0,
      migrateDays: role === 'idle' ? (90 + Math.floor(r() * 90)) : 0,
      roleTargetId: o.roleTargetId !== undefined ? o.roleTargetId : null,
      locked: !!o.locked,
      alive: true,
      logs: o.logs ? [...o.logs] : []
    };

    const ageMin = o.ageMin !== undefined ? o.ageMin : (role === 'idle' ? 18 : (role === 'monarch' ? 24 : 22));
    const ageMax = o.ageMax !== undefined ? o.ageMax : (role === 'idle' ? 30 : (role === 'monarch' ? 46 : 42));
    initLifespanFields(state, t, r, ageMin, ageMax);
    if (!state.talents) state.talents = [];
    state.talents.push(t);
    if ((state.elapsedSec || 0) > 0 && !o.skipBioSeed) {
      seedOpeningBiography(state, t, r, false);
    }
    return t;
  }

  function seedOpeningBiography(state, t, rng, includeRoleEntry) {
    if (!t || t._bioSeeded) return;
    t._bioSeeded = true;
    const r = rng || Math.random;
    const dyn = state.royalDynasty || '周';
    const curYr = getCurrentYear(state);
    const bYr = (t.birthYear !== undefined && t.birthYear !== null) ? t.birthYear : (curYr - 28);
    const age = Math.max(16, curYr - bYr);
    const homeNd = t.homeNodeId !== undefined ? state.nodes[t.homeNodeId] : null;
    const homeNm = homeNd ? (LGZ.getDisplayName ? LGZ.getDisplayName(homeNd) : (homeNd.baseName || '故里')) : '故里';
    const isNomad = t.culture === 'nomad';
    const nat = t.nationId >= 0 ? state.nations[t.nationId] : null;
    const isSuzerainMonarch = !!(t.role === 'monarch' && nat && nat.isSuzerain);

    const daySec = LGZ.DAY_SEC || (150 / 90);
    const totalDays = Math.floor((state.elapsedSec || 0) / daySec);
    const curSeasonIdx = Math.floor((totalDays % 360) / 90);
    const sNames = ['春', '夏', '秋', '冬'];
    const pickSeasonIdx = (yr, txt) => {
      let sIdx = Math.floor(r() * 4);
      if (txt) {
        if (/秋獵|霜降/.test(txt)) sIdx = 2;
        else if (/風雪/.test(txt)) sIdx = 3;
      }
      if (yr >= curYr) sIdx = Math.min(sIdx, curSeasonIdx);
      return sIdx;
    };
    const pushEntry = (yr, txt) => {
      const sIdx = pickSeasonIdx(yr, txt);
      entries.push({ yr, sIdx, text: `${dyn}${yr}年${sNames[sIdx]} · ${txt}` });
    };

    const entries = [];
    let originTxt;
    if (t.easterEgg === 'orangutan') {
      originTxt = '生於深山密林，忽一日整衣戴冠入城，舉止儼然如士大夫';
    } else if (t.easterEgg === 'time_traveler') {
      originTxt = '身著玄色圓領短衫，自稱來自二千餘年後之海島，談吐皆異世奇聞';
    } else if (t.easterEgg === 'patrick') {
      originTxt = '生於海濱礁石之下，平日頗為憨直，尤嗜食薄切炙薯';
    } else if (t.easterEgg === 'lizard') {
      originTxt = '生於大澤蘆葦深處，目似金琥珀、鱗紋隱現，見者皆異之';
    } else if (t.easterEgg === 'yellow_dog') {
      originTxt = '本為市井忠犬化形，性情溫厚忠誠，逢人輒搖尾致意';
    } else if (t.easterEgg === 'cat') {
      originTxt = '生於高門琉璃瓦上，步履無聲、神情倨傲，唯見魚鮮方肯展顏';
    } else if (isNomad) {
      const bTitle = (nat && LGZ.getBarbarianRulerTitle) ? LGZ.getBarbarianRulerTitle(nat.name) : '大酋';
      originTxt = t.role === 'monarch' ? `生於部落王帳，乃${bTitle}嫡脈，幼習騎射` : '生於邊疆部族，自幼隨眾逐水草而居';
    } else if (isSuzerainMonarch) {
      originTxt = `誕於王畿${homeNm}明堂之側，乃天子宗室嫡裔，幼承九鼎禮樂之訓`;
    } else if (t.role === 'monarch') {
      originTxt = `生於${homeNm}公室，幼承禮樂與治國之訓`;
    } else {
      const originByRank = [
        `生於${homeNm}，出身微賤寒門，然志氣不凡`,
        `生於${homeNm}，寒門庶族出身，勤耕苦讀`,
        `生於${homeNm}，士族子弟，少習六藝詩書`,
        `生於${homeNm}，大夫世家出身，素諳朝儀`,
        `生於${homeNm}，卿族名門之後，聲望素著`
      ];
      originTxt = originByRank[Math.max(0, Math.min(4, t.rankIdx !== null && t.rankIdx !== undefined ? t.rankIdx : 2))];
    }
    pushEntry(bYr, originTxt);

    const pickF = (arr) => arr[Math.floor(r() * arr.length)];
    const mkBio = (cat) => {
      if (isSuzerainMonarch) {
        return pickF([
          `親主${homeNm}郊祀大典，頒行天下曆朔，四方諸侯遣使奉貢`,
          `於辟雍講論禮法，重修宗廟九鼎儀軌，王室威儀稍振`,
          `遣王卿巡行四岳，冊封諸侯世子，重申會盟舊約`,
          `於明堂召見方伯，裁定諸侯疆界之爭，天下咸稱共主之度`
        ]);
      }
      if (isNomad) {
        const w = pickF(['秋獵之際', '霜降南牧時', '大漠風雪中', '部落盟會上']);
        const a = pickF(['挽強弓射落飛鷹', '率輕騎夜襲敵營', '孤騎探察邊關虛實', '徒手馴服烈馬', '於比武奪魁']);
        const o = pickF(['名動諸部', '眾酋皆服其勇', '獲授先鋒之譽', '部眾爭相歸附']);
        return `${w}，${a}，${o}`;
      }
      if (cat === 'mil') {
        const w = pickF(['弱冠之年', '值歲饑盜起', '戍守邊隘時', '鄉里演武之際']);
        const a = pickF([`於${homeNm}外山隘擊退流寇`, '潛心研讀古兵法、演練車徒陣式', '護送商旅過險道、以寡敵眾', '率鄉勇結塢自保、秋毫無犯', '校場比試連勝數將']);
        const o = pickF(['初顯將才', '義聲聞於鄰邑', '鄉勇多願從之', '時人皆稱其沈勇']);
        return `${w}，${a}，${o}`;
      }
      if (cat === 'civ') {
        const w = pickF(['年少佐政', '歲遇旱澇之際', '居鄉理務時', '負笈歸里後']);
        const a = pickF([`助修${homeNm}陂塘溝渠`, '遍訪列國農桑市集、著論平糶之策', '清查鄉邑田畝帳冊、杜絕私匿', '於里社講論禮法德政', '賑濟流民、勸課農桑']);
        const o = pickF(['歲收大豐，鄉里稱賢', '清廉明察，吏民不敢欺', '戶口漸增，鄰邑皆效之', '門下遊學之士日眾']);
        return `${w}，${a}，${o}`;
      }
      const w = pickF(['遊學列國時', '列國會盟之際', '客居鄰邦期間', '市井交游之餘']);
      const a = pickF(['善辨縱橫利害、條分縷析', '代鄉賢赴鄰邦說和爭端', '廣交四方商旅與門客、洞悉朝堂虛實', '於酒席間從容應對諸侯使臣', '評點天下形勢、切中時弊']);
      const o = pickF(['頗受名士器重', '一言息兵，聲名漸起', '時人許為良使之才', '賓客皆折服其辭令']);
      return `${w}，${a}，${o}`;
    };
    const milPool = [mkBio('mil'), mkBio('mil'), mkBio('mil')];
    const civPool = [mkBio('civ'), mkBio('civ'), mkBio('civ')];
    const dipPool = [mkBio('dip'), mkBio('dip'), mkBio('dip')];

    const traitObjs = (t.traits || []).map(id => TRAIT_MAP[id]).filter(Boolean);
    const hasMil = traitObjs.some(tr => tr.appliesTo && tr.appliesTo.includes('general'));
    const hasCiv = traitObjs.some(tr => tr.appliesTo && tr.appliesTo.includes('governor'));
    const hasDip = traitObjs.some(tr => tr.appliesTo && tr.appliesTo.includes('envoy'));

    const pools = [];
    if (hasMil) pools.push(milPool);
    if (hasCiv) pools.push(civPool);
    if (hasDip) pools.push(dipPool);
    if (!pools.length) pools.push(civPool, milPool, dipPool);

    // Age-scaled biography count: <25 -> 1, 25..39 -> 2, 40+ -> 3
    const expCount = age >= 40 ? 3 : (age >= 25 ? 2 : 1);
    const minExpYr = bYr + 17;
    const maxExpYr = Math.max(minExpYr, curYr - 1);
    const usedTexts = new Set();
    for (let k = 0; k < expCount; k++) {
      if (maxExpYr < minExpYr) break;
      const span = Math.max(1, maxExpYr - minExpYr);
      const frac = (k + 0.5) / expCount;
      const yr = Math.min(maxExpYr, Math.max(minExpYr, Math.round(minExpYr + span * frac + (r() - 0.5) * 3)));
      const chosenPool = pools[k % pools.length];
      let txt = chosenPool[Math.floor(r() * chosenPool.length)];
      if (usedTexts.has(txt)) txt = dipPool[Math.floor(r() * dipPool.length)];
      usedTexts.add(txt);
      pushEntry(yr, txt);
    }

    if (t.hobby && age >= 24 && r() < 0.55) {
      const hYr = Math.min(curYr, Math.max(bYr + 19, curYr - 1 - Math.floor(r() * 3)));
      pushEntry(hYr, `閒暇頗好「${t.hobby.name}」，時人皆以為雅趣`);
    }

    if (includeRoleEntry && t.role !== 'idle') {
      const appMin = Math.min(curYr, bYr + 18);
      const appYr = Math.max(appMin, curYr - Math.floor(r() * 4));
      if (t.role === 'monarch' && nat) {
        const reignYr = (nat.monarch && nat.monarch.reignStartYear) ? nat.monarch.reignStartYear : Math.max(appMin, curYr - 1 - Math.floor(r() * 6));
        const mTitle = nat.isSuzerain ? '天子' : ((nat.nomadic || nat.isBarbarian) ? (LGZ.getBarbarianRulerTitle ? LGZ.getBarbarianRulerTitle(nat.name) : '大酋') : `${nat.name}君`);
        pushEntry(reignYr, `嗣立為${mTitle}，總攬國政`);
      } else if (t.role === 'governor') {
        const gNd = t.roleTargetId !== null ? state.nodes[t.roleTargetId] : state.nodes[t.nodeId];
        const gNm = gNd ? (LGZ.getDisplayName ? LGZ.getDisplayName(gNd) : gNd.baseName) : '城邑';
        pushEntry(appYr, `受命出任「${gNm}」城主，總理民政賦稅`);
      } else if (t.role === 'general') {
        const gLeg = (state.legions || []).find(l => !l.disbanded && (l.id === t.roleTargetId || l.generalId === t.id));
        const lNm = gLeg ? gLeg.name : '本國軍團';
        pushEntry(appYr, `拜受將印，統領「${lNm}」`);
      } else if (t.role === 'envoy') {
        pushEntry(appYr, '受命為邦交使節，候命於都城');
      } else if (t.role === 'retainer') {
        pushEntry(appYr, '應召入朝，列席國都門客');
      }
    }

    entries.sort((a, b) => (b.yr - a.yr) || (b.sIdx - a.sIdx));
    const seededLogs = entries.map(e => e.text);
    const keepExisting = includeRoleEntry
      ? (t.logs || []).filter(lg => !seededLogs.includes(lg) && !/拜受.*城主之印|領兵符出任|拜受符節出任外交使節|親理.*城政/.test(lg))
      : (t.logs || []).filter(lg => !seededLogs.includes(lg));
    t.logs = [...keepExisting, ...seededLogs];
  }

  function isTraitActiveForRole(trait, role, isMonarchGoverning, isMonarchGeneral) {
    if (!trait || !role || role === 'idle' || role === 'retainer') return false;
    if (trait.appliesTo.includes('any')) return true;
    if (role === 'monarch') {
      if (isMonarchGoverning && trait.appliesTo.includes('governor')) return true;
      if (isMonarchGeneral && trait.appliesTo.includes('general')) return true;
      return false;
    }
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

  function getMonarchGovernedCity(state, talent) {
    if (!talent || !talent.alive || talent.role !== 'monarch' || !state.nodes) return null;
    return state.nodes.find(n => n.level > 0 && n.ownerId === talent.nationId && n.governorId === talent.id) || null;
  }

  function getMonarchCommandLegion(state, talent) {
    if (!talent || !talent.alive || talent.role !== 'monarch' || !state.legions) return null;
    return state.legions.find(l => !l.disbanded && l.nationId === talent.nationId && l.generalId === talent.id) || null;
  }

  function getCityGovernor(state, nodeId) {
    const n = state.nodes[nodeId];
    if (!n || n.level <= 0 || n.ownerId === -1) return null;
    if (n.governorId) {
      const gov = getTalentById(state, n.governorId);
      if (gov && gov.alive) return gov;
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
    for (const l of state.legions) {
      if (!l.disbanded && l.nationId === nationId && l.targetNodeId === null && l.mobilizeRem <= 0) {
        const nd = state.nodes[l.nodeId];
        if (nd && nd.level < 0) visibleNodes.add(nd.id);
      }
    }
    return state.talents.filter(t => t.alive && t.role === 'idle' && visibleNodes.has(t.nodeId));
  }

  function getCourtTalents(state, nationId) {
    if (!state.talents) return [];
    const roleOrder = { monarch: 0, governor: 1, general: 2, envoy: 3, retainer: 4 };
    return state.talents
      .filter(t => t.alive && t.nationId === nationId && t.role !== 'idle')
      .sort((a, b) => {
        const ra = roleOrder[a.role] !== undefined ? roleOrder[a.role] : 9;
        const rb = roleOrder[b.role] !== undefined ? roleOrder[b.role] : 9;
        if (ra !== rb) return ra - rb;
        return (b.rankIdx ?? 2) - (a.rankIdx ?? 2);
      });
  }

  function getCourtRetainers(state, nationId) {
    if (!state.talents) return [];
    return state.talents.filter(t => t.alive && t.nationId === nationId && t.role === 'retainer');
  }

  function getTalentSalary(talent) {
    if (!talent || !talent.alive || talent.role === 'idle' || talent.role === 'monarch') return 0;
    const meta = getRankMeta(talent.rankIdx);
    const hasNat = (talent.traits || []).some(tid => TRAIT_MAP[tid] && TRAIT_MAP[tid].cat === 'national');
    if (talent.role === 'retainer') {
      return (meta.retainerSalary || 5) + (hasNat ? 4 : 0);
    }
    return (meta.salary || 12) + (hasNat ? 6 : 0);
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

  function getMoodState(talent) {
    if (!talent) return { key: 'calm', label: '平穩', scale: 1.0, color: '#5c5244', bg: 'rgba(120,106,86,0.12)' };
    if ((talent.resentment || 0) >= 2) return { key: 'deep_resent', label: '深怨', scale: 0.30, color: '#8a261e', bg: 'rgba(168,56,46,0.16)' };
    if ((talent.resentment || 0) === 1) return { key: 'mild_resent', label: '微怨', scale: 0.65, color: '#9c5a18', bg: 'rgba(181,128,36,0.16)' };
    if ((talent.devotionRem || 0) > 0) return { key: 'devoted', label: '歸心', scale: 1.15, color: '#24663c', bg: 'rgba(46,125,74,0.15)' };
    return { key: 'calm', label: '平穩', scale: 1.0, color: '#5c5244', bg: 'rgba(120,106,86,0.12)' };
  }

  function getResentmentScale(talent) {
    return getMoodState(talent).scale;
  }

  function applyTraitEffWithResentment(out, eff, scale, isFlaw) {
    for (const [k, v] of Object.entries(eff)) {
      if (out[k] === undefined) continue;
      if (k === 'dualTradeSpy') { out[k] = v; continue; }
      out[k] += isFlaw ? v : (v * scale);
    }
  }

  /* ==================== EFFECT AGGREGATION (with Asymmetric 5-Rank Prestige Modifiers) ==================== */
  function getNationAuraMods(state, nationId) {
    const out = { natGoldPct: 0, natGrainPct: 0, natXpPct: 0, natRitualRate: 0, natRepRate: 0, natPopRatePct: 0 };
    if (!state.talents) return out;
    for (const t of state.talents) {
      if (!t.alive || t.nationId !== nationId || t.role === 'idle' || t.role === 'retainer') continue;
      const sc = getResentmentScale(t);
      for (const tid of (t.traits || [])) {
        const tr = TRAIT_MAP[tid];
        if (!tr || !tr.appliesTo.includes('any')) continue;
        applyTraitEffWithResentment(out, tr.eff, sc, tr.cat === 'flaw');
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
    const sc = getResentmentScale(gov);
    for (const tid of (gov.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr || !tr.appliesTo.includes('governor')) continue;
      applyTraitEffWithResentment(out, tr.eff, sc, tr.cat === 'flaw');
    }
    if (gov.role !== 'monarch') {
      const rm = getRankMeta(gov.rankIdx);
      const rp = (rm && rm.govPct) || 0;
      out.cityGoldPct += rp;
      out.cityGrainPct += rp;
    }
    applyHobbyEff(out, gov);
    return out;
  }

  function getGeneralMods(state, legion) {
    const out = { atkPct: 0, defPct: 0, marchPct: 0, upkeepPct: 0, xpPct: 0 };
    const gen = getLegionGeneral(state, legion);
    if (!gen) return out;
    const sc = getResentmentScale(gen);
    for (const tid of (gen.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr || !tr.appliesTo.includes('general')) continue;
      applyTraitEffWithResentment(out, tr.eff, sc, tr.cat === 'flaw');
    }
    if (gen.role !== 'monarch') {
      const rm = getRankMeta(gen.rankIdx);
      const rp = (rm && rm.genPct) || 0;
      out.atkPct += rp;
      out.defPct += rp;
    }
    applyHobbyEff(out, gen);
    return out;
  }

  function getEnvoyMods(state, envoy) {
    const out = { tradePct: 0, spyPct: 0, treatyCostPct: 0, summitScore: 0, envoySpdPct: 0, dualTradeSpy: 0 };
    if (!envoy) return out;
    const t = envoy.talentId ? getTalentById(state, envoy.talentId) : getEnvoyTalent(state, envoy.personId);
    if (!t || !t.alive) return out;
    const sc = getResentmentScale(t);
    for (const tid of (t.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr || !tr.appliesTo.includes('envoy')) continue;
      applyTraitEffWithResentment(out, tr.eff, sc, tr.cat === 'flaw');
    }
    if (t.role !== 'monarch') {
      const rm = getRankMeta(t.rankIdx);
      out.tradePct += (rm && rm.envPct) || 0;
      out.spyPct += (rm && rm.envPct) || 0;
      out.summitScore += (rm && rm.summitFlat) || 0;
    }
    applyHobbyEff(out, t);
    return out;
  }

  function scoreTalentForRole(talent, targetRole) {
    let score = 0;
    for (const tid of (talent.traits || [])) {
      const tr = TRAIT_MAP[tid];
      if (!tr) continue;
      if (tr.cat === 'national') score += (tr.rarity === 'rare' ? 8 : 6);
      else if (tr.cat === 'flaw') {
        if (tr.appliesTo.includes('any') || tr.appliesTo.includes(targetRole)) score -= (tr.flawTier === 'major' ? 5 : 3);
      } else if (tr.appliesTo.includes(targetRole)) {
        score += (tr.rarity === 'rare' ? 7 : (tr.rarity === 'fine' ? 5 : 4));
      }
    }
    if (talent.role !== 'monarch') {
      score += ((talent.rankIdx ?? 2) - 1) * 1.2;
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

  function releaseToRetainer(state, talent, silent) {
    if (!talent) return;
    if (talent.role === 'monarch') {
      talent.commandLegionId = null;
      return;
    }
    if (talent.role === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (talent.role === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    } else if (talent.role === 'envoy' && talent.nationId >= 0) {
      const roster = state.envoyRoster && state.envoyRoster[talent.nationId];
      if (roster) state.envoyRoster[talent.nationId] = roster.filter(p => p.id !== talent.roleTargetId && p.talentId !== talent.id);
      for (const ev of [...(state.envoys || [])]) {
        if (ev.personId === talent.roleTargetId || ev.talentId === talent.id) {
          state.caravans = (state.caravans || []).filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
        }
      }
    }
    const nat = talent.nationId >= 0 ? state.nations[talent.nationId] : null;
    if (!nat || nat.eliminated) {
      releaseTalentToIdle(state, talent, talent.nodeId);
      return;
    }
    talent.role = 'retainer';
    talent.roleTargetId = null;
    talent.nodeId = nat.capitalId;
    if (!silent) addTalentLog(state, talent, '卸任印綬，留駐都城為在朝門客');
  }

  function releaseTalentToIdle(state, talent, fallbackNodeId) {
    if (!talent || talent.role === 'monarch') return;
    if (talent.role === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (talent.role === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    } else if (talent.role === 'envoy' && talent.nationId >= 0) {
      const roster = state.envoyRoster && state.envoyRoster[talent.nationId];
      if (roster) state.envoyRoster[talent.nationId] = roster.filter(p => p.id !== talent.roleTargetId && p.talentId !== talent.id);
      for (const ev of [...(state.envoys || [])]) {
        if (ev.personId === talent.roleTargetId || ev.talentId === talent.id) {
          state.caravans = (state.caravans || []).filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
        }
      }
    }
    resetTalentMood(talent);
    talent.role = 'idle';
    talent.roleTargetId = null;
    talent.idleYears = 0;
    talent.idleDays = 0;
    talent.migrateDays = 90 + Math.floor(Math.random() * 90);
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

  function recruitWildTalent(state, nationId, talentId, onEvent) {
    const t = getTalentById(state, talentId);
    const nat = state.nations[nationId];
    if (!t || !t.alive || t.role !== 'idle' || !nat || nat.eliminated) return null;
    const chk = canRecruitTalent(state, nationId, t);
    if (!chk.ok) return null;

    const cost = getRecruitCost(t);
    nat.gold = Math.max(-9999, (nat.gold || 0) - cost);
    resetTalentMood(t);
    t.nationId = nationId;
    t.role = 'retainer';
    t.roleTargetId = null;
    t.nodeId = nat.capitalId;
    t.migrateDays = 0;
    t.idleYears = 0;
    t.idleDays = 0;
    addTalentLog(state, t, `應${nat.name}徵辟，入朝為門客（禮金 ${cost} 金）`);

    // Sheltering a fallen-nation exile monarch grants +3 Reputation!
    if (t.isExileMonarch && t.exileKillerNationId !== nationId && !t._shelterRepGranted) {
      t._shelterRepGranted = true;
      if (LGZ.Diplomacy && LGZ.Diplomacy.adjustReputation) {
        LGZ.Diplomacy.adjustReputation(state, nationId, 3);
      }
      addTalentLog(state, t, `以亡國寓公之身蒙${nat.name}禮遇，天下稱賢`);
      if (onEvent && nationId === state.playerNationId) {
        onEvent({
          title: `禮遇亡國寓公「${t.name}」入朝，天下稱賢（聲譽 +3 · -${cost} 金）`,
          severity: 'world', nodeId: nat.capitalId, nationId
        });
        return { talent: t, cost };
      }
    }

    if (onEvent && nationId === state.playerNationId) {
      const rm = getRankMetaForNation(state, t.rankIdx, nationId);
      onEvent({
        title: `延攬在野賢士「${t.name}」（${rm.name}）入朝為門客（-${cost} 金）`,
        severity: 'world', nodeId: nat.capitalId, nationId
      });
    }
    return { talent: t, cost };
  }

  function promoteCommoner(state, nationId, onEvent, nameRole) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return null;
    const cost = LGZ.COMMONER_PROMOTE_COST || 18;
    nat.gold = Math.max(-9999, (nat.gold || 0) - cost);
    const rankIdx = Math.random() < 0.45 ? 0 : 1; // 隸 or 庶
    const isBarb = !!(nat.nomadic || nat.isBarbarian);
    const culture = isBarb ? (Math.random() < 0.65 ? 'nomad' : 'huaxia') : 'huaxia';
    const fresh = createTalent(state, {
      nationId,
      nodeId: nat.capitalId,
      homeNodeId: nat.capitalId,
      role: 'retainer',
      rankIdx,
      renown: 0,
      culture,
      allowRare: false, // 寒門拔擢 limited to 常才 / 良材
      nameRole: nameRole || 'civil'
    });
    const rm = getRankMeta(rankIdx, isBarb);
    addTalentLog(state, fresh, `出身寒門（${rm.name}），破格拔擢入朝為門客`);
    if (onEvent && nationId === state.playerNationId) {
      onEvent({
        title: `寒門破格拔擢「${fresh.name}」（${rm.name}）入朝為門客（-${cost} 金）`,
        severity: 'world', nodeId: nat.capitalId, nationId
      });
    }
    return { talent: fresh, cost };
  }

  function addTalentLog(state, talent, text) {
    if (!talent) return;
    talent.logs = talent.logs || [];
    const dt = (LGZ.Diplomacy && LGZ.Diplomacy.getShortDate) ? LGZ.Diplomacy.getShortDate(state) : '當世';
    talent.logs.unshift(`${dt} · ${text}`);
    if (talent.logs.length > 16) talent.logs.pop();
  }

  function assignGovernor(state, nationId, nodeId, talentId) {
    const node = state.nodes[nodeId];
    const t = getTalentById(state, talentId);
    if (!node || !t || !t.alive) return false;
    const nat = state.nations[nationId];
    if (node.governorId && node.governorId !== t.id) {
      const old = getTalentById(state, node.governorId);
      if (old) {
        if (old.role === 'monarch') {
          old.roleTargetId = null;
          if (nat && !nat.eliminated) old.nodeId = nat.capitalId;
          addTalentLog(state, old, `卸下${LGZ.getDisplayName(node)}城主兼職，專理朝政`);
        } else {
          releaseToRetainer(state, old);
        }
      }
    }
    if (t.role === 'monarch') {
      const prevCity = getMonarchGovernedCity(state, t);
      if (prevCity && prevCity.id !== nodeId) prevCity.governorId = null;
      t.roleTargetId = nodeId;
      node.governorId = t.id;
      addTalentLog(state, t, `親理${LGZ.getDisplayName(node)}城政`);
      return true;
    }
    if (t.role !== 'retainer' && t.role !== 'idle') releaseToRetainer(state, t, true);
    t.nationId = nationId;
    t.nodeId = nodeId;
    t.role = 'governor';
    t.roleTargetId = nodeId;
    t.idleYears = 0;
    t.idleDays = 0;
    t.migrateDays = 0;
    node.governorId = t.id;
    addTalentLog(state, t, `拜受${LGZ.getDisplayName(node)}城主之印`);
    return true;
  }

  function assignGeneral(state, nationId, legion, talentId) {
    const t = getTalentById(state, talentId);
    if (!legion || !t || !t.alive) return false;
    if (legion.generalId && legion.generalId !== t.id) {
      const old = getTalentById(state, legion.generalId);
      if (old) {
        if (old.role === 'monarch') old.commandLegionId = null;
        else releaseToRetainer(state, old);
      }
    }
    if (t.role === 'monarch') {
      if (t.commandLegionId && t.commandLegionId !== legion.id) {
        const prevLeg = state.legions.find(l => l.id === t.commandLegionId);
        if (prevLeg && prevLeg.generalId === t.id) prevLeg.generalId = null;
      }
      t.commandLegionId = legion.id;
      legion.generalId = t.id;
      addTalentLog(state, t, `御駕親征，親率「${legion.name}」出征`);
      return true;
    }
    if (t.role !== 'retainer' && t.role !== 'idle') releaseToRetainer(state, t, true);
    t.nationId = nationId;
    t.nodeId = legion.nodeId;
    t.role = 'general';
    t.roleTargetId = legion.id;
    t.idleYears = 0;
    t.idleDays = 0;
    t.migrateDays = 0;
    legion.generalId = t.id;
    addTalentLog(state, t, `領兵符出任「${legion.name}」主將`);
    return true;
  }

  function assignEnvoyTalent(state, nationId, talentId) {
    const t = getTalentById(state, talentId);
    const nat = state.nations[nationId];
    if (!t || !t.alive || !nat || (t.role !== 'retainer' && t.role !== 'idle')) return null;
    if (!state.envoyRoster) state.envoyRoster = {};
    if (!state.envoyRoster[nationId]) state.envoyRoster[nationId] = [];
    const personId = 50000 + t.id;
    t.nationId = nationId;
    t.nodeId = nat.capitalId;
    t.role = 'envoy';
    t.roleTargetId = personId;
    t.idleYears = 0;
    t.idleDays = 0;
    t.migrateDays = 0;
    addTalentLog(state, t, '拜受符節出任外交使節');
    const entry = {
      id: personId,
      talentId: t.id,
      name: t.name,
      seed: t.seed,
      temperament: t.temperament,
      locked: false,
      lastPayout: 0,
      totalEarned: 0,
      logs: [`${LGZ.Diplomacy ? LGZ.Diplomacy.getShortDate(state) : '開局'} · 拜受使節之職，候命於都城`]
    };
    state.envoyRoster[nationId] = state.envoyRoster[nationId].filter(p => p.id !== personId && p.talentId !== t.id);
    state.envoyRoster[nationId].push(entry);
    return entry;
  }

  function replaceEnvoyTalent(state, nationId, oldPersonId, newTalentId) {
    const t = getTalentById(state, newTalentId);
    const nat = state.nations[nationId];
    if (!t || !t.alive || !nat || (t.role !== 'retainer' && t.role !== 'idle')) return null;
    if (!state.envoyRoster || !state.envoyRoster[nationId]) return null;
    const deployed = (state.envoys || []).some(e => e.nationId === nationId && e.personId === oldPersonId);
    if (deployed) return null;
    const idx = state.envoyRoster[nationId].findIndex(p => p.id === oldPersonId);
    if (idx < 0) return null;
    const oldEntry = state.envoyRoster[nationId][idx];
    if (oldEntry.talentId) {
      const oldTal = getTalentById(state, oldEntry.talentId);
      if (oldTal && oldTal.alive && oldTal.role !== 'monarch') {
        releaseToRetainer(state, oldTal);
      }
    }
    const personId = 50000 + t.id;
    t.nationId = nationId;
    t.nodeId = nat.capitalId;
    t.role = 'envoy';
    t.roleTargetId = personId;
    t.idleYears = 0;
    t.idleDays = 0;
    t.migrateDays = 0;
    addTalentLog(state, t, '接任外交使節，候命於都城');
    const entry = {
      id: personId,
      talentId: t.id,
      name: t.name,
      seed: t.seed,
      temperament: t.temperament,
      locked: false,
      lastPayout: 0,
      totalEarned: 0,
      logs: [`${LGZ.Diplomacy ? LGZ.Diplomacy.getShortDate(state) : '當世'} · 接任使節之職，候命於都城`]
    };
    // Re-fetch live roster because releaseToRetainer() replaces state.envoyRoster[nationId] via .filter()
    const liveRoster = (state.envoyRoster[nationId] || []).filter(p => p.id !== oldPersonId && p.id !== personId && p.talentId !== t.id);
    liveRoster.splice(Math.min(idx, liveRoster.length), 0, entry);
    state.envoyRoster[nationId] = liveRoster;
    return entry;
  }

  function autoPickBestIdle(state, nationId, targetRole, fallbackNodeId) {
    const retainers = getCourtRetainers(state, nationId);
    if (retainers.length) {
      retainers.sort((a, b) => scoreTalentForRole(b, targetRole) - scoreTalentForRole(a, targetRole));
      return retainers[0];
    }
    const nat = state.nations[nationId];
    const wilds = getVisibleIdleTalents(state, nationId).filter(w => canRecruitTalent(state, nationId, w).ok);
    if (wilds.length && nat && (nat.gold || 0) >= 35) {
      wilds.sort((a, b) => scoreTalentForRole(b, targetRole) - scoreTalentForRole(a, targetRole));
      const best = wilds[0];
      if ((nat.gold || 0) >= getRecruitCost(best) + 15) {
        const res = recruitWildTalent(state, nationId, best.id, null);
        if (res && res.talent) return res.talent;
      }
    }
    const prom = promoteCommoner(state, nationId, null, targetRole === 'general' ? 'general' : 'civil');
    if (prom && prom.talent) return prom.talent;
    const nd = fallbackNodeId !== undefined ? fallbackNodeId : (nat ? nat.capitalId : 0);
    return createTalent(state, { nationId, nodeId: nd, role: 'retainer', rankIdx: 1, nameRole: targetRole === 'general' ? 'general' : 'civil' });
  }

  /* ==================== INITIAL WORLD TALENT POOL ==================== */
  function initWorldTalents(state, rng) {
    const r = rng || Math.random;
    state.talents = [];
    state.spawnedTimeTraveler = false;
    nextTalentId = 1;

    // 1. Convert each nation's Monarch into a Talent (also governing their Capital)
    for (const nat of state.nations) {
      if (!nat.monarch) nat.monarch = LGZ.generateMonarch(nat, r, state.baseYear || 1);
      const isBarb = !!(nat.nomadic || nat.isBarbarian);
      const mt = createTalent(state, {
        name: nat.monarch.name,
        seed: nat.monarch.seed,
        gender: nat.monarch.gender || 'M',
        culture: isBarb ? 'nomad' : 'huaxia',
        nationId: nat.id,
        nodeId: nat.capitalId,
        homeNodeId: nat.capitalId,
        role: 'monarch',
        roleTargetId: nat.capitalId,
        ageMin: nat.isSuzerain ? 44 : 18,
        ageMax: nat.isSuzerain ? 60 : 52,
        locked: true
      }, r);
      nat.monarch.talentId = mt.id;
      const cap = state.nodes[nat.capitalId];
      if (cap && cap.ownerId === nat.id) cap.governorId = mt.id;
    }

    // 2. Seed 2 starting Court Retainers: 1 prime 士 (22-34, rankIdx 2) + 1 veteran 大夫 (45-54, rankIdx 3)
    for (const nat of state.nations) {
      const isBarb = !!(nat.nomadic || nat.isBarbarian);
      for (let k = 0; k < 2; k++) {
        createTalent(state, {
          nationId: nat.id,
          nodeId: nat.capitalId,
          homeNodeId: pickRandomCityNodeId(state, r),
          role: 'retainer',
          rankIdx: k === 0 ? 3 : 2,
          ageMin: k === 0 ? 45 : 22,
          ageMax: k === 0 ? 54 : 34,
          renown: 0,
          culture: isBarb ? 'nomad' : 'huaxia'
        }, r);
      }
    }

    // 3. Lean Wild Talent Pool (在野賢士)
    const cityNodes = state.nodes.filter(n => n.level > 0);
    const wildNodes = state.nodes.filter(n => n.level < 0);
    const targetWild = Math.max(8, Math.round(cityNodes.length * 0.72));
    for (let i = 0; i < targetWild; i++) {
      const useWilderness = wildNodes.length > 0 && r() < 0.08;
      const nd = useWilderness
        ? wildNodes[Math.floor(r() * wildNodes.length)]
        : cityNodes[Math.floor(r() * cityNodes.length)];
      createTalent(state, {
        nationId: nd.ownerId >= 0 ? nd.ownerId : -1,
        nodeId: nd.id,
        role: 'idle',
        rankIdx: r() < 0.45 ? 1 : 2,
        ageMin: 18,
        ageMax: 32,
        renown: 0,
        nameRole: (i % 3 === 0) ? 'general' : 'civil'
      }, r);
    }

    // 4. Assign initial Governors to any non-capital starting cities
    for (const nat of state.nations) {
      for (const nd of state.nodes) {
        if (nd.ownerId === nat.id && nd.level > 0 && nd.id !== nat.capitalId && !nd.governorId) {
          const pick = autoPickBestIdle(state, nat.id, 'governor', nd.id);
          assignGovernor(state, nat.id, nd.id, pick.id);
        }
      }
    }

    // 5. Bind initial locked starter Envoy to a Talent for every nation
    state.envoyRoster = {};
    for (const nat of state.nations) {
      const cap = LGZ.Diplomacy ? LGZ.Diplomacy.getEnvoyCap(state, nat.id) : 1;
      const isBarb = !!(nat.nomadic || nat.isBarbarian);
      state.envoyRoster[nat.id] = [];
      for (let i = 0; i < cap; i++) {
        const t = createTalent(state, {
          nationId: nat.id,
          nodeId: nat.capitalId,
          role: 'envoy',
          rankIdx: 2,
          ageMin: 24,
          ageMax: 42,
          culture: isBarb ? 'nomad' : 'huaxia',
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
          lastPayout: 0,
          totalEarned: 0,
          logs: ['開局 · 拜受使節之職，候命於都城']
        });
      }
    }

    // 6. Assign starter General to any existing major legions
    for (const l of state.legions) {
      if (!l.disbanded && !l.isMinor && l.nationId >= 0 && !l.generalId) {
        const pick = autoPickBestIdle(state, l.nationId, 'general', l.nodeId);
        assignGeneral(state, l.nationId, l, pick.id);
      }
    }

    // 7. Assign Governors & Generals to Gray Minor City-States (ownerId === -2)
    for (const nd of state.nodes) {
      if (nd.ownerId === -2 && nd.level > 0 && !nd.governorId) {
        const mg = createTalent(state, { nationId: -2, nodeId: nd.id, role: 'governor', roleTargetId: nd.id, rankIdx: 2 }, r);
        nd.governorId = mg.id;
      }
    }
    for (const l of state.legions) {
      if (!l.disbanded && l.isMinor && !l.generalId) {
        const mgen = createTalent(state, { nationId: -2, nodeId: l.nodeId, role: 'general', roleTargetId: l.id, rankIdx: 2, nameRole: 'general' }, r);
        l.generalId = mgen.id;
      }
    }

    // 8. Seed ~38% of living talents with an initial temporary Hobby & opening bio
    for (const t of state.talents) {
      if (r() < 0.38) assignRandomHobby(state, t, r, false);
      else t.hobbyCoolDays = 60 + Math.floor(r() * 180);
      seedOpeningBiography(state, t, r, true);
    }
  }

  /* ==================== DEATH, SUCCESSION (立嫡/立賢) & ERA CHANGE ==================== */
  function buildHeirCandidate(state, nat, oldM, isBranch, curAbsYear) {
    const cand = LGZ.generateMonarch(nat, Math.random, curAbsYear);
    if (oldM && oldM.clan) {
      cand.clan = oldM.clan;
      cand.name = oldM.clan + cand.name.slice(1);
    }
    const traits = rollThreeTraits(Math.random, { allowRare: true });
    const age = isBranch ? (24 + Math.floor(Math.random() * 15)) : (18 + Math.floor(Math.random() * 15));
    return {
      monarchObj: cand,
      traits,
      age,
      isBranch,
      label: isBranch ? '立賢宗室' : '嫡長世子'
    };
  }

  function preparePlayerSuccession(state, nationId, cause) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return null;
    const oldM = nat.monarch;
    const curAbsYear = getCurrentYear(state);
    const primogen = buildHeirCandidate(state, nat, oldM, false, curAbsYear);
    const rl = state.ritualLaw !== undefined ? state.ritualLaw : 70;
    const hasChoice = Math.random() < (rl < 50 ? 0.32 : 0.25);
    const branch = hasChoice ? buildHeirCandidate(state, nat, oldM, true, curAbsYear) : null;
    const payload = {
      nationId,
      cause: cause || 'old_age',
      oldName: oldM ? oldM.name : '先君',
      hasChoice,
      primogen,
      branch
    };
    state.pendingSuccession = payload;
    return payload;
  }

  function finalizePlayerSuccession(state, nationId, choiceKey, onEvent) {
    const nat = state.nations[nationId];
    const pend = state.pendingSuccession;
    state.pendingSuccession = null;
    if (!nat || nat.eliminated) return null;
    const pick = (pend && choiceKey === 'branch' && pend.branch) ? pend.branch : (pend && pend.primogen ? pend.primogen : null);
    if (choiceKey === 'branch' && LGZ.Diplomacy && LGZ.Diplomacy.adjustRitualLaw) {
      LGZ.Diplomacy.adjustRitualLaw(state, -3);
    }
    return succeedMonarch(state, nationId, onEvent, pick);
  }

  function succeedMonarch(state, nationId, onEvent, prebuiltCandidate) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return null;
    const oldM = nat.monarch;
    const curAbsYear = getCurrentYear(state);
    const isBarb = !!(nat.nomadic || nat.isBarbarian);

    let newM, traits, initAge;
    if (prebuiltCandidate) {
      newM = prebuiltCandidate.monarchObj;
      traits = prebuiltCandidate.traits;
      initAge = prebuiltCandidate.age;
    } else {
      const rl = state.ritualLaw !== undefined ? state.ritualLaw : 70;
      const isBranch = !nat.isSuzerain && rl < 50 && Math.random() < 0.25;
      if (isBranch && LGZ.Diplomacy && LGZ.Diplomacy.adjustRitualLaw) {
        LGZ.Diplomacy.adjustRitualLaw(state, -2);
      }
      const c = buildHeirCandidate(state, nat, oldM, isBranch, curAbsYear);
      newM = c.monarchObj;
      traits = c.traits;
      initAge = c.age;
    }

    const cap = state.nodes[nat.capitalId];
    const curGov = (cap && cap.ownerId === nat.id && cap.governorId) ? getTalentById(state, cap.governorId) : null;
    const capHasLivingSubjGov = !!(curGov && curGov.alive && curGov.role !== 'monarch');
    const mt = createTalent(state, {
      name: newM.name,
      seed: newM.seed,
      gender: newM.gender || 'M',
      culture: isBarb ? 'nomad' : 'huaxia',
      traits,
      nationId: nat.id,
      nodeId: nat.capitalId,
      homeNodeId: nat.capitalId,
      role: 'monarch',
      roleTargetId: capHasLivingSubjGov ? null : nat.capitalId,
      ageMin: initAge,
      ageMax: initAge,
      locked: true
    });
    newM.talentId = mt.id;
    nat.monarch = newM;
    if (cap && cap.ownerId === nat.id && !capHasLivingSubjGov) cap.governorId = mt.id;
    // Reset eerie summit natural reveal flag for new Suzerain reign
    if (nat.isSuzerain) state.eerieReignRevealed = false;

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
    } else if (onEvent) {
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

  function buildDeathEpitaph(talent, cause, roleOverride) {
    const role = roleOverride || (talent && talent.role) || 'retainer';
    const trs = (talent.traits || []).map(id => TRAIT_MAP[id]).filter(Boolean);
    const mainTr = trs.find(tr => tr.cat === 'national') || trs.find(tr => tr.cat !== 'flaw') || trs[0];
    const flawTr = trs.find(tr => tr.cat === 'flaw');
    let causeLine = '';
    if (cause === 'eerie_summit') {
      causeLine = '奉使王畿赴朝饗之宴，夜半玉階燭搖，竟於殿前驟殞，同行諸使皆噤口不言。';
    } else if (cause === 'coup') {
      causeLine = '朝堂積怨已深，竟於夜半宮變之中遇弒殞命，舉朝震駭。';
    } else if (role === 'monarch') {
      causeLine = cause === 'battle' ? '御駕親征、血染王旗，竟與三軍同殉沙場，舉國縞素。'
        : (cause === 'siege' || cause === 'raze' ? '社稷傾危之際死守國門，君王死社稷，史筆為之肅然。'
        : (cause === 'illness' ? '宵衣旰食、驟染沉痾而崩於寢宮，宗廟震悼。'
        : '統御邦國多年，壽終正寢於玉階之上，遺詔猶存。'));
    } else if (role === 'general') {
      causeLine = cause === 'battle' ? '身先士卒、力戰不退，終與麾下將士同歸黃土，馬革裹屍。'
        : (cause === 'siege' || cause === 'raze' ? '據城死戰至矢盡援絕，與孤城共存亡。'
        : (cause === 'illness' ? '久歷戎馬、積勞成疾，驟逝於軍帳之中。'
        : '一生征戰沙場，終得解甲歸休而老死牖下。'));
    } else if (role === 'governor') {
      causeLine = cause === 'siege' ? '登陴固守至最後一刻，城破之日手握城印以身殉職。'
        : (cause === 'raze' ? '遭逢屠城大劫，滿城煙塵之中與百姓同殉，聞者無不痛惜。'
        : (cause === 'illness' ? '案牘勞形、驟發急病逝於官署，邑人罷市相悼。'
        : '治邑多年頗著政聲，年邁壽終於任所，百姓為之立碑。'));
    } else if (role === 'envoy') {
      causeLine = cause === 'assassinate' ? '奉使異邦、折節不屈，雖遭暗算遇害，天下諸侯皆為震動。'
        : (cause === 'illness' ? '奔波列國、風霜染疾，溘逝於驛館之中。'
        : '一生持節周旋於列國朝堂，如今符節猶在，斯人已渺。');
    } else {
      causeLine = cause === 'raze' ? '亂世兵燹波及故里，竟歿於焦土之中。'
        : (cause === 'illness' ? '壯志未酬而驟染急病，客逝於都城門館。'
        : '雖未竟大用，仍留清名於士林，唯餘舊檔數行供後人憑弔。');
    }
    const echo1 = mainTr ? `生前素負「${mainTr.name}」之譽，` : '平生忠謹任事，';
    const echo2 = flawTr ? `世人雖偶議其「${flawTr.name}」，今日追思亦添幾分唏噓。` : '如今斯人已逝，唯餘竹簡舊檔供後人憑弔。';
    return `${echo1}${causeLine}${echo2}`;
  }

  function killTalent(state, talent, reasonText, onEvent, cause) {
    if (!talent || !talent.alive) return;
    talent.alive = false;
    const wasRole = talent.role;
    const natId = talent.nationId;
    const nodeId = talent.nodeId;
    const nat = natId >= 0 ? state.nations[natId] : null;
    // Preserve actual cause for monarch deaths (never overwrite with 'monarch')
    const actualCause = cause || 'siege';

    if (wasRole === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (wasRole === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    } else if (wasRole === 'envoy' && natId >= 0) {
      const roster = state.envoyRoster && state.envoyRoster[natId];
      if (roster) state.envoyRoster[natId] = roster.filter(p => p.id !== talent.roleTargetId && p.talentId !== talent.id);
      for (const ev of [...(state.envoys || [])]) {
        if (ev.nationId === natId && (ev.personId === talent.roleTargetId || ev.talentId === talent.id)) {
          if (ev.mission === 'summit' && state.summit && state.summit.phase === 'inviting') {
            state.summit.attendingIds = (state.summit.attendingIds || []).filter(id => id !== ev.nationId);
            state.summit.arrivedIds = (state.summit.arrivedIds || []).filter(id => id !== ev.nationId);
            if (ev.nationId === state.playerNationId) state.summit.playerDecision = 'declined';
          }
          state.caravans = (state.caravans || []).filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
        }
      }
    } else if (wasRole === 'monarch') {
      for (const nd of (state.nodes || [])) {
        if (nd && nd.governorId === talent.id) nd.governorId = null;
      }
      for (const leg of (state.legions || [])) {
        if (leg && leg.generalId === talent.id) leg.generalId = null;
      }
      talent.commandLegionId = null;
      // Unnatural monarch death penalties
      if (nat && !nat.eliminated && ['battle', 'siege', 'raze', 'coup'].includes(actualCause)) {
        if (LGZ.Diplomacy) {
          LGZ.Diplomacy.adjustRitualLaw(state, nat.isSuzerain ? -8 : -4);
          LGZ.Diplomacy.adjustReputation(state, natId, -5);
        }
      }
    }

    addTalentLog(state, talent, reasonText || '殞命於亂世');
    const deathInfo = {
      name: talent.name,
      seed: talent.seed,
      gender: talent.gender,
      easterEgg: talent.easterEgg,
      culture: talent.culture,
      rankIdx: talent.rankIdx,
      isElder: getAgeTier(state, talent).isElder,
      role: wasRole,
      color: nat ? nat.color.fill : '#7d7466',
      cause: actualCause,
      reasonText: reasonText || `「${talent.name}」殞命於亂世`,
      traits: [...(talent.traits || [])],
      epitaph: buildDeathEpitaph(talent, actualCause, wasRole),
      logs: [...(talent.logs || [])]
    };

    talent.pendingReward = false;
    talent.role = 'idle';
    talent.roleTargetId = null;

    if (wasRole === 'monarch' && natId >= 0 && !state.nations[natId]?.eliminated) {
      if (natId === state.playerNationId && onEvent) {
        const succ = preparePlayerSuccession(state, natId, actualCause);
        onEvent({
          title: deathInfo.reasonText,
          severity: 'urgent', nodeId, nationId: natId,
          kind: 'monarch_succession',
          deathInfo,
          succession: succ,
          autoPause: true
        });
      } else {
        succeedMonarch(state, natId, onEvent);
      }
    } else if (onEvent && natId === state.playerNationId && reasonText && actualCause !== 'eerie_summit') {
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

  function getDefeatMoodIdleShift(talent) {
    if (!talent) return 0;
    if ((talent.resentment || 0) >= 2) return 0.35;
    if ((talent.resentment || 0) === 1) return 0.15;
    return 0;
  }

  function sendDefeatedToIdle(state, talent, localNodeId, newLocalOwnerId, logReason) {
    if (!talent || talent.role === 'monarch') return null;
    if (talent.role === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (talent.role === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    }
    resetTalentMood(talent);
    talent.role = 'idle';
    talent.roleTargetId = null;
    talent.idleYears = 0;
    talent.idleDays = 0;
    talent.migrateDays = 90 + Math.floor(Math.random() * 90);
    const localNd = state.nodes[localNodeId];
    const stayLocal = localNd && localNd.level > 0 && Math.random() < 0.70;
    let dest = null;
    if (stayLocal) {
      dest = localNd;
    } else {
      const ret = findReturnHomeNode(state, talent, localNodeId);
      dest = ret.node || localNd;
    }
    if (dest) {
      talent.nodeId = dest.id;
      talent.nationId = (dest.id === localNodeId && newLocalOwnerId !== undefined)
        ? (newLocalOwnerId >= 0 ? newLocalOwnerId : -1)
        : (dest.ownerId >= 0 ? dest.ownerId : -1);
      addTalentLog(state, talent, `${logReason}，流落「${LGZ.getDisplayName(dest)}」成為在野賢士`);
    } else {
      talent.nationId = -1;
    }
    return dest;
  }

  function onCityCaptured(state, node, oldOwnerId, newOwnerId, onEvent) {
    if (!state.talents || !node) return;
    const place = LGZ.getDisplayName(node);
    if (node.governorId) {
      const oldGov = getTalentById(state, node.governorId);
      node.governorId = null;
      if (oldGov && oldGov.alive) {
        const roll = Math.random();
        if (oldGov.role === 'monarch') {
          if (roll < 0.10) {
            killTalent(state, oldGov, `驚變！${place}城破，親守城池之國君「${oldGov.name}」殉國！`, onEvent, 'siege');
          } else {
            oldGov.roleTargetId = null;
            const oldNat = oldOwnerId >= 0 ? state.nations[oldOwnerId] : null;
            if (oldNat && !oldNat.eliminated) oldGov.nodeId = oldNat.capitalId;
            addTalentLog(state, oldGov, `${place}城破，幸率親衛突圍退回都城`);
            if (onEvent && oldOwnerId === state.playerNationId) {
              onEvent({ title: `${place}失守，國君「${oldGov.name}」幸率親衛突圍返歸都城`, severity: 'urgent', nodeId: node.id, nationId: oldOwnerId });
            }
          }
        } else if (oldOwnerId === -2) {
          if (roll < 0.15) {
            killTalent(state, oldGov, `守吏「${oldGov.name}」於${place}城破時殉職`, onEvent, 'siege');
          } else {
            resetTalentMood(oldGov);
            oldGov.role = 'idle';
            oldGov.roleTargetId = null;
            oldGov.nodeId = node.id;
            oldGov.nationId = newOwnerId >= 0 ? newOwnerId : -1;
            oldGov.idleYears = 0;
            oldGov.idleDays = 0;
            oldGov.migrateDays = 100 + Math.floor(Math.random() * 80);
            addTalentLog(state, oldGov, `${place}歸降後卸職下野，留居本城成為在野賢士`);
            if (onEvent && newOwnerId === state.playerNationId) {
              onEvent({ title: `原${place}守吏「${oldGov.name}」卸印下野，留居本城可供延攬`, severity: 'world', nodeId: node.id, nationId: newOwnerId });
            }
          }
        } else {
          const oldNat = oldOwnerId >= 0 ? state.nations[oldOwnerId] : null;
          const canEscape = !!(oldNat && !oldNat.eliminated);
          const moodShift = getDefeatMoodIdleShift(oldGov);
          const idleThreshold = Math.min(0.85, 0.15 + 0.20 + moodShift);
          if (roll < 0.15) {
            killTalent(state, oldGov, `城主「${oldGov.name}」於${place}城破時以身殉國`, onEvent, 'siege');
          } else if (canEscape && roll >= idleThreshold) {
            releaseToRetainer(state, oldGov, true);
            addRenown(state, oldGov, -5);
            addTalentLog(state, oldGov, `${place}失守，突圍逃回都城為門客（名望 -5）`);
            if (onEvent && oldOwnerId === state.playerNationId) {
              onEvent({ title: `${place}失守，城主「${oldGov.name}」突圍退回都城為門客（名望 -5）`, severity: 'important', nodeId: node.id, nationId: oldOwnerId });
            }
          } else {
            const dest = sendDefeatedToIdle(state, oldGov, node.id, newOwnerId, `${place}城破後失散下野`);
            if (onEvent && oldOwnerId === state.playerNationId) {
              onEvent({ title: `${place}失守，原城主「${oldGov.name}」流落「${dest ? LGZ.getDisplayName(dest) : place}」成為在野賢士`, severity: 'important', nodeId: dest ? dest.id : node.id, nationId: oldOwnerId });
            } else if (onEvent && newOwnerId === state.playerNationId && dest && dest.ownerId === state.playerNationId) {
              onEvent({ title: `敵國原城主「${oldGov.name}」於${place}城破後下野，留落我境「${LGZ.getDisplayName(dest)}」可供延攬`, severity: 'world', nodeId: dest.id, nationId: newOwnerId });
            }
          }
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

  /* Permanent Fallen-Nation Exile Tags, Emperor Death & Feudal Monarch/Khan Exile */
  function onNationEliminated(state, nationId, killerNationId, onEvent) {
    if (nationId === state.playerNationId) {
      state.yearEndCourt = null;
      state.pendingSuccession = null;
    }
    if (!state.talents) return;
    const nat = state.nations[nationId];
    const killerId = (killerNationId !== undefined && killerNationId !== null) ? killerNationId : -1;
    const surviveCities = (state.nodes || []).filter(n => n.level > 0 && n.ownerId !== nationId);
    const anyCities = surviveCities.length ? surviveCities : (state.nodes || []).filter(n => n.level > 0);
    const nonKillerCities = surviveCities.filter(n => n.ownerId !== killerId);

    for (const t of state.talents) {
      if (!t.alive || t.nationId !== nationId || t.role === 'idle') continue;

      // 1. Emperor (Suzerain Monarch) NEVER enters wild pool — dies with dynasty!
      if (t.role === 'monarch' && nat && nat.isSuzerain) {
        for (const nd of (state.nodes || [])) { if (nd && nd.governorId === t.id) nd.governorId = null; }
        for (const leg of (state.legions || [])) { if (leg && leg.generalId === t.id) leg.generalId = null; }
        t.commandLegionId = null;
        t.alive = false;
        t.role = 'idle';
        t.roleTargetId = null;
        addTalentLog(state, t, `王畿傾覆、九鼎淪喪，天子「${t.name}」殉於宗廟`);
        if (onEvent) {
          onEvent({
            title: `${nat.name}王室傾覆！天子「${t.name}」殉於宗廟，傳國玉璽崩裂！`,
            severity: 'urgent',
            nodeId: nat.capitalId,
            nationId: state.playerNationId,
            kind: 'emperor_fall',
            emperorInfo: {
              name: t.name,
              dynasty: state.royalDynasty || nat.name,
              seed: t.seed,
              gender: t.gender,
              color: nat.color.fill,
              killerName: (killerId >= 0 && state.nations[killerId]) ? state.nations[killerId].name : '亂世強敵'
            }
          });
        }
        continue;
      }

      // Clear active office references
      if (t.role === 'governor' && t.roleTargetId !== null) {
        const nd = state.nodes[t.roleTargetId];
        if (nd && nd.governorId === t.id) nd.governorId = null;
      } else if (t.role === 'general' && t.roleTargetId !== null) {
        const leg = state.legions.find(l => l.id === t.roleTargetId);
        if (leg && leg.generalId === t.id) leg.generalId = null;
      } else if (t.role === 'monarch') {
        for (const nd of (state.nodes || [])) { if (nd && nd.governorId === t.id) nd.governorId = null; }
        for (const leg of (state.legions || [])) { if (leg && leg.generalId === t.id) leg.generalId = null; }
        t.commandLegionId = null;
      }

      // Permanent fallen-nation exile tag (only for officers serving at nation fall)
      t.exileFromNationId = nationId;
      t.exileFromNationName = nat ? nat.name : '';
      t.exileFromColor = nat && nat.color ? nat.color.fill : '#7d7466';
      t.exileKillerNationId = killerId;
      resetTalentMood(t);

      // 2. Feudal Monarch or Barbarian Khan flees as rankIdx 4 (卿) isExileMonarch
      if (t.role === 'monarch') {
        t.isExileMonarch = true;
        t.rankIdx = 4;
        t.locked = false;
      }

      t.role = 'idle';
      t.roleTargetId = null;
      t.idleYears = 0;
      t.idleDays = 0;
      t.migrateDays = 110 + Math.floor(Math.random() * 90);
      const destPool = (t.isExileMonarch && nonKillerCities.length) ? nonKillerCities : anyCities;
      if (destPool.length) {
        const dest = destPool[Math.floor(Math.random() * destPool.length)];
        t.nodeId = dest.id;
        t.nationId = dest.ownerId >= 0 ? dest.ownerId : -1;
        addTalentLog(state, t, t.isExileMonarch
          ? `${nat ? nat.name : '故國'}覆亡，流亡「${LGZ.getDisplayName(dest)}」成為亡國寓公`
          : `宗廟傾覆，亡國流散至「${LGZ.getDisplayName(dest)}」`);
      } else {
        t.nationId = -1;
      }
    }
  }

  /* Universal 2-Choice Dismissal: mode = 'pension' (賜金致仕) | 'force' (強行削職) */
  function dismissTalent(state, nationId, talentId, onEvent, mode) {
    const t = getTalentById(state, talentId);
    const nat = state.nations[nationId];
    if (!t || !t.alive || !nat || t.nationId !== nationId || t.role === 'monarch') return false;
    const isPension = mode === 'pension' || mode === 'soft';
    const repCost = isPension ? 0 : getDismissRepCost(t);
    const pensionCost = isPension ? getRetirementPension(t) : 0;
    const oldRank = t.rankIdx ?? 2;

    if (t.role === 'governor' && t.roleTargetId !== null) {
      const nd = state.nodes[t.roleTargetId];
      if (nd && nd.governorId === t.id) nd.governorId = null;
    } else if (t.role === 'general' && t.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === t.roleTargetId);
      if (leg && leg.generalId === t.id) leg.generalId = null;
    } else if (t.role === 'envoy') {
      const roster = state.envoyRoster && state.envoyRoster[nationId];
      if (roster) state.envoyRoster[nationId] = roster.filter(p => p.id !== t.roleTargetId && p.talentId !== t.id);
      for (const ev of [...(state.envoys || [])]) {
        if (ev.nationId === nationId && (ev.personId === t.roleTargetId || ev.talentId === t.id)) {
          state.caravans = (state.caravans || []).filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
        }
      }
    }

    if (isPension) {
      nat.gold = Math.max(-9999, (nat.gold || 0) - pensionCost); // allows negative treasury
    } else {
      if (LGZ.Diplomacy && LGZ.Diplomacy.adjustReputation) {
        LGZ.Diplomacy.adjustReputation(state, nationId, -repCost);
      }
      // Hidden resentment ripple on other court officers
      const rippleChance = oldRank >= 3 ? 0.35 : (oldRank === 2 ? 0.18 : 0.08);
      for (const other of getCourtTalents(state, nationId)) {
        if (other.id === t.id || other.role === 'monarch') continue;
        if (Math.random() < rippleChance) {
          other.resentment = Math.min(2, (other.resentment || 0) + 1);
          other.devotionRem = 0;
          addTalentLog(state, other, `目睹同僚「${t.name}」遭強行削職，心中兔死狐悲、漸生怨懟`);
        }
      }
    }

    const foreignCities = (state.nodes || []).filter(n => n.level > 0 && n.ownerId !== nationId);
    const fallbackCities = (state.nodes || []).filter(n => n.level > 0);
    const pool = foreignCities.length ? foreignCities : fallbackCities;
    const dest = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    resetTalentMood(t);
    t.role = 'idle';
    t.roleTargetId = null;
    t.idleYears = 0;
    t.idleDays = 0;
    t.migrateDays = 140 + Math.floor(Math.random() * 80);

    if (dest) {
      t.nodeId = dest.id;
      t.nationId = dest.ownerId >= 0 ? dest.ownerId : -1;
      addTalentLog(state, t, isPension
        ? `蒙${nat.name}賜金致仕（${pensionCost}金），從容退隱遊歷至「${LGZ.getDisplayName(dest)}」`
        : `遭${nat.name}強行削職，負氣去國遠遊至「${LGZ.getDisplayName(dest)}」`);
    } else {
      t.nationId = -1;
      addTalentLog(state, t, isPension ? `蒙${nat.name}賜金致仕，歸隱江湖` : `遭${nat.name}強行削職，遠走他鄉`);
    }

    if (onEvent && nationId === state.playerNationId) {
      const rm = getRankMetaForNation(state, oldRank, nationId);
      onEvent({
        title: isPension
          ? `賜金致仕「${t.name}」（${rm.name}，-${pensionCost} 金），禮送離朝`
          : `強行削職「${t.name}」（${rm.name}），其負氣去國遠遊（聲譽 -${repCost}）`,
        severity: isPension ? 'world' : 'important',
        nodeId: nat.capitalId,
        nationId
      });
    }
    return true;
  }

  function retireTalent(state, talent, onEvent) {
    if (!talent || !talent.alive || talent.role === 'monarch') return;
    const natId = talent.nationId;
    const nat = natId >= 0 ? state.nations[natId] : null;
    const wasRole = talent.role;
    const pension = getRetirementPension(talent);

    if (wasRole === 'governor' && talent.roleTargetId !== null) {
      const nd = state.nodes[talent.roleTargetId];
      if (nd && nd.governorId === talent.id) nd.governorId = null;
    } else if (wasRole === 'general' && talent.roleTargetId !== null) {
      const leg = state.legions.find(l => l.id === talent.roleTargetId);
      if (leg && leg.generalId === talent.id) leg.generalId = null;
    } else if (wasRole === 'envoy' && natId >= 0) {
      const roster = state.envoyRoster && state.envoyRoster[natId];
      if (roster) state.envoyRoster[natId] = roster.filter(p => p.id !== talent.roleTargetId && p.talentId !== talent.id);
      for (const ev of [...(state.envoys || [])]) {
        if (ev.nationId === natId && (ev.personId === talent.roleTargetId || ev.talentId === talent.id)) {
          if (ev.mission === 'summit' && state.summit && state.summit.phase === 'inviting') {
            state.summit.attendingIds = (state.summit.attendingIds || []).filter(id => id !== ev.nationId);
            state.summit.arrivedIds = (state.summit.arrivedIds || []).filter(id => id !== ev.nationId);
            if (ev.nationId === state.playerNationId) state.summit.playerDecision = 'declined';
          }
          state.caravans = (state.caravans || []).filter(c => c.envoyId !== ev.id);
          state.envoys = state.envoys.filter(e => e.id !== ev.id);
        }
      }
    }

    if (nat && !nat.eliminated) {
      nat.gold = Math.max(-9999, (nat.gold || 0) - pension);
    }
    talent.alive = false;
    talent.retired = true;
    talent.pendingReward = false;
    talent.role = 'idle';
    talent.roleTargetId = null;
    addTalentLog(state, talent, `年屆致仕，卸印榮退歸田（朝廷賜養老金 ${pension} 金）`);

    if (onEvent && natId === state.playerNationId) {
      const rm = getRankMetaForNation(state, talent.rankIdx, natId);
      const retireInfo = {
        name: talent.name,
        seed: talent.seed,
        gender: talent.gender,
        easterEgg: talent.easterEgg,
        role: wasRole,
        rankIdx: talent.rankIdx,
        rankName: rm.name,
        culture: talent.culture,
        hobby: talent.hobby,
        color: nat ? nat.color.fill : '#7d7466',
        pension,
        traits: [...(talent.traits || [])],
        logs: [...(talent.logs || [])]
      };
      onEvent({
        title: `老臣「${talent.name}」（${rm.name}）年屆致仕榮退，賜養老金 ${pension} 金`,
        severity: 'important', nodeId: nat ? nat.capitalId : 0, nationId: natId,
        kind: 'talent_retire', retireInfo
      });
    }
  }

  function onLegionDestroyed(state, legion, onEvent) {
    if (!legion || !legion.generalId) return;
    const gen = getTalentById(state, legion.generalId);
    legion.generalId = null;
    if (!gen || !gen.alive) return;
    const roll = Math.random();
    const origNatId = gen.nationId;
    const localNd = state.nodes[legion.nodeId];

    if (legion.isMinor || origNatId === -2) {
      if (roll < 0.15) {
        killTalent(state, gen, `守軍主將「${gen.name}」戰死沙場`, onEvent, 'battle');
      } else {
        const dest = sendDefeatedToIdle(state, gen, legion.nodeId, localNd ? localNd.ownerId : -1, `「${legion.name}」敗散後解甲下野`);
        if (onEvent && dest && dest.ownerId === state.playerNationId) {
          onEvent({ title: `原地方守將「${gen.name}」敗散下野，流落我境「${LGZ.getDisplayName(dest)}」可供延攬`, severity: 'world', nodeId: dest.id, nationId: state.playerNationId });
        }
      }
      return;
    }

    if (gen.role === 'monarch') {
      gen.commandLegionId = null;
      if (roll < 0.30) {
        killTalent(state, gen, `驚變！「${legion.name}」全軍覆沒，御駕親征之君主「${gen.name}」戰死沙場！`, onEvent, 'battle');
      } else {
        addTalentLog(state, gen, `「${legion.name}」覆沒，親率親衛突圍返歸都城`);
        if (onEvent && origNatId === state.playerNationId) {
          onEvent({ title: `「${legion.name}」全軍覆沒，國君「${gen.name}」幸率親衛突圍返歸都城`, severity: 'urgent', nodeId: legion.nodeId, nationId: origNatId });
        }
      }
      return;
    }

    const nat = origNatId >= 0 ? state.nations[origNatId] : null;
    const canEscape = !!(nat && !nat.eliminated);
    const moodShift = getDefeatMoodIdleShift(gen);
    const idleThreshold = Math.min(0.95, 0.30 + 0.15 + moodShift);
    if (roll < 0.30) {
      killTalent(state, gen, `「${legion.name}」全軍覆沒，主將「${gen.name}」戰死沙場`, onEvent, 'battle');
    } else if (canEscape && roll >= idleThreshold) {
      releaseToRetainer(state, gen, true);
      addRenown(state, gen, -8);
      addTalentLog(state, gen, `「${legion.name}」覆沒，突圍返歸都城為門客（名望 -8）`);
      if (onEvent && origNatId === state.playerNationId) {
        onEvent({ title: `「${legion.name}」全軍覆沒，主將「${gen.name}」率殘部突圍返歸都城（名望 -8）`, severity: 'important', nodeId: legion.nodeId, nationId: origNatId });
      }
    } else {
      const dest = sendDefeatedToIdle(state, gen, legion.nodeId, localNd ? localNd.ownerId : -1, `「${legion.name}」覆沒後流散下野`);
      if (onEvent && origNatId === state.playerNationId) {
        onEvent({ title: `「${legion.name}」全軍覆沒，主將「${gen.name}」流落「${dest ? LGZ.getDisplayName(dest) : '他鄉'}」成為在野賢士`, severity: 'important', nodeId: dest ? dest.id : legion.nodeId, nationId: origNatId });
      } else if (onEvent && dest && dest.ownerId === state.playerNationId) {
        onEvent({ title: `敗軍敵將「${gen.name}」於「${legion.name}」覆沒後流落我境「${LGZ.getDisplayName(dest)}」，可供延攬`, severity: 'world', nodeId: dest.id, nationId: state.playerNationId });
      }
    }
  }

  /* ==================== PLAYER RESENTMENT COUP (宮變遇弒 — covers ALL court officers incl. retainer) ==================== */
  function checkResentmentCoup(state, onEvent) {
    const pid = state.playerNationId;
    const nat = state.nations && state.nations[pid];
    if (!nat || nat.eliminated || state.pendingSuccession) return false;
    const monarch = getMonarchTalent(state, pid);
    if (!monarch || !monarch.alive) return false;

    const deepResent = getCourtTalents(state, pid).filter(t => t.role !== 'monarch' && (t.resentment || 0) >= 2);
    if (!deepResent.length) return false;

    const rl = state.ritualLaw !== undefined ? state.ritualLaw : 70;
    // ~40 ticks/year (every 9 game days): sub-linear capped combined risk so multiple resentful officers do not cause runaway coups
    // 1 officer: ~7.0%/yr (rl>=40), ~13.4%/yr (rl<40); 3 officers: ~12.8%/yr (rl>=40), ~24.0%/yr (rl<40); cap: ~13.4% / ~25.1%
    const baseRisk = rl < 40 ? 0.0036 : 0.0018;
    const maxRisk = rl < 40 ? 0.0072 : 0.0036;
    const combinedRisk = Math.min(maxRisk, baseRisk * (1 + 0.45 * (deepResent.length - 1)));
    if (Math.random() < combinedRisk) {
      const plotter = deepResent[Math.floor(Math.random() * deepResent.length)];
      addTalentLog(state, plotter, `積怨難平，竟夜襲宮闈弒君「${monarch.name}」，旋遭禁衛誅殺`);
      plotter.alive = false;
      if (plotter.role === 'governor' && plotter.roleTargetId !== null) {
        const nd = state.nodes[plotter.roleTargetId];
        if (nd && nd.governorId === plotter.id) nd.governorId = null;
      } else if (plotter.role === 'general' && plotter.roleTargetId !== null) {
        const leg = state.legions.find(l => l.id === plotter.roleTargetId);
        if (leg && leg.generalId === plotter.id) leg.generalId = null;
      } else if (plotter.role === 'envoy' && plotter.roleTargetId !== null) {
        const roster = state.envoyRoster && state.envoyRoster[pid];
        if (Array.isArray(roster)) {
          state.envoyRoster[pid] = roster.filter(r => r.id !== plotter.roleTargetId && r.talentId !== plotter.id);
        }
        if (Array.isArray(state.envoys)) {
          const deadEvs = state.envoys.filter(e => e.nationId === pid && (e.personId === plotter.roleTargetId || e.talentId === plotter.id));
          for (const ev of deadEvs) {
            if (ev.mission === 'summit' && state.summit && state.summit.phase === 'inviting') {
              state.summit.attendingIds = (state.summit.attendingIds || []).filter(id => id !== ev.nationId);
              state.summit.arrivedIds = (state.summit.arrivedIds || []).filter(id => id !== ev.nationId);
              if (ev.nationId === state.playerNationId) state.summit.playerDecision = 'declined';
            }
          }
          const deadEvIds = new Set(deadEvs.map(e => e.id));
          if (deadEvIds.size && Array.isArray(state.caravans)) {
            state.caravans = state.caravans.filter(c => !deadEvIds.has(c.envoyId));
          }
          state.envoys = state.envoys.filter(e => !deadEvIds.has(e.id));
        }
      }
      plotter.role = 'idle';
      plotter.roleTargetId = null;
      killTalent(state, monarch, `宮變驚變！深怨之臣「${plotter.name}」夜闖寢宮弒殺國君「${monarch.name}」！`, onEvent, 'coup');
      return true;
    }
    return false;
  }

  /* ==================== 歲末大朝 (3-ACT YEAR-END GRAND COURT) & AI BACKGROUND COURT ==================== */
  const COURT_DECREES = [
    {
      key: 'frugality',
      title: '君臣同儉議',
      priorityGrain: true,
      speech: '「今歲倉廩告急，臣請朝廷與百官共體時艱，暫減俸祿與軍需以濟城儲。」',
      choices: [
        { label: '准奏：減俸節糧（國庫 +45 金 · +60 糧 · 全臣微怨風險）', key: 'austerity' },
        { label: '否決：照舊發餉（聲譽 +2 · 民心稍安）', key: 'maintain' }
      ]
    },
    {
      key: 'agriculture',
      title: '勸農開墾議',
      speech: '「來春將至，若趁冬末修繕溝渠、頒賜農具，明年各邑秋收必有起色。」',
      choices: [
        { label: '撥款興農（-35 金 · 糧食 +110 · 聲譽 +1）', key: 'fund_agri', goldCost: 35 },
        { label: '節省公帑（國庫 +25 金）', key: 'save_gold' }
      ]
    },
    {
      key: 'drill',
      title: '冬狩講武議',
      speech: '「天下未寧，臣請趁歲末農隙舉行冬狩大閱，以振軍威而勵將士。」',
      choices: [
        { label: '舉行冬狩大閱（-30 金 · -40 糧 · 全軍經驗 +20）', key: 'winter_drill', goldCost: 30, grainCost: 40 },
        { label: '休養生息（全朝歸心 +30 日）', key: 'rest_people' }
      ]
    },
    {
      key: 'rites',
      title: '修明禮樂議',
      speech: '「近歲列國爭伐，禮樂漸弛。若我邦率先修明朝儀，必能收服四方士心。」',
      choices: [
        { label: '頒行禮樂（-30 金 · 聲譽 +4 · 禮法 +2）', key: 'promote_rites', goldCost: 30 },
        { label: '務實省費（國庫 +30 金）', key: 'pragmatic' }
      ]
    }
  ];

  function prepareYearEndCourt(state) {
    const pid = state.playerNationId;
    const nat = state.nations[pid];
    if (!nat || nat.eliminated || state.spectatorMode) return null;
    const templeLvl = (LGZ.Economy && LGZ.Economy.getCapitalTempleLvl) ? LGZ.Economy.getCapitalTempleLvl(state, pid) : 0;
    const court = getCourtTalents(state, pid).filter(t => t.role !== 'monarch');
    // Sort by rank descending (卿 -> 大夫 -> 士 -> 庶 -> 隸)
    court.sort((a, b) => (b.rankIdx ?? 2) - (a.rankIdx ?? 2) || (b.renown || 0) - (a.renown || 0));

    // Elder / highest-rank officer presents Act 2 decree
    const speaker = court[0] || getMonarchTalent(state, pid);
    const grainStatus = nat.grainStatus || 'ok'; // 'ok' | 'yellow' | 'red'
    let decree;
    if (grainStatus === 'yellow' || grainStatus === 'red') {
      decree = COURT_DECREES[0]; // 君臣同儉 prioritized!
    } else {
      const others = COURT_DECREES.slice(1);
      decree = others[Math.floor(Math.random() * others.length)];
    }

    const eligibleIds = [];
    for (const t of court) {
      if (t.pendingReward || (t.renown || 0) >= getRenownThreshold(t)) {
        t.pendingReward = true;
        eligibleIds.push(t.id);
      }
    }

    const courtData = {
      year: getCurrentYear(state),
      nationId: pid,
      step: 1, // 1: 宗廟歲祭, 2: 歲末大議, 3: 論功封賞
      templeLvl,
      ritualChoice: null,
      speakerId: speaker ? speaker.id : null,
      decreeKey: decree.key,
      decreeTitle: decree.title,
      decreeSpeech: decree.speech,
      decreeChoices: decree.choices,
      decreePicked: null,
      eligibleIds,
      rewardChoices: {},
      sealed: false,
      remDays: 30,
      collapsed: false
    };
    state.yearEndCourt = courtData;
    return courtData;
  }

  function applyYearEndCourtDecree(state, nationId, decreeKey, choiceKey, onEvent) {
    const nat = state.nations[nationId];
    if (!nat || nat.eliminated) return '';
    const addGrainCapped = (amt) => {
      const cur = nat.grain || 0;
      const cap = nat.grainCap || 99999;
      nat.grain = Math.max(cur, Math.min(cap, cur + amt));
    };
    if (choiceKey === 'austerity') {
      nat.gold = (nat.gold || 0) + 45;
      addGrainCapped(60);
      for (const t of getCourtTalents(state, nationId)) {
        if (t.role !== 'monarch' && Math.random() < 0.25) t.resentment = Math.min(2, (t.resentment || 0) + 1);
      }
      return '頒行君臣同儉，國庫增 45 金、60 糧。';
    }
    if (choiceKey === 'maintain') {
      if (LGZ.Diplomacy) LGZ.Diplomacy.adjustReputation(state, nationId, 2);
      return '照舊發餉以安百官，聲譽 +2。';
    }
    if (choiceKey === 'fund_agri') {
      nat.gold = Math.max(-9999, (nat.gold || 0) - 35);
      addGrainCapped(110);
      if (LGZ.Diplomacy) LGZ.Diplomacy.adjustReputation(state, nationId, 1);
      return '撥款興農修渠，國庫 -35 金、儲糧 +110、聲譽 +1。';
    }
    if (choiceKey === 'save_gold' || choiceKey === 'pragmatic') {
      nat.gold = (nat.gold || 0) + (choiceKey === 'pragmatic' ? 30 : 25);
      return `節省公帑，國庫增 ${choiceKey === 'pragmatic' ? 30 : 25} 金。`;
    }
    if (choiceKey === 'winter_drill') {
      nat.gold = Math.max(-9999, (nat.gold || 0) - 30);
      nat.grain = Math.max(0, (nat.grain || 0) - 40);
      for (const l of (state.legions || [])) {
        if (!l.disbanded && l.nationId === nationId) {
          if (LGZ.Military && LGZ.Military.addLegionXp) LGZ.Military.addLegionXp(state, l, 20, true, onEvent);
          else l.xp = (l.xp || 0) + 20;
        }
      }
      return '冬狩大閱成禮，全軍經驗 +20。';
    }
    if (choiceKey === 'rest_people') {
      for (const t of getCourtTalents(state, nationId)) {
        if (t.role !== 'monarch') t.devotionRem = (t.devotionRem || 0) + 30;
      }
      return '休養生息，滿朝文武歸心 +30 日。';
    }
    if (choiceKey === 'promote_rites') {
      nat.gold = Math.max(-9999, (nat.gold || 0) - 30);
      if (LGZ.Diplomacy) {
        LGZ.Diplomacy.adjustReputation(state, nationId, 4);
        LGZ.Diplomacy.adjustRitualLaw(state, 2);
      }
      return '修明禮樂，聲譽 +4、天下禮法 +2。';
    }
    return '';
  }

  function finalizeYearEndCourt(state, nationId, rewardChoices, onEvent) {
    const yc = state.yearEndCourt;
    const promoted = [];
    const eligible = (yc && yc.eligibleIds) ? yc.eligibleIds : [];
    for (const tid of eligible) {
      const t = getTalentById(state, tid);
      if (!t || !t.alive || t.nationId !== nationId || t.role === 'idle' || t.role === 'monarch') continue;
      const choice = (rewardChoices && rewardChoices[tid]) || 'stingy';
      const oldRank = t.rankIdx;
      resolveReward(state, tid, choice, onEvent);
      if (t.rankIdx > oldRank) promoted.push(tid);
    }
    if (yc) yc.sealed = true;
    return { promoted };
  }

  function expireYearEndCourt(state, onEvent) {
    const yc = state.yearEndCourt;
    if (!yc || yc.sealed) { state.yearEndCourt = null; return; }
    let affected = 0;
    for (const tid of (yc.eligibleIds || [])) {
      const t = getTalentById(state, tid);
      if (t && t.alive && t.nationId === state.playerNationId && t.role !== 'idle' && t.pendingReward) {
        t.pendingReward = false;
        t.resentment = Math.min(2, (t.resentment || 0) + 1);
        t.devotionRem = 0;
        addTalentLog(state, t, '歲末大朝久懸未決，有功未賞、心生怨懟');
        affected++;
      }
    }
    state.yearEndCourt = null;
    if (onEvent) {
      const nat = state.nations[state.playerNationId];
      onEvent({
        title: affected > 0 ? '歲末大朝逾時未決，有功之臣未獲封賞，朝中漸生微怨' : '歲末大朝逾時自動結束',
        severity: affected > 0 ? 'important' : 'world',
        nodeId: nat ? nat.capitalId : 0,
        nationId: state.playerNationId
      });
    }
  }

  function resolveAiYearEndCourt(state, onEvent) {
    for (const nat of (state.nations || [])) {
      if (nat.eliminated || nat.id === state.playerNationId) continue;
      const eco = (LGZ.Economy && LGZ.Economy.computeNationEconomy) ? LGZ.Economy.computeNationEconomy(state, nat.id) : null;
      let projectedNet = eco ? (eco.goldPerMonth || 0) : 0;
      // 1. Temple ritual if affordable and fiscally healthy
      const templeLvl = (LGZ.Economy && LGZ.Economy.getCapitalTempleLvl) ? LGZ.Economy.getCapitalTempleLvl(state, nat.id) : 0;
      if (templeLvl > 0 && (nat.gold || 0) >= 100 && (nat.grain || 0) >= 60 && projectedNet >= 0 && LGZ.Economy && LGZ.Economy.performTempleRitual) {
        LGZ.Economy.performTempleRitual(state, nat.id, null, { mode: 'temple', fromCourt: true, silent: true });
      }
      // 2. Resolve eligible court officers with fiscal guard against structural payroll deficit
      const isBarb = !!(nat.nomadic || nat.isBarbarian);
      const court = getCourtTalents(state, nat.id).filter(t => t.role !== 'monarch');
      for (const t of court) {
        if (!t.pendingReward && (t.renown || 0) < getRenownThreshold(t)) continue;
        const opts = getRewardOptions(t, isBarb);
        const curSalary = (getRankMeta(t.rankIdx, isBarb) || {}).salary || 0;
        const salaryDelta = opts.nextSalary != null ? Math.max(0, opts.nextSalary - curSalary) : 0;
        const canAffordPromote = (nat.gold || 0) >= 80 && (projectedNet - salaryDelta) >= 4;
        if (opts.mustPromote) {
          resolveReward(state, t.id, 'promote', null);
          projectedNet -= salaryDelta;
        } else if (opts.canPromote && canAffordPromote && (t.rankIdx < 3 || Math.random() < 0.35)) {
          resolveReward(state, t.id, 'promote', null);
          projectedNet -= salaryDelta;
        } else if (opts.generous && (nat.gold || 0) >= opts.generous.gold + 80 && (nat.grain || 0) >= opts.generous.grain + 40 && projectedNet >= 0) {
          resolveReward(state, t.id, 'generous', null);
        } else if (opts.modest && (nat.gold || 0) >= opts.modest.gold + 30 && (nat.grain || 0) >= opts.modest.grain) {
          resolveReward(state, t.id, 'modest', null);
        } else {
          resolveReward(state, t.id, 'stingy', null);
        }
      }
    }
  }

  /* ==================== PERIODIC TICK: RENOWN, LIFESPAN, WILD TURNOVER, ACADEMY SCHOLARS & ASSASSINATION ==================== */
  function tickTalents(state, dt, onEvent) {
    if (!state.talents) return;
    state.talentTickAcc = (state.talentTickAcc || 0) + dt;
    if (state.talentTickAcc < 15) return;
    state.talentTickAcc -= 15;

    const dDays = 15 / (LGZ.DAY_SEC || 1.6667);
    const monthFrac = dDays / 30;


    for (const t of [...state.talents]) {
      if (!t.alive) continue;
      // 0. Devotion (歸心) decay (in game days!)
      if ((t.devotionRem || 0) > 0) {
        t.devotionRem = Math.max(0, t.devotionRem - dDays);
      }
      // 0b. Wild idle turnover tracking
      if (t.role === 'idle') {
        t.idleDays = (t.idleDays || 0) + dDays;
        if (t.idleDays >= 360) {
          t.idleDays -= 360;
          t.idleYears = (t.idleYears || 0) + 1;
          const isProtected = hasRareTrait(t) || t.isExileMonarch;
          const startYr = isProtected ? 8 : 4;
          if (t.idleYears >= startYr) {
            const over = t.idleYears - startYr;
            const hermitProb = over === 0 ? 0.25 : (over === 1 ? 0.50 : 0.80);
            if (Math.random() < hermitProb) {
              t.alive = false;
              t.hermitRetired = true;
              addTalentLog(state, t, '久居在野未遇明主，遂歸隱山林不知所終');
              continue;
            }
          }
        }
      }

      // 1. Hobby tick
      if (t.hobby) {
        t.hobby.remDays = (t.hobby.remDays || 0) - dDays;
        if (t.hobby.remDays <= 0) {
          const hm = HOBBY_MAP[t.hobby.id];
          if (hm && hm.endLog) addTalentLog(state, t, hm.endLog.replace('{pet}', t.hobby.petName || ''));
          t.lastHobbyId = t.hobby.id;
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

      // 2. Passive Renown gain
      if (t.role !== 'idle' && t.role !== 'monarch' && t.nationId >= 0) {
        let renGain = 0;
        if (t.role === 'governor') renGain += 1.2 * monthFrac;
        else if (t.role === 'envoy') renGain += 1.5 * monthFrac;
        if (t.hobby && t.role !== 'retainer') renGain += 0.3 * monthFrac;
        if (renGain > 0) addRenown(state, t, renGain);
      }

      // 3. Natural Aging, Mandatory Retirement Pension & Sudden Death / Old Age
      const age = getTalentAge(state, t);
      t.age = age;
      if (t.role !== 'idle' && t.role !== 'monarch' && t.nationId >= 0 && t.retireAge && age >= t.retireAge) {
        retireTalent(state, t, onEvent);
        continue;
      }
      if (t.suddenDeathAge && age >= t.suddenDeathAge) {
        if (t.role === 'idle') {
          t.alive = false;
        } else {
          // Guard: nomadic Khan death pre-settlement still cleanly succeeds
          killTalent(state, t, t.role === 'monarch'
            ? `國君「${t.name}」突發急病，驟然薨逝！`
            : `「${t.name}」於任上突發急病驟逝`, onEvent, 'illness');
        }
        continue;
      }
      if (t.deathAge && age >= t.deathAge) {
        if (t.role === 'idle') {
          t.alive = false;
        } else {
          killTalent(state, t, t.role === 'monarch'
            ? `國君「${t.name}」年邁壽終，駕崩於宮中`
            : `「${t.name}」年邁壽終，溘然長逝`, onEvent, 'old_age');
        }
        continue;
      }
    }

    // Player resentment coup check (covers ALL court officers including retainer)
    checkResentmentCoup(state, onEvent);

    // Wild talent wandering (遊學遷徙) with Academy Gravity
    const allCities = state.nodes.filter(n => n.level > 0);
    if (allCities.length > 1) {
      for (const t of state.talents) {
        if (!t.alive || t.role !== 'idle') continue;
        t.migrateDays = (t.migrateDays !== undefined ? t.migrateDays : (90 + Math.floor(Math.random() * 90))) - dDays;
        if (t.migrateDays > 0) continue;
        const curNd = state.nodes[t.nodeId];
        let totalW = 0;
        const cands = [];
        for (const c of allCities) {
          if (c.id === t.nodeId) continue;
          const acLvl = (c.buildings || []).filter(b => b.type === 'academy').reduce((s, b) => s + b.level, 0);
          const dist = curNd ? Math.hypot(c.x - curNd.x, c.y - curNd.y) : 300;
          const proxW = dist < 240 ? 2.4 : (dist < 420 ? 1.4 : 0.7);
          const acW = 1 + acLvl * 4.5;
          const w = proxW * acW;
          totalW += w;
          cands.push({ node: c, w, acLvl });
        }
        if (cands.length && totalW > 0) {
          let rRoll = Math.random() * totalW;
          let dest = cands[0];
          for (const cd of cands) {
            rRoll -= cd.w;
            if (rRoll <= 0) { dest = cd; break; }
          }
          t.nodeId = dest.node.id;
          t.nationId = dest.node.ownerId >= 0 ? dest.node.ownerId : -1;
          t.migrateDays = dest.acLvl > 0 ? (150 + Math.floor(Math.random() * 110)) : (85 + Math.floor(Math.random() * 90));
          addTalentLog(state, t, dest.acLvl > 0
            ? `慕學宮文風，遊學遷居「${LGZ.getDisplayName(dest.node)}」`
            : `負笈遊學，行抵「${LGZ.getDisplayName(dest.node)}」`);
          if (dest.node.ownerId === state.playerNationId && dest.acLvl > 0 && onEvent) {
            onEvent({
              title: `在野賢士「${t.name}」慕學宮之名，遊學來投「${LGZ.getDisplayName(dest.node)}」`,
              severity: 'world', nodeId: dest.node.id, nationId: state.playerNationId
            });
          }
        } else {
          t.migrateDays = 100;
        }
      }
    }

    // Academy young scholar attraction (with eviction of oldest non-奇才 idle >= 3 yrs, exempting isExileMonarch)
    let globalWildCnt = state.talents.filter(t => t.alive && t.role === 'idle').length;
    const globalWildCap = Math.max(10, Math.round(allCities.length * 0.85));
    for (const nat of state.nations) {
      if (nat.eliminated) continue;
      const acCities = state.nodes.filter(n => n.ownerId === nat.id && n.level > 0 && n.buildings.some(b => b.type === 'academy'));
      if (!acCities.length) continue;
      nat.scholarTimer = (nat.scholarTimer || 140) - 15;
      if (nat.scholarTimer <= 0) {
        nat.scholarTimer = 180;
        const idleCount = getVisibleIdleTalents(state, nat.id).length;
        if (idleCount < 6) {
          if (globalWildCnt >= globalWildCap) {
            const evictCands = state.talents
              .filter(w => w.alive && w.role === 'idle' && !w.isExileMonarch && !hasRareTrait(w) && (w.idleYears || 0) >= 3)
              .sort((a, b) => (b.idleYears || 0) - (a.idleYears || 0));
            if (evictCands.length) {
              evictCands[0].alive = false;
              evictCands[0].hermitRetired = true;
              globalWildCnt--;
            }
          }
          if (globalWildCnt < globalWildCap) {
            const host = acCities[Math.floor(Math.random() * acCities.length)];
            const isBarb = !!(nat.nomadic || nat.isBarbarian);
            const fresh = createTalent(state, {
              nationId: nat.id,
              nodeId: host.id,
              role: 'idle',
              rankIdx: Math.random() < 0.42 ? 1 : 2,
              renown: 0,
              fromAcademy: true,
              culture: isBarb ? (Math.random() < 0.65 ? 'nomad' : 'huaxia') : 'huaxia'
            });
            globalWildCnt++;
            if (nat.id === state.playerNationId && onEvent) {
              const rm = getRankMetaForNation(state, fresh.rankIdx, nat.id);
              onEvent({
                title: `${LGZ.getDisplayName(host)}學宮舉薦在野賢士「${fresh.name}」（${rm.name}）`,
                severity: 'world', nodeId: host.id, nationId: nat.id
              });
            }
          }
        }
      }
    }

    // Envoy assassination check (spyPct cuts assassination risk!)
    if (LGZ.Diplomacy) {
      for (const ev of [...state.envoys]) {
        if (ev.state !== 'stationed' || ev.mission === 'summit') continue;
        const p = LGZ.Diplomacy.getPair(state, ev.nationId, ev.targetNationId);
        if (!p) continue;
        let risk = 0;
        if (ev.mission === 'spy') risk = 0.0045;
        else if (p.rel <= -35) risk = 0.0020;
        if (risk <= 0) continue;
        const eMods = getEnvoyMods(state, ev);
        const spyProtect = Math.max(0.40, 1 - (eMods.spyPct || 0) * 2.2);
        if (Math.random() >= risk * spyProtect) continue;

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
    getTraitDisplayMeta, getRankMeta, getRankMetaForNation, getRecruitCost, canRecruitTalent,
    getCurrentYear, getTalentAge, getAgeTier, resetTalentMood,
    getRenownThreshold, addRenown, getRewardOptions, resolveReward, getMoodState, getResentmentScale,
    getDismissRepCost, getRetirementPension, dismissTalent, retireTalent, onNationEliminated,
    syncIds, createTalent, rollThreeTraits, isTraitActiveForRole, addTalentLog,
    buildAppointmentQuote, buildMonarchRemark, buildDeathEpitaph,
    getTalentById, getMonarchTalent, getMonarchGovernedCity, getMonarchCommandLegion, getCityGovernor, getLegionGeneral, getEnvoyTalent,
    getCourtTalents, getCourtRetainers, getNodeIdleTalents, getVisibleIdleTalents,
    getTalentSalary, getNationPayrollPerMonth, getNationPayrollPerMin,
    getNationAuraMods, getCityGovMods, getGeneralMods, getEnvoyMods,
    scoreTalentForRole, releaseToRetainer, releaseTalentToIdle, recruitWildTalent, promoteCommoner,
    assignGovernor, assignGeneral, assignEnvoyTalent, replaceEnvoyTalent, autoPickBestIdle,
    initWorldTalents, preparePlayerSuccession, finalizePlayerSuccession, succeedMonarch,
    killTalent, onCityRazed, onCityCaptured, onLegionDestroyed,
    checkResentmentCoup, prepareYearEndCourt, applyYearEndCourtDecree, finalizeYearEndCourt, expireYearEndCourt, resolveAiYearEndCourt,
    tickTalents
  };
})();
