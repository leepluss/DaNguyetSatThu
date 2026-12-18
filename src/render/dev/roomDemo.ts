import { SANDBOX_ARENA } from "../../data/arenas";
import type { ChapterTheme } from "../../data/chapters";
import type { RoomKind } from "../../data/stages";
import type { EnemyEntity } from "../../sim/core/entity";
import { SimEventBus, type SimEvent } from "../../sim/core/events";
import { Renderer } from "../renderer";
import { parseShadowMode } from "../shadows";
import { FakeSim } from "./fakeSim";

const params = new URLSearchParams(location.search);
const canvas = document.getElementById("view") as HTMLCanvasElement;
const sim = new FakeSim();
const bus = new SimEventBus();
const renderer = new Renderer(canvas, sim, { ...SANDBOX_ARENA, halfSize: 13 });
renderer.attach(bus);
const shadow = parseShadowMode(params.get("shadow"));
if (shadow) renderer.setShadowMode(shadow);

const emit = (e: SimEvent): void => bus.dispatch([e]);
const player = sim.addPlayer(0, -9.5);
emit({ type: "spawn", tick: sim.tick, id: player.id, kind: "player", x: player.x, z: player.z });
const enemies: EnemyEntity[] = [];
function spawnEnemies(H: number, kind: RoomKind): void {
  for (const e of enemies) {
    sim.remove(e.id);
    emit({ type: "despawn", tick: sim.tick, id: e.id, reason: "removed" });
  }
  enemies.length = 0;
  const add = (x: number, z: number, arch: string, r: number): EnemyEntity => {
    const e = sim.addEnemy(x, z, arch, r);
    enemies.push(e);
    emit({ type: "spawn", tick: sim.tick, id: e.id, kind: "enemy", x, z });
    return e;
  };
  const z0 = -H + 9;
  if (kind === "boss") {
    const boss = add(0, z0 + 4, "boss", 1.6);
    if (params.get("armor") === "1") boss.armor = boss.maxArmor = 300;
    if (params.get("elite") === "1") add(4.5, z0 + 3, "elite", 0.9);
  }
  else {
    add(-2.5, z0, "swarm", 0.45);
    add(-1, z0 + 1, "swarm", 0.45);
    add(1, z0 + 0.6, "swarm", 0.45);
    add(3, z0 + 1.8, "shooter", 0.45);
    if (kind === "elite") add(0, z0 + 4, "elite", 0.9);
    else add(-4.5, z0 + 3, "charger", 0.6);
  }
}

let half = 13;
let kind: RoomKind = "normal";
let theme: ChapterTheme = (["forest", "crystal", "sunken"] as const).find((t) => t === params.get("theme")) ?? "forest";
let lastVariant = Number(params.get("variant") ?? 1);
let themeLoadMs = 0;

async function setTheme(t: ChapterTheme): Promise<void> {
  theme = t;
  const t0 = performance.now();
  const p = renderer.setTheme(t);
  enterRoom(half, kind, lastVariant);
  await p;
  themeLoadMs = Math.round(performance.now() - t0);
}

function enterRoom(h: number, k: RoomKind, variant: number): void {
  lastVariant = variant;
  half = h;
  kind = k;
  sim.arenaHalfSize = h;
  player.prevX = player.x;
  player.prevZ = player.z;
  player.x = 0;
  player.z = -h + 3.5;
  emit({ type: "roomEnter", tick: sim.tick, index: 0, total: 10, kind: k, halfSize: h, variant });
  renderer.setFollowTarget(player.id);
  renderer.playHeroDrop(player.id);
  spawnEnemies(h, k);
  if (params.get("cam") === "far") renderer.scene.fogDensity = 0.009;
}

function spawnMany(n: number): void {
  const cols = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const x = ((i % cols) / (cols - 1 || 1) - 0.5) * (half * 1.5);
    const z = (Math.floor(i / cols) / (cols - 1 || 1) - 0.5) * (half * 1.5);
    const arch = i % 5 === 0 ? "shooter" : i % 7 === 0 ? "charger" : "swarm";
    const e = sim.addEnemy(x, z, arch, 0.45);
    enemies.push(e);
    emit({ type: "spawn", tick: sim.tick, id: e.id, kind: "enemy", x, z });
  }
}

function runStart(stageId: string): void {
  emit({ type: "runStart", tick: sim.tick, stageId, roomTotal: 10, traits: [] });
}

function openDoor(): void {
  emit({ type: "doorOpen", tick: sim.tick, x: 0, z: half - 1.2 });
}

