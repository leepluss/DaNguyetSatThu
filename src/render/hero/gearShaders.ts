import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import type { Material } from "@babylonjs/core/Materials/material";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";

export const BLADE_AXES = {
  l: { root: [0.2963, 0.7972, 0.1792], tip: [0.9634, 0.1871, 0.7462] },
  r: { root: [-0.3885, 0.7774, -0.1176], tip: [-1.0047, 0.1161, 0.2199] },
} as const;

export const BODY_ZONES = { hairY: 1.62 };

const v3 = (a: readonly number[]): string => `vec3(${a.map((x) => x.toFixed(4)).join(",")})`;

const BLADE_VERTEX_DEFS = `varying float vGearT;`;
const BLADE_VERTEX_BEGIN = `{
  bool gearL = position.x > 0.0;
  vec3 gearRoot = gearL ? ${v3(BLADE_AXES.l.root)} : ${v3(BLADE_AXES.r.root)};
  vec3 gearAxis = (gearL ? ${v3(BLADE_AXES.l.tip)} : ${v3(BLADE_AXES.r.tip)}) - gearRoot;
  vGearT = clamp(dot(position - gearRoot, gearAxis) / dot(gearAxis, gearAxis), 0.0, 1.0);
}`;

const BLADE_FRAGMENT_DEFS = `varying float vGearT;`;
const BLADE_UPDATE_DIFFUSE = `{
  float gearL = dot(baseColor.rgb, vec3(0.3, 0.59, 0.11));
  baseColor.rgb = mix(baseColor.rgb, gearTint.rgb * gearL * 1.35, gearTint.a);
}`;
const BLADE_BEFORE_FRAGCOLOR = `{
  float gearG = gearGlow.a;
  float gearT = vGearT;
  float gearRim = pow(1.0 - abs(dot(normalW, viewDirectionW)), 2.0);
  float gearTip = smoothstep(0.5, 1.0, gearT);
  float gearPulse = 0.82 + 0.18 * sin(gearAnim.x * 3.1 + gearT * 2.0);
  vec3 gearEmit = gearGlow.rgb * gearG * (0.28 + 0.75 * gearRim + 0.55 * gearTip) * gearPulse;
  float gearPh = fract(gearT * 2.2 - gearAnim.x * 0.85);
  float gearBand = smoothstep(0.0, 0.06, gearPh) * (1.0 - smoothstep(0.06, 0.32, gearPh));
  gearEmit += gearCore.rgb * gearCore.a * gearBand * (0.6 + gearG) * 1.4;
  gearEmit += gearCore.rgb * gearAnim.w * (0.6 + 0.4 * gearT);
  color.rgb += gearEmit;
}`;

const BODY_VERTEX_DEFS = `varying vec3 vGearBind;`;
const BODY_VERTEX_BEGIN = `vGearBind = position;`;
const BODY_FRAGMENT_DEFS = `varying vec3 vGearBind;`;
const BODY_UPDATE_DIFFUSE = `
  vec3 gearC = baseColor.rgb;
  float gearMx = max(gearC.r, max(gearC.g, gearC.b));
  float gearSat = (gearMx - min(gearC.r, min(gearC.g, gearC.b))) / max(gearMx, 1e-3);
  float gearLum = dot(gearC, vec3(0.3, 0.59, 0.11));
  float gearRed = smoothstep(0.3, 0.55, gearSat) * smoothstep(0.04, 0.16, gearC.r - max(gearC.g, gearC.b));
  vec3 gearDyed = gearDye.rgb * min(gearC.r * 1.6, 1.4);
  baseColor.rgb = mix(gearC, gearDyed, gearRed * gearDye.a);
  float gearHair = smoothstep(${(BODY_ZONES.hairY - 0.03).toFixed(3)}, ${(BODY_ZONES.hairY + 0.03).toFixed(3)}, vGearBind.y)
    * smoothstep(0.4, 0.62, gearLum) * (1.0 - smoothstep(0.15, 0.32, gearSat));
  baseColor.rgb = mix(baseColor.rgb, gearHairC.rgb * (0.12 + gearLum * 0.8), gearHair * gearHairC.a);
`;
const BODY_BEFORE_FRAGCOLOR = `{
  float gearWave = 0.65 + 0.35 * sin(gearAnim.x * 2.4 + vGearBind.y * 7.0);
  float gearRim = pow(1.0 - abs(dot(normalW, viewDirectionW)), 2.5);
  color.rgb += gearTrim.rgb * gearTrim.a * gearRed * gearWave * (0.4 + gearRim);
  color.rgb += gearHairGlow.rgb * gearHairGlow.a * gearHair * (0.25 + gearRim);
  // Chớp lúc đổi đồ: màu của món vừa đổi, đậm ở viền thân như hào quang.
  color.rgb += gearFlash.rgb * gearAnim.w * (0.12 + 0.88 * gearRim);
}`;

