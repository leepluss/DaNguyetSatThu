type Rows = Record<string, Record<string, string>>;

const REWARD: Rows = {
  bloodRage: { name: "Blood Fury", desc1: "Below 50% HP: damage +15%", desc2: "Below 50% HP: damage +30%", desc3: "Below 50% HP: damage +45%" },
  firstStrike: { name: "First Strike", desc1: "Against full HP enemies: damage +25%", desc2: "Against full HP enemies: damage +50%", desc3: "Against full HP enemies: damage +80%" },
  reaper: { name: "Life Reaper", desc1: "Enemies below 30% HP take 15% more damage", desc2: "Enemies below 30% HP take 30% more damage", desc3: "Enemies below 30% HP take 45% more damage" },
  giantSlayer: { name: "Dragon Slayer", desc1: "Damage to elites and bosses +12%", desc2: "Damage to elites and bosses +24%", desc3: "Damage to elites and bosses +36%" },
  comboKeep: { name: "Unbroken Chain", desc1: "Combo lasts 30% longer", desc2: "Combo lasts 60% longer", desc3: "Combo lasts 100% longer" },
  thorns: { name: "Blood Thorns", desc1: "When an enemy hits you, reflect 10 damage", desc2: "When an enemy hits you, reflect 18 damage", desc3: "When an enemy hits you, reflect 28 damage" },
  breath: { name: "Deep Breath", desc1: "Clearing a room heals 5% more max HP", desc2: "Clearing a room heals 10% more max HP", desc3: "Clearing a room heals 15% more max HP" },
  critHeal: { name: "Blood Sip", desc1: "Critical hits heal 1 HP", desc2: "Critical hits heal 2 HP", desc3: "Critical hits heal 3 HP" },
  moonTide: { name: "Moon Tide", desc1: "Each kill charges 3 Blood Moon", desc2: "Each kill charges 5 Blood Moon", desc3: "Each kill charges 8 Blood Moon" },
  frostEdge: {
    name: "Frost Edge",
    desc1: "Hits have a 15% chance to slow enemies by 35% for 1.5s",
    desc2: "Hits have a 25% chance to slow enemies by 35% for 1.5s",
    desc3: "Hits have a 35% chance to slow enemies by 35% for 1.5s",
  },
  venomEdge: { name: "Venom Edge", desc1: "Hits poison for 3 HP per second over 2s", desc2: "Hits poison for 5 HP per second over 2s", desc3: "Hits poison for 8 HP per second over 2s" },
  moonSeal: { name: "Moon Seal", desc1: "Crits have a 40% chance to mark", desc2: "Crits have a 70% chance to mark", desc3: "Crits always mark" },
  bloodBurst: { name: "Blood Burst", desc1: "Slain enemies explode for 15 damage", desc2: "Slain enemies explode for 25 damage", desc3: "Slain enemies explode for 40 damage" },
  frostfire: { name: "Frost and Flame", desc1: "Slowed enemies take 35% more damage" },
  venomShade: { name: "Venom Shade", desc1: "Poisoned enemies count as marked" },
  bloodFeast: { name: "Blood Moon Feast", desc1: "During Blood Eclipse: damage +25%, kill healing tripled" },
  phantomKill: { name: "Phantom Assassin", desc1: "Afterimage blasts always crit and mark enemies" },
  stormChain: { name: "Storm Eye", desc1: "Crits arc lightning to 2 nearby enemies for 40% damage each" },
  deathMark: { name: "Death Verdict", desc1: "Normal enemies below 15% HP are executed on hit" },
  ironThorns: { name: "Iron Thorns", desc1: "Blood Thorns reflect triple damage and stagger enemies" },
  vitality: { name: "Vital Force", desc1: "Max HP +25", desc2: "Max HP +50", desc3: "Max HP +80" },
  edge: { name: "Keen Edge", desc1: "Damage +10%", desc2: "Damage +20%", desc3: "Damage +32%" },
  keenEye: { name: "Hawk Eye", desc1: "Crit chance +10%", desc2: "Crit chance +20%", desc3: "Crit chance +30%" },
  cruelty: { name: "Cruelty", desc1: "Crit damage +25%", desc2: "Crit damage +50%", desc3: "Crit damage +80%" },
  swiftness: { name: "Gale", desc1: "Attack speed +8%", desc2: "Attack speed +16%", desc3: "Attack speed +24%" },
  fleetFoot: { name: "Light Body", desc1: "Move speed +7%", desc2: "Move speed +14%", desc3: "Move speed +21%" },
  bloodthirst: { name: "Bloodthirst", desc1: "Heal 1 HP per kill", desc2: "Heal 2 HP per kill", desc3: "Heal 3 HP per kill" },
  moonHunger: { name: "Moon Hunger", desc1: "Blood Moon charge +20%", desc2: "Blood Moon charge +40%", desc3: "Blood Moon charge +60%" },
  ironSkin: { name: "Iron Skin", desc1: "Damage taken -8%", desc2: "Damage taken -15%", desc3: "Damage taken -22%" },
  crescentSplit: {
    name: "Triple Moon Slash",
    desc1: "Moon Slash splits into 3 waves, side waves deal 40%",
    desc2: "Moon Slash splits into 3 waves, side waves deal 65%",
    desc3: "Moon Slash splits into 5 waves, side waves deal 65%",
  },
  afterimage: {
    name: "Afterimage",
    desc1: "Shadow Step leaves a clone that explodes for 30",
    desc2: "Shadow Step leaves a clone that explodes for 50",
    desc3: "Shadow Step leaves a clone that explodes for 75",
  },
  shadowStep: {
    name: "Chain Step",
    desc1: "One extra dash",
    desc2: "One extra dash, dash recharges 20% faster",
    desc3: "Two extra dashes, dash recharges 20% faster",
  },
  pursuitChain: {
    name: "Endless Pursuit",
    desc1: "Shadow Pursuit chains 1 more target, damage +10%",
    desc2: "Shadow Pursuit chains 2 more targets, damage +20%",
    desc3: "Shadow Pursuit chains 3 more targets, damage +30%",
  },
  whirlStorm: {
    name: "Raging Storm",
    desc1: "Blade Storm 15% wider, damage +20%",
    desc2: "Blade Storm 30% wider, damage +40%",
    desc3: "Blade Storm 45% wider, damage +60%",
  },
  executioner: {
    name: "Executioner",
    desc1: "Marked enemies take 15% more damage",
    desc2: "Marked enemies take 30% more damage",
    desc3: "Marked enemies take 45% more damage",
  },
  backstabber: { name: "Assassin", desc1: "Backstab bonus +20%", desc2: "Backstab bonus +40%", desc3: "Backstab bonus +60%" },
  finisherWave: {
    name: "Sickle Wind",
    desc1: "The fourth hit fires a blade wave (60%)",
    desc2: "The fourth hit fires a blade wave (100%)",
    desc3: "The fourth hit fires a blade wave (140%)",
  },
  longEclipse: {
    name: "Long Eclipse",
    desc1: "Blood Eclipse lasts 2 seconds longer",
    desc2: "Blood Eclipse lasts 4 seconds longer",
    desc3: "Blood Eclipse lasts 6 seconds longer",
  },
  orb_fire: {
    name: "Fire Wheel",
    desc1: "A fire orb circles you, dealing 13 per touch",
    desc2: "Fire orb deals 19 per touch",
    desc3: "Fire orb deals 26 per touch",
  },
  orb_ice: {
    name: "Ice Wheel",
    desc1: "Ice orb deals 10 and slows by 30% for 2 seconds",
    desc2: "Ice orb deals 14 and slows by 40% for 2.5 seconds",
    desc3: "Ice orb deals 19 and slows by 50% for 3 seconds",
  },
  orb_lightning: {
    name: "Thunder Wheel",
    desc1: "Lightning orb deals 9 and jumps to 1 nearby enemy",
    desc2: "Lightning orb deals 13 and jumps to 2 nearby enemies",
    desc3: "Lightning orb deals 18 and jumps to 3 nearby enemies",
  },
  orb_poison: {
    name: "Venom Wheel",
    desc1: "Poison orb deals 5 and drains 5 HP per second for 3 seconds",
    desc2: "Poison orb deals 7 and drains 8 HP per second for 3 seconds",
    desc3: "Poison orb deals 9 and drains 12 HP per second for 3 seconds",
  },
  orb_shadow: {
    name: "Shade Wheel",
    desc1: "Shadow orb deals 8 and marks enemies",
    desc2: "Shadow orb deals 12 and marks enemies",
    desc3: "Shadow orb deals 17 and marks enemies",
  },
  mend: { name: "Second Wind", desc1: "Instantly heal 30% of max HP" },
};

