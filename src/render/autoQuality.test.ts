import { describe, expect, it } from "vitest";
import {
  AUTO_LADDER,
  AUTO_TUNING,
  AutoQualityGovernor,
  autoStartTier,
  autoTargetFps,
  ladderIndexOf,
  type AutoTuning,
} from "./autoQuality";

function run(gov: AutoQualityGovernor, fps: number, sec: number, target = 60): number[] {
  const out: number[] = [];
  const dt = 1000 / fps;
  for (let t = 0; t < sec * 1000; t += dt) {
    const r = gov.sample(dt, target);
    if (r !== null) out.push(r);
  }
  return out;
}

describe("mức khởi đầu theo máy", () => {
  const base = { mobile: false, cores: 8, memoryGb: 8, gpu: "ANGLE (NVIDIA GeForce)" };

  it("máy tính khỏe Cao, máy tính yếu Vừa", () => {
    expect(autoStartTier(base)).toBe("high");
    expect(autoStartTier({ ...base, cores: 4 })).toBe("mid");
    expect(autoStartTier({ ...base, memoryGb: 2 })).toBe("mid");
  });

  it("điện thoại Vừa, điện thoại yếu Thấp", () => {
    expect(autoStartTier({ ...base, mobile: true, gpu: "Adreno (TM) 740" })).toBe("mid");
    expect(autoStartTier({ ...base, mobile: true, cores: 4 })).toBe("low");
    expect(autoStartTier({ ...base, mobile: true, memoryGb: 3 })).toBe("low");
  });

  it("trình duyệt giấu thông tin (0) thì không coi là yếu", () => {
    expect(autoStartTier({ mobile: true, cores: 0, memoryGb: 0, gpu: "" })).toBe("mid");
    expect(autoStartTier({ mobile: false, cores: 0, memoryGb: 0, gpu: "" })).toBe("high");
  });

  it("vẽ bằng CPU luôn Thấp", () => {
    expect(autoStartTier({ ...base, gpu: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))" })).toBe("low");
    expect(autoStartTier({ ...base, gpu: "llvmpipe (LLVM 15.0.7, 256 bits)" })).toBe("low");
  });

  it("nấc đầu của mỗi mức trên thang", () => {
    expect(AUTO_LADDER[ladderIndexOf("high")]).toEqual({ tier: "high", scale: 1 });
    expect(AUTO_LADDER[ladderIndexOf("mid")]).toEqual({ tier: "mid", scale: 1 });
    expect(AUTO_LADDER[ladderIndexOf("low")]).toEqual({ tier: "low", scale: 1 });
  });

  it("mục tiêu khung theo giới hạn, không quá 60", () => {
    expect(autoTargetFps(0)).toBe(60);
    expect(autoTargetFps(60)).toBe(60);
    expect(autoTargetFps(30)).toBe(30);
  });
});

describe("bộ tự chỉnh", () => {
  it("giữ nguyên khi đủ khung", () => {
    const gov = new AutoQualityGovernor(ladderIndexOf("mid"));
    expect(run(gov, 60, 120)).toEqual([]);
    expect(gov.level).toEqual({ tier: "mid", scale: 1 });
  });

  it("chậm kéo dài thì hạ từng nấc, có nghỉ giữa các lần hạ, dừng ở nấc cuối", () => {
    const gov = new AutoQualityGovernor(0);
    expect(run(gov, 30, 8.5)).toEqual([]);
    expect(run(gov, 30, 1)).toEqual([1]);
    expect(run(gov, 30, 60)).toEqual([2, 3, 4]);
    expect(gov.level).toEqual(AUTO_LADDER[AUTO_LADDER.length - 1]);
  });

  it("tụt khung ngắn (2 giây, giao tranh đông) không hạ", () => {
    const gov = new AutoQualityGovernor(1);
    run(gov, 60, 6);
    expect(run(gov, 30, 2)).toEqual([]);
    expect(run(gov, 60, 30)).toEqual([]);
    expect(gov.index).toBe(1);
  });

  it("khung khựng quá dài (tab ẩn, nạp asset) bị bỏ qua", () => {
    const gov = new AutoQualityGovernor(1);
    run(gov, 60, 5);
    for (let i = 0; i < 20; i++) expect(gov.sample(900, 60)).toBeNull();
    expect(gov.index).toBe(1);
  });

  it("hold() hoãn đo: đang chậm mà vừa đổi phòng thì chưa hạ ngay", () => {
    const gov = new AutoQualityGovernor(1);
    run(gov, 60, 5);
    expect(run(gov, 30, 3.5)).toEqual([]);
    gov.hold();
    expect(run(gov, 30, 8.5)).toEqual([]);
    expect(run(gov, 30, 1)).toEqual([2]);
  });

  it("nâng lại khi dư sức đủ lâu, không quá trần", () => {
    const gov = new AutoQualityGovernor(3, 1);
    expect(gov.index).toBe(3);
    expect(run(gov, 60, 22)).toEqual([]);
    expect(run(gov, 60, 2)).toEqual([2]);
    expect(run(gov, 60, 120)).toEqual([1]);
    expect(gov.index).toBe(1);
  });

  it("nấc nhớ từ lần trước không được cao hơn trần theo máy", () => {
    expect(new AutoQualityGovernor(0, 2).index).toBe(2);
  });

  it("nâng lên mà không giữ được thì lần sau chờ lâu gấp đôi", () => {
    const tune: AutoTuning = { ...AUTO_TUNING };
    const gov = new AutoQualityGovernor(2, 1, tune);
    expect(run(gov, 60, 24)).toEqual([1]);
    expect(run(gov, 40, 9)).toEqual([2]);
    expect(run(gov, 60, 24)).toEqual([]);
    expect(run(gov, 60, 20)).toEqual([1]);
  });

  it("theo mục tiêu 30 khi giới hạn 30 khung", () => {
    const gov = new AutoQualityGovernor(1);
    expect(run(gov, 30, 60, 30)).toEqual([]);
    expect(run(gov, 20, 10, 30)).toEqual([2]);
  });
});
