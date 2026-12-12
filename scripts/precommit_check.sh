#!/usr/bin/env bash
# ==============================================================================
# 《列國輿圖》Pre-Commit Standard Check (Steps 1-6)
# Usage: bash scripts/precommit_check.sh
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

JSC="/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc"
if [ ! -x "$JSC" ]; then
  echo "[FAIL] JavaScriptCore (jsc) not found at $JSC"
  exit 1
fi

PASS_COUNT=0
pass() { PASS_COUNT=$((PASS_COUNT + 1)); echo "[PASS] $1"; }
fail() { echo "[FAIL] $1"; exit 1; }

echo "============================================================"
echo "《列國輿圖》Pre-Commit Standard Check"
echo "============================================================"

# ------------------------------------------------------------------------------
# Step 1: Syntax Gate (all js/*.js + index.html inline script)
# ------------------------------------------------------------------------------
echo ""
echo "--- [1/6] Syntax Gate ---"
JS_COUNT=0
for f in js/*.js; do
  "$JSC" -e "new Function(read('$f'))" >/dev/null || fail "Syntax error in $f"
  JS_COUNT=$((JS_COUNT + 1))
done
INLINE_TMP="$(mktemp /tmp/lgz_inline_XXXXXX.js)"
awk '/^<script>$/{f=1;next}/^<\/script>$/{f=0}f' index.html > "$INLINE_TMP"
"$JSC" -e "new Function(read('$INLINE_TMP'))" >/dev/null || { rm -f "$INLINE_TMP"; fail "Syntax error in index.html inline <script>"; }
rm -f "$INLINE_TMP"
pass "Syntax check passed ($JS_COUNT JS files + index.html inline script)"

# ------------------------------------------------------------------------------
# Step 2: Version Consistency Gate
# ------------------------------------------------------------------------------
echo ""
echo "--- [2/6] Version Consistency Gate ---"
VER="$("$JSC" -e "print(JSON.parse(read('version.json')).v)" | tr -d '[:space:]')"
[ -n "$VER" ] || fail "Cannot read version from version.json"

grep -q "content=\"$VER\"" index.html || fail "index.html meta app-version != $VER"
grep -q "v$VER" README.md || fail "README.md missing v$VER"
grep -q "?v=$VER" manifest.webmanifest || fail "manifest.webmanifest missing ?v=$VER"
grep -q "v: '$VER'" js/economy.js || fail "js/economy.js save version != $VER"
grep -q "v$VER" css/mobile.css || fail "css/mobile.css header missing v$VER"

# Check no mismatched ?v= query strings in index.html or manifest.webmanifest
BAD_QS="$(grep -Eo '\?v=[0-9]+\.[0-9]+\.[0-9]+' index.html manifest.webmanifest | grep -v "?v=$VER" || true)"
if [ -n "$BAD_QS" ]; then
  fail "Stale ?v= asset query strings found: $BAD_QS"
fi
pass "All version files synchronized at v$VER"

# ------------------------------------------------------------------------------
# Step 3 & Step 4: 50-Run Game Simulation + Core Regressions + Legacy Save Check
# ------------------------------------------------------------------------------
echo ""
echo "--- [3/6 & 4/6] 50-Run Simulation + Core Regressions + Legacy Save Compatibility ---"
"$JSC" -e "
globalThis.window = globalThis;
globalThis.localStorage = {
  _d: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null; },
  setItem(k, v) { this._d[k] = String(v); },
  removeItem(k) { delete this._d[k]; }
};
load('js/tokens.js');
load('js/names.js');
load('js/portraits.js');
load('js/talents.js');
load('js/summit_texts.js');
load('js/economy.js');
load('js/diplomacy.js');
load('js/military.js');

const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAIL: ' + msg); };
const noop = () => {};

// Helper: build a realistic multi-nation playable state for simulation
function makeSimState(seed) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const personalities = ['hegemon', 'virtuous', 'guardian', 'opportunist', 'raider'];
  const nCount = 4 + (seed % 4); // 4-7 nations (id 0 = Suzerain)
  const nations = [];
  const nodes = [];
  const edges = [];

  for (let i = 0; i < nCount; i++) {
    const isSuz = i === 0;
    const isBarb = i === nCount - 1 && (seed % 3 === 0);
    nations.push({
      id: i,
      name: isSuz ? '大周王廷' : (isBarb ? '北狄部' : ('列國' + i)),
      char: isSuz ? '周' : (isBarb ? '狄' : String.fromCharCode(0x9f00 + i)),
      color: '#6b4c2a',
      isPlayer: i === 1,
      isSuzerain: isSuz,
      isBarbarian: isBarb,
      nomadic: isBarb,
      eliminated: false,
      personality: personalities[(seed + i) % personalities.length],
      gold: 450 + Math.floor(rnd() * 350),
      grain: 600 + Math.floor(rnd() * 400),
      grainCap: 2000,
      grainStatus: 'ok',
      reputation: 50,
      capitalId: i * 2,
      royalPardonUntil: 0,
      royalBanUntil: 0,
      tributeTimer: 0
    });
  }

  const nodeTotal = nCount * 2 + 2;
  for (let ni = 0; ni < nodeTotal; ni++) {
    const owner = ni < nCount * 2 ? Math.floor(ni / 2) : -1;
    const isCap = owner >= 0 && ni === owner * 2;
    nodes.push({
      id: ni,
      baseName: '邑' + ni,
      name: '邑' + ni,
      kind: owner >= 0 ? 'city' : 'wild',
      level: isCap ? 2 : (owner >= 0 ? 1 : 0),
      ownerId: owner,
      x: 100 + (ni % 5) * 140,
      y: 100 + Math.floor(ni / 5) * 140,
      pop: owner >= 0 ? (isCap ? 2400 : 1200) : 0,
      localGrain: owner >= 0 ? 300 : 0,
      defenseVal: owner >= 0 ? 120 : 0,
      buildings: isCap ? [{ type: 'farm', level: 1 }, { type: 'barracks', level: 1 }] : (owner >= 0 ? [{ type: 'farm', level: 1 }] : []),
      neighbors: [],
      task: null,
      queue: [],
      biome: 'plains',
      fertility: 1.0,
      tradeVal: 1.0
    });
  }
  for (let ni = 0; ni < nodeTotal - 1; ni++) {
    edges.push({ a: ni, b: ni + 1, dist: 120, roadType: 'road' });
    nodes[ni].neighbors.push(ni + 1);
    nodes[ni + 1].neighbors.push(ni);
    if (ni + 2 < nodeTotal) {
      edges.push({ a: ni, b: ni + 2, dist: 165, roadType: 'road' });
      nodes[ni].neighbors.push(ni + 2);
      nodes[ni + 2].neighbors.push(ni);
    }
  }

  const state = {
    running: true,
    speed: 1,
    elapsedSec: 0,
    year: 770,
    season: 0,
    ritualLaw: 45 + (seed % 40),
    ritualPace: ['slow', 'standard', 'fast'][seed % 3],
    playerNationId: 1,
    nations,
    nodes,
    edges,
    legions: [],
    battles: {},
    diplomacy: {},
    alliances: [],
    envoys: [],
    talents: [],
    events: [],
    chronicle: [],
    fogMode: 'open',
    aiDiff: ['gentle', 'standard', 'harsh'][seed % 3]
  };

  LGZ.Diplomacy.initDiplomacy(state);
  if (LGZ.Talents && LGZ.Talents.initTalents) LGZ.Talents.initTalents(state);
  if (LGZ.Military.initMinorGarrisons) LGZ.Military.initMinorGarrisons(state);
  return state;
}

// --- Step 3: 50-run multi-season simulation ---
const SIM_RUNS = 50;
const STEPS_PER_RUN = 24; // 24 ticks * 12s = 288s (~172 game days per run)
const SIM_DT = 12;
let totalBattles = 0;
let totalLegions = 0;

for (let run = 1; run <= SIM_RUNS; run++) {
  const st = makeSimState(1000 + run * 79);
  const cfg = { aiDiff: st.aiDiff };
  // Give player & an AI a starting legion to exercise combat/logistics/upkeep
  LGZ.Military.createLegion(st, 1, st.nations[1].capitalId, { inf: 1, arc: 1 }, '', noop, noop, LGZ.LEGION_TRAITS[run % 4].id);
  LGZ.Military.createLegion(st, 2, st.nations[2].capitalId, { inf: 1, arc: 1 }, '', noop, noop);

  for (let step = 0; step < STEPS_PER_RUN; step++) {
    st.elapsedSec += SIM_DT;
    LGZ.Economy.tickEconomy(st, SIM_DT, noop);
    LGZ.Diplomacy.tickDiplomacy(st, SIM_DT, noop);
    if (LGZ.Talents && LGZ.Talents.tickTalents) LGZ.Talents.tickTalents(st, SIM_DT, noop);
    LGZ.Military.tickMilitary(st, SIM_DT, noop);
    LGZ.Military.tickAI(st, SIM_DT, noop, cfg);

    assert(Number.isFinite(st.ritualLaw) && st.ritualLaw >= 0 && st.ritualLaw <= 100, 'Run ' + run + ' ritualLaw invalid: ' + st.ritualLaw);
    for (const nat of st.nations) {
      if (!nat) continue;
      assert(Number.isFinite(nat.gold), 'Run ' + run + ' nation ' + nat.id + ' gold NaN/Inf');
      assert(Number.isFinite(nat.grain), 'Run ' + run + ' nation ' + nat.id + ' grain NaN/Inf');
      assert(Number.isFinite(nat.reputation), 'Run ' + run + ' nation ' + nat.id + ' rep NaN/Inf');
    }
    for (const nd of st.nodes) {
      assert(Number.isFinite(nd.pop) && nd.pop >= 0, 'Run ' + run + ' node ' + nd.id + ' pop invalid: ' + nd.pop);
    }
    for (const leg of st.legions) {
      if (leg.disbanded) continue;
      const tr = LGZ.Military.totalTroops(leg.troops);
      assert(Number.isFinite(tr) && tr >= 0, 'Run ' + run + ' legion ' + leg.id + ' troops invalid');
      assert(Number.isFinite(leg.grain), 'Run ' + run + ' legion ' + leg.id + ' grain NaN/Inf');
    }
  }
  totalBattles += Object.keys(st.battles || {}).length;
  totalLegions += st.legions.filter(l => !l.disbanded).length;
}
print('[PASS] 50-run simulation completed (0 crashes, 0 NaN/Inf, active legions=' + totalLegions + ', active battles=' + totalBattles + ')');

// --- Step 4A: Core Rule Regressions ---
// 1. Diplomacy orthodox ritual law gating
const stDip = makeSimState(42);
stDip.ritualLaw = 60;
const p03 = LGZ.Diplomacy.getPair(stDip, 0, 3);
p03.vassal = false; // make nation 3 an un-enfeoffed independent minor
const p13 = LGZ.Diplomacy.getPair(stDip, 1, 3);
p13.atWar = true;
LGZ.Diplomacy.executeTreaty(stDip, 1, 3, 'truce', 0);
assert(stDip.ritualLaw === 60, 'Truce with un-enfeoffed minor raised ritualLaw');
LGZ.Diplomacy.executeTreaty(stDip, 1, 3, 'alliance', 0);
assert(stDip.ritualLaw === 60, 'Alliance with un-enfeoffed minor raised ritualLaw');
const p12 = LGZ.Diplomacy.getPair(stDip, 1, 2);
p12.atWar = true;
LGZ.Diplomacy.executeTreaty(stDip, 1, 2, 'truce', 0);
assert(stDip.ritualLaw === 61, 'Truce between orthodox vassals failed to raise ritualLaw');

// 2. Economy cancelActiveTask full refund (gold + grain + corveePop) & queue advance
const stEco = makeSimState(99);
const nd0 = stEco.nodes[stEco.nations[1].capitalId];
stEco.nations[1].gold = 100;
stEco.nations[1].grain = 200;
nd0.pop = 1000;
nd0.task = { kind: 'upgrade_bldg', buildingType: 'farm', slotIdx: 0, cost: 80, grainCost: 50, corveePop: 60, elapsed: 10, duration: 40 };
nd0.queue = [{ kind: 'build', buildingType: 'market', cost: 60, grainCost: 30, corveePop: 40, elapsed: 0, duration: 30 }];
assert(LGZ.Economy.cancelActiveTask(stEco, nd0, 1, noop) === true, 'cancelActiveTask failed');
assert(stEco.nations[1].gold === 180 && stEco.nations[1].grain === 250 && nd0.pop === 1060, 'cancelActiveTask refund mismatch');
assert(nd0.task && nd0.task.buildingType === 'market', 'cancelActiveTask did not advance queue');

// 3. Military player traitId & AI pickAiLegionTrait
const stMil = makeSimState(77);
stMil.nations[1].gold = 5000; stMil.nations[2].gold = 5000;
stMil.nations[2].personality = 'hegemon';
const pLeg = LGZ.Military.createLegion(stMil, 1, stMil.nations[1].capitalId, { inf: 1, arc: 1 }, '虎賁', noop, noop, 'swift');
assert(pLeg && pLeg.trait && pLeg.trait.id === 'swift', 'Player traitId selection failed');
const aiLeg = LGZ.Military.createLegion(stMil, 2, stMil.nations[2].capitalId, { inf: 1, arc: 1 }, '', noop, noop);
assert(aiLeg && aiLeg.trait && aiLeg.trait.id === 'breaker', 'AI contextual trait selection failed');
print('[PASS] Core rule regressions passed (diplomacy ritual gate, task refund, legion traits)');

// --- Step 4B: Legacy Save Compatibility ---
const stLegacy = makeSimState(555);
// Strip newer fields to simulate a v1.4.x / v1.5.0 save payload
delete stLegacy.ritualPace;
for (const l of stLegacy.legions) delete l.trait;
for (const nd of stLegacy.nodes) { delete nd.queue; }
assert(LGZ.Economy.saveToSlot('precommit_test', stLegacy) === true, 'saveToSlot failed');
const loaded = LGZ.Economy.loadFromSlot('precommit_test');
assert(loaded && loaded.v === '$VER', 'Loaded save version mismatch');
LGZ.Economy.tickEconomy(stLegacy, 10, noop);
LGZ.Diplomacy.tickDiplomacy(stLegacy, 10, noop);
LGZ.Military.tickMilitary(stLegacy, 10, noop);
LGZ.Economy.deleteSlot('precommit_test');
print('[PASS] Legacy save compatibility check passed');
"

# ------------------------------------------------------------------------------
# Step 5: Cross-Device UI & Collision Sanity Check
# ------------------------------------------------------------------------------
echo ""
echo "--- [5/6] Cross-Device UI Sanity Check ---"
grep -q "pointer-events: auto;" css/mobile.css || fail "css/mobile.css missing pointer-events: auto"
grep -q "#march-mode-pill" css/mobile.css || fail "css/mobile.css missing #march-mode-pill phone override"
grep -q "#event-history-panel" css/mobile.css || fail "css/mobile.css missing #event-history-panel phone override"
grep -q "#music-popover" css/mobile.css || fail "css/mobile.css missing #music-popover phone override"
grep -q "#monarch-toast" css/mobile.css || fail "css/mobile.css missing #monarch-toast phone override"
grep -q "closeOtherMobilePanels" js/main.js || fail "js/main.js missing closeOtherMobilePanels"
if grep -q "ios-pwa-notch-guard #top-bar" css/mobile.css; then
  fail "Obsolete ios-pwa-notch-guard 46px offset still present in css/mobile.css"
fi
pass "Cross-device UI & collision guards verified"

# ------------------------------------------------------------------------------
# Step 6: Git Workspace Cleanliness
# ------------------------------------------------------------------------------
echo ""
echo "--- [6/6] Git Workspace Cleanliness ---"
JUNK="$(git status --porcelain | grep -E '\.DS_Store|\.tmp$|\.bak$' || true)"
if [ -n "$JUNK" ]; then
  fail "Junk files detected in git status: $JUNK"
fi
git status --short
pass "Git workspace clean (no junk/temp files)"

echo ""
echo "============================================================"
echo "ALL PRE-COMMIT CHECKS PASSED for v$VER!"
echo "============================================================"