const TRAIT: Rows = {
  blackRoots: { name: "Black Roots", desc: "Roots burst from the ground at intervals. Move when you see the warning ring." },
  hungryMoon: { name: "Hungry Moon", desc: "Monsters are 12% faster. The Blood Moon gauge fills 30% faster." },
  thickBark: { name: "Thick Bark", desc: "Monsters have 20% more HP." },
  bloodFrenzy: { name: "Blood Frenzy", desc: "Monsters hit 15% harder but have 10% less HP." },
  crystalVeins: { name: "Crystal Veins", desc: "Crystal spikes erupt underfoot at intervals. Move when you see the warning ring." },
  echo: { name: "Echo", desc: "Monsters hit 10% harder. The Blood Moon gauge fills 20% faster." },
  risingTide: { name: "Rising Tide", desc: "Columns of black water rise underfoot at intervals, wider than the roots." },
  heavyWater: { name: "Heavy Water", desc: "Monsters have 15% more HP but are 5% slower." },
  training: { name: "Training", desc: "Monsters are weaker and slower. The Blood Moon gauge fills three times faster. Time slows down whenever a new lesson appears." },
};

const STAGE: Rows = {
  "1-1": { name: "Black Root Forest 1-1" },
  "1-2": { name: "Black Root Forest 1-2" },
  "1-3": { name: "Black Root Forest 1-3" },
  "2-1": { name: "Crystal Caverns 2-1" },
  "2-2": { name: "Crystal Caverns 2-2" },
  "2-3": { name: "Crystal Caverns 2-3" },
  "3-1": { name: "Sunken Citadel 3-1" },
  "3-2": { name: "Sunken Citadel 3-2" },
  "3-3": { name: "Sunken Citadel 3-3" },
  tut: { name: "Training Ground" },
};

