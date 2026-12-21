import { expect, it } from "vitest";
import { study } from "../src/visualizations/Transmission";
import { routeConfigs } from "../src/content/chapter-06/labs";
import type { TransmissionLab } from "../src/content/catalog";

for (const id of Object.keys(routeConfigs) as TransmissionLab[]) {
  it(id + " presets produce compatible metrics and finite CSV samples", () => {
    const cfg = routeConfigs[id],
      options = cfg.picked ?? cfg.options?.map(() => 0) ?? [];
    const a = study(id, cfg.initial, options, () => {}),
      b = study(id, cfg.other, cfg.alternative ?? options, () => {});
    expect(a.values.map((m) => m[0])).toEqual(b.values.map((m) => m[0]));
    expect(a.values).not.toEqual(b.values);
    for (const s of [a, b]) {
      expect(
        s.values.every(([, value]) => value === null || Number.isFinite(value)),
      ).toBe(true);
      if (s.trace) {
        const trace = s.trace;
        expect(
          trace
            .rows()
            .every(
              (row) =>
                row.length === trace.columns.length &&
                row.every(Number.isFinite),
            ),
        ).toBe(true);
      }
    }
  });
}
