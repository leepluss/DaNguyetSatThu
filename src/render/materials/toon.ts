import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Material } from "@babylonjs/core/Materials/material";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";

const TOON_GLSL = `
vec3 nstToon(vec3 d) {
  float l = dot(d, vec3(0.3, 0.59, 0.11));
  if (l < 1e-4) return d;
  // Bậc: tối 0.24, giữa 0.56, sáng 1.0, chói 1.2. Mép chuyển ngắn để không răng cưa.
  float q = 0.24 * smoothstep(0.02, 0.2, l) + 0.32 * smoothstep(0.32, 0.38, l) + 0.44 * smoothstep(0.72, 0.78, l) + 0.2 * smoothstep(1.25, 1.35, l);
  return d * (q / l);
}
`;

export class ToonPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, "NstToon", 200, { NST_TOON: false });
    this._enable(true);
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["NST_TOON"] = true;
  }

  override getClassName(): string {
    return "NstToonPlugin";
  }

  override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: TOON_GLSL,
      "!vec3 finalDiffuse=": "diffuseBase=nstToon(diffuseBase);vec3 finalDiffuse=",
    };
  }
}

export function createToonMaterial(scene: Scene, name: string, albedo: BaseTexture | null, color?: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  if (albedo) m.diffuseTexture = albedo;
  m.diffuseColor = color ?? Color3.White();
  m.specularColor = new Color3(0.06, 0.06, 0.07);
  m.specularPower = 24;
  new ToonPlugin(m);
  return m;
}

export function toonFromGltf(scene: Scene, old: Material): StandardMaterial {
  const m = createToonMaterial(scene, `${old.name}_toon`, albedoOf(old), albedoColorOf(old));
  const src = old as unknown as { bumpTexture?: BaseTexture | null; invertNormalMapX?: boolean; invertNormalMapY?: boolean };
  if (src.bumpTexture) {
    m.bumpTexture = src.bumpTexture;
    m.invertNormalMapX = !!src.invertNormalMapX;
    m.invertNormalMapY = !!src.invertNormalMapY;
  }
  m.backFaceCulling = old.backFaceCulling;
  return m;
}

export function disposeReplaced(old: Material, replacement: Material): void {
  const keep = new Set(replacement.getActiveTextures());
  for (const t of old.getActiveTextures()) if (!keep.has(t)) t.dispose();
  old.dispose(false, false);
}

export function albedoOf(material: Material | null): BaseTexture | null {
  if (!material) return null;
  const m = material as unknown as { albedoTexture?: BaseTexture | null; diffuseTexture?: BaseTexture | null };
  return m.albedoTexture ?? m.diffuseTexture ?? null;
}

export function albedoColorOf(material: Material | null): Color3 | undefined {
  if (!material) return undefined;
  const m = material as unknown as { albedoColor?: Color3; diffuseColor?: Color3 };
  const c = m.albedoColor ?? m.diffuseColor;
  return c ? c.clone() : undefined;
}
