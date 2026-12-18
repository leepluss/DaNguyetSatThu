import { readFileSync } from "node:fs";
import "@babylonjs/core/Animations/animatable";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { registerGltfLoader } from "../loaders";
import { pruneConstantChannels } from "./pruneAnims";

registerGltfLoader();

const DIR = "public/assets/enemies/";
const SAMPLES = [0, 0.13, 0.37, 0.5, 0.71, 0.99];

function pose(nodes: TransformNode[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const n of nodes) {
    const q = n.rotationQuaternion;
    out.set(n.name, [...n.position.asArray(), ...(q ? q.asArray() : n.rotation.asArray()), ...n.scaling.asArray()]);
  }
  return out;
}

describe("bỏ kênh hằng trên model quái thật giữ nguyên tư thế", () => {
  const manifest = JSON.parse(readFileSync(`${DIR}manifest.json`, "utf8")) as { archetypes: Record<string, { file: string }> };
  const files = [...new Set(Object.values(manifest.archetypes).map((a) => a.file))];
  let prunedTotal = 0;

  for (const file of files) {
    it(file, async () => {
      const engine = new NullEngine();
      const bytes = new Uint8Array(readFileSync(DIR + file));
      const a = await LoadAssetContainerAsync(bytes, new Scene(engine), { pluginExtension: ".glb" });
      const b = await LoadAssetContainerAsync(bytes, new Scene(engine), { pluginExtension: ".glb" });
      prunedTotal += pruneConstantChannels(b.animationGroups);
      let worst = 0;
      let where = "";
      a.animationGroups.forEach((ga, gi) => {
        const gb = b.animationGroups[gi]!;
        for (const t of SAMPLES) {
          const f = ga.from + (ga.to - ga.from) * t;
          for (const g of [ga, gb]) {
            g.start(false, 1, g.from, g.to);
            g.goToFrame(f);
            g.pause();
          }
          const pb = pose(b.transformNodes);
          for (const [name, va] of pose(a.transformNodes)) {
            const vb = pb.get(name)!;
            va.forEach((x, i) => {
              const d = Math.abs(x - vb[i]!);
              if (d > worst) {
                worst = d;
                where = `${ga.name} t=${t} ${name}[${i}]`;
              }
            });
          }
          ga.stop();
          gb.stop();
        }
      });
      expect(worst, where).toBeLessThan(1e-4);
      engine.dispose();
    }, 60000);
  }

  it("model người có kênh hằng thì thật sự được bỏ bớt", () => {
    expect(prunedTotal).toBeGreaterThan(1000);
  });
});