const CHAPTER: Rows = {
  "1": {
    name: "Black Root Forest",
    blurb: "The first layer of the Abyss. Roots bore through stone, and glowing fungi light the way for hunter and prey alike.",
  },
  "2": {
    name: "Crystal Caverns",
    blurb: "The second layer of the Abyss. Teal stone grows into forests, and every facet reflects a forgotten face.",
  },
  "3": {
    name: "Sunken Citadel",
    blurb: "The third layer of the Abyss. A fortress drowned in black water, its bell still tolling the watch though no one stands guard.",
  },
};

const STAT: Rows = {
  hp: { name: "HP" },
  dmgPct: { name: "Damage" },
  critPct: { name: "Crit chance" },
  critDmgPct: { name: "Crit damage" },
  drPct: { name: "Damage reduction" },
  gaugePct: { name: "Blood Moon charge" },
  movePct: { name: "Move speed" },
  killHeal: { name: "Heal on kill" },
  roomHealPct: { name: "Heal after each room" },
  goldPct: { name: "Gold gain" },
};

const RARITY: Rows = {
  common: { name: "Common" },
  fine: { name: "Fine" },
  rare: { name: "Rare" },
  epic: { name: "Epic" },
  legend: { name: "Legendary" },
};

const SLOT: Rows = {
  weapon: { name: "Weapon" },
  helm: { name: "Helm" },
  armor: { name: "Armor" },
  gloves: { name: "Gloves" },
  boots: { name: "Boots" },
  charm: { name: "Charm" },
};

function flatten(kind: string, rows: Rows, out: Record<string, string>): void {
  for (const [id, fields] of Object.entries(rows)) {
    for (const [field, text] of Object.entries(fields)) out[`data.${kind}.${id}.${field}`] = text;
  }
}

export const DATA_EN: Record<string, string> = {};
flatten("reward", REWARD, DATA_EN);
flatten("trait", TRAIT, DATA_EN);
flatten("stage", STAGE, DATA_EN);
flatten("chapter", CHAPTER, DATA_EN);
flatten("stat", STAT, DATA_EN);
flatten("rarity", RARITY, DATA_EN);
flatten("slot", SLOT, DATA_EN);
