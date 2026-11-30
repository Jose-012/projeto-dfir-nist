import { describe, expect, it } from "vitest";
import { NAV_IDS, validateWorkbenchSearch, viewFromPathname } from "./navigation";

describe("navegação do Workbench", () => {
  it("mantém os oito destinos e usa Timeline como fallback", () => {
    expect(NAV_IDS).toHaveLength(8);
    expect(viewFromPathname("/detections")).toBe("detections");
    expect(viewFromPathname("/detections/")).toBe("detections");
    expect(viewFromPathname("/unknown")).toBe("timeline");
  });

  it("aceita somente um search event textual e não vazio", () => {
    expect(validateWorkbenchSearch({ event: "evt-420" })).toEqual({ event: "evt-420" });
    expect(validateWorkbenchSearch({ event: "" })).toEqual({});
    expect(validateWorkbenchSearch({ event: ["evt-420"] })).toEqual({});
    expect(validateWorkbenchSearch({ event: "evt-420", ignored: true })).toEqual({ event: "evt-420" });
  });
});