function killOne(): void {
  const e = enemies.shift();
  if (!e) return;
  emit({ type: "hit", tick: sim.tick, sourceId: player.id, targetId: e.id, damage: 99, crit: false, x: e.x, z: e.z, dirX: 0, dirZ: 1, moveId: "atk1", weight: 1, backstab: false, marked: false, armored: false, killed: true });
  sim.remove(e.id);
  emit({ type: "despawn", tick: sim.tick, id: e.id, reason: "killed" });
}

function setStatus(on: boolean): void {
  enemies.forEach((e, i) => {
    e.slowTicks = on && i % 2 === 0 ? 300 : 0;
    e.poisonTicks = on && i % 2 === 1 ? 300 : 0;
  });
}

function setPhase2(on: boolean): void {
  for (const e of enemies) if (e.archetype === "boss") e.bossPhase = on ? 2 : 1;
}

if (params.get("cam") === "far") {
  renderer.cameraRig.camera.radius = 46;
}

let last = performance.now();
renderer.engine.runRenderLoop(() => {
  const now = performance.now();
  const dt = (now - last) / 1000;
  last = now;
  sim.tick++;
  renderer.renderFrame(0.5, dt);
  for (const e of sim.entities()) {
    e.prevX = e.x;
    e.prevZ = e.z;
    if (e.kind === "enemy") e.stateTick++;
  }
  if (params.get("cam") === "far") {
    renderer.cameraRig.snapTo(0, 0);
    renderer.scene.fogDensity = 0.009;
  }
});

const buttons = document.getElementById("buttons")!;
const button = (label: string, fn: () => void): void => {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = fn;
  buttons.appendChild(b);
};
let v = 1;
for (const t of ["forest", "crystal", "sunken"] as const) button(`Chủ đề ${t}`, () => void setTheme(t));
for (const [h, k] of [[13, "normal"], [15, "normal"], [16, "elite"], [17, "elite"], [18, "boss"]] as const) {
  button(`Phòng ${h} ${k}`, () => enterRoom(h, k, v++ * 7919));
}
for (const q of ["low", "mid", "high"] as const) button(`Chất lượng ${q}`, () => renderer.setQuality(q));
button("Mở cửa", openDoor);
button("Giết một con", killOne);
button("Bật, tắt băng và độc", () => setStatus(!(enemies[0]?.slowTicks ?? 0)));
button("Boss giai đoạn 2", () => setPhase2(true));
const statsEl = document.getElementById("stats")!;
setInterval(() => {
  const s = renderer.stats();
  const a = renderer.arenaStats();
  statsEl.textContent = `draw ${s.drawCalls}  fps ${s.fps}\nmesh ${s.activeMeshes}  xác ${s.corpses}\nphòng ${half} ${kind} ${theme}\nđạo cụ ${a.propMeshes} lưới ${a.propInstances} bản\ntam giác ${Math.round(renderer.scene.getActiveIndices() / 3)}`;
}, 500);

const variant = lastVariant;
const startKind = (params.get("kind") ?? "normal") as RoomKind;
const startHalf = Number(params.get("half") ?? 13);
const demo = {
  ready: false,
  enterRoom,
  openDoor,
  killOne,
  setStatus,
  setPhase2,
  renderer,
  setTheme,
  spawnMany,
  runStart,
  stats: () => renderer.stats(),
  report: () => ({
    ...renderer.stats(),
    tris: Math.round(renderer.scene.getActiveIndices() / 3),
    arena: renderer.arenaStats(),
    themeLoadMs,
  }),
};
(window as unknown as { __demo: typeof demo }).__demo = demo;

if (params.get("panel") === "0") document.getElementById("panel")!.style.display = "none";
const quality = params.get("quality");
if (quality === "low" || quality === "mid" || quality === "high") renderer.setQuality(quality);

void Promise.all([renderer.ready, renderer.enemyAssets.ready]).then(async () => {
  const t0 = performance.now();
  const themeReady = renderer.setTheme(theme);
  if (params.get("kill") === "1") {
    enterRoom(14, "normal", 3);
    killOne();
  }
  enterRoom(startHalf, startKind, variant);
  if (params.has("px") || params.has("pz")) {
    player.x = player.prevX = Number(params.get("px") ?? 0);
    player.z = player.prevZ = Number(params.get("pz") ?? player.z);
    renderer.setFollowTarget(player.id);
  }
  if (params.get("status") === "1") setStatus(true);
  if (params.get("phase2") === "1") setPhase2(true);
  await themeReady;
  if (params.get("door") === "1") openDoor();
  themeLoadMs = Math.round(performance.now() - t0);
  window.setTimeout(() => {
    demo.ready = true;
  }, 1800);
});
