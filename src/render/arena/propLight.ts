import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import type { Material } from "@babylonjs/core/Materials/material";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";

export class PropLightPlugin extends MaterialPluginBase {
  readonly fill = [0.3, 0.34, 0.42];
  readonly rim = [0.25, 0.32, 0.45];
  rimSharp = 3.2;
  gain = 1;

  constructor(material: Material) {
    super(material, "NstPropLight", 210, { NST_PROPLIGHT: false });
    this._enable(true);
  }

  set(fill: readonly number[], rim: readonly number[]): void {
    for (let i = 0; i < 3; i++) {
      this.fill[i] = fill[i]! * this.gain;
      this.rim[i] = rim[i]! * this.gain;
    }
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["NST_PROPLIGHT"] = true;
  }

  override getClassName(): string {
    return "NstPropLightPlugin";
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return {
      ubo: [
        { name: "nstFill", size: 3, type: "vec3" },
        { name: "nstRim", size: 4, type: "vec4" },
      ],
      fragment: "#ifdef NST_PROPLIGHT\nuniform vec3 nstFill;\nuniform vec4 nstRim;\n#endif",
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat3("nstFill", this.fill[0]!, this.fill[1]!, this.fill[2]!);
    ubo.updateFloat4("nstRim", this.rim[0]!, this.rim[1]!, this.rim[2]!, this.rimSharp);
  }

  override getCustomCode(shaderType: string): { [pointName: string]: string } | null {
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
#ifdef NST_PROPLIGHT
  float nstR = pow(1.0 - clamp(abs(dot(normalW, viewDirectionW)), 0.0, 1.0), nstRim.w);
  float nstL = dot(baseColor.rgb, vec3(0.3, 0.59, 0.11));
  // Ánh lấp chếch từ trên, phía camera: mặt nhìn thấy sáng hơn mặt khuất, khối vẫn có hình.
  float nstD = clamp(dot(normalW, vec3(-0.27, 0.82, -0.5)), 0.0, 1.0);
  color.rgb += baseColor.rgb * nstFill * (0.2 + 0.8 * nstD) + nstRim.rgb * smoothstep(0.2, 0.85, nstR) * (0.35 + nstL);
#endif
`,
    };
  }
}