type UboDesc = Array<{ name: string; size: number; type: string }>;

function vec4Uniforms(names: string[]): { ubo: UboDesc; fragment: string } {
  return {
    ubo: names.map((name) => ({ name, size: 4, type: "vec4" })),
    fragment: names.map((n) => `uniform vec4 ${n};`).join("\n"),
  };
}

export class GearBladePlugin extends MaterialPluginBase {
  readonly tint = new Vector4(1, 1, 1, 0);
  readonly glow = new Vector4(0, 0, 0, 0);
  readonly core = new Vector4(1, 1, 1, 0);
  readonly anim = new Vector4(0, 0, 0, 0);

  constructor(material: Material) {
    super(material, "NstGearBlade", 210, { NST_GEAR_BLADE: false });
    this._enable(true);
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["NST_GEAR_BLADE"] = true;
  }

  override getClassName(): string {
    return "NstGearBladePlugin";
  }

  override getUniforms(): { ubo: UboDesc; fragment: string } {
    return vec4Uniforms(["gearTint", "gearGlow", "gearCore", "gearAnim"]);
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateVector4("gearTint", this.tint);
    ubo.updateVector4("gearGlow", this.glow);
    ubo.updateVector4("gearCore", this.core);
    ubo.updateVector4("gearAnim", this.anim);
  }

  override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    if (shaderType === "vertex") {
      return { CUSTOM_VERTEX_DEFINITIONS: BLADE_VERTEX_DEFS, CUSTOM_VERTEX_MAIN_BEGIN: BLADE_VERTEX_BEGIN };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: BLADE_FRAGMENT_DEFS,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: BLADE_UPDATE_DIFFUSE,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: BLADE_BEFORE_FRAGCOLOR,
    };
  }
}

export class GearBodyPlugin extends MaterialPluginBase {
  readonly dye = new Vector4(1, 0, 0, 0);
  readonly hair = new Vector4(1, 1, 1, 0);
  readonly trim = new Vector4(0, 0, 0, 0);
  readonly hairGlow = new Vector4(0, 0, 0, 0);
  readonly flash = new Vector4(1, 1, 1, 0);
  readonly anim = new Vector4(0, 0, 0, 0);

  constructor(material: Material) {
    super(material, "NstGearBody", 210, { NST_GEAR_BODY: false });
    this._enable(true);
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["NST_GEAR_BODY"] = true;
  }

  override getClassName(): string {
    return "NstGearBodyPlugin";
  }

  override getUniforms(): { ubo: UboDesc; fragment: string } {
    return vec4Uniforms(["gearDye", "gearHairC", "gearTrim", "gearHairGlow", "gearFlash", "gearAnim"]);
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateVector4("gearDye", this.dye);
    ubo.updateVector4("gearHairC", this.hair);
    ubo.updateVector4("gearTrim", this.trim);
    ubo.updateVector4("gearHairGlow", this.hairGlow);
    ubo.updateVector4("gearFlash", this.flash);
    ubo.updateVector4("gearAnim", this.anim);
  }

  override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    if (shaderType === "vertex") {
      return { CUSTOM_VERTEX_DEFINITIONS: BODY_VERTEX_DEFS, CUSTOM_VERTEX_MAIN_BEGIN: BODY_VERTEX_BEGIN };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: BODY_FRAGMENT_DEFS,
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: BODY_UPDATE_DIFFUSE,
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: BODY_BEFORE_FRAGCOLOR,
    };
  }
}
