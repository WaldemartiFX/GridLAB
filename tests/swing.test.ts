import { expect, it } from "vitest";
import {
  areas,
  model,
  simulate,
  smib,
  type Scenario,
} from "../src/simulations/transientStability";
import { rad } from "../src/math/complex";
const run = (o: Partial<Scenario> = {}) => simulate({ ...smib, ...o });
it("initial equilibrium and unchanged system", () => {
  const r = run({ xFault: smib.xPre, xPost: smib.xPre });
  expect(r.verdict).toBe("steady");
  expect(r.cct).toBeNull();
  expect(
    Math.max(
      ...r.samples.map((s) => Math.abs(s.w) + Math.abs(s.d - r.parameters.d0)),
    ),
  ).toBeLessThan(1e-12);
});
it("exact non-grid switches with right-hand Pe", () => {
  const a = 0.5013,
    b = 0.1555,
    r = run({ on: a, duration: b, dt: 0.008 });
  const f = r.samples.find((s) => s.t === a)!,
    c = r.samples.find((s) => s.t === a + b)!;
  expect(f.stage).toBe("fault");
  expect(c.stage).toBe("post");
  expect(f.pe).toBeCloseTo((0.15 * 0.8) / 1.8, 10);
  expect(c.d).toBe(r.dc);
  expect(r.samples.at(-1)!.t).toBe(5);
});
it("first swing RK4 vs EAC and numerical CCT vs analytical CCA", () => {
  const r = run();
  console.log(
    "default",
    r.parameters.d0 / rad,
    r.cca! / rad,
    r.cct,
    r.max / rad,
    r.area,
    r.verdict,
  );
  expect(Math.abs(areas(0.8, model(smib), r.cca!).margin)).toBeLessThan(1e-12);
  const edge = run({ duration: r.cct! });
  expect(Math.abs(edge.dc - r.cca!)).toBeLessThan(1e-7);
  expect(edge.verdict).toBe("marginal");
  for (const duration of [0.15, 0.3, r.cct! - 0.0001, r.cct! + 0.0001]) {
    const z = run({ duration });
    console.log("duration", duration, z.verdict, z.area?.margin);
    expect(z.verdict).toBe(duration < r.cct! ? "stable" : "lost");
    expect(z.area!.margin > 0).toBe(duration < r.cct!);
  }
});
it("Ex 16.7 (723–724 / 749–750), near-zero transfer limit, and Ex 16.8 (726 / 752)", () => {
  const base = { e: 1.05, hz: 60, H: 5, pm: 1, xPre: 0.5 };
  const a = run({ ...base, xPost: 0.5, xFault: 1e14 }),
    b = run({ ...base, xPost: 0.7, xFault: 1.05 / 0.808 });
  console.log("Ex 16.7 and 16.8", a.cca! / rad, a.cct, b.cca! / rad);
  expect(Math.abs(a.cca! / rad - 81.697)).toBeLessThan(0.1);
  expect(Math.abs(a.cct! - 0.222)).toBeLessThan(0.001);
  expect(Math.abs(b.cca! / rad - 82.726)).toBeLessThan(0.2);
  expect(
    Math.abs(
      Math.sqrt((20 * (a.cca! - a.parameters.d0)) / (120 * Math.PI)) - a.cct!,
    ),
  ).toBeLessThan(1e-9);
});
it("time step convergence at 5s and energy balance", () => {
  const rows = [0.008, 0.004, 0.002, 0.001, 0.0005].map((dt) => {
    const r = run({ dt }),
      s = r.samples.at(-1)!;
    const { ws, post } = r.parameters;
    const U = (d: number) => -post * Math.cos(d) - 0.8 * d;
    const residual = 4 * ws * s.w * s.w + U(s.d) - U(r.dc) - r.area!.acc;
    return { dt, d: s.d, cct: r.cct, residual };
  });
  console.table(rows);
  const err = (i: number) => Math.abs(rows[i].d - rows[4].d);
  expect(err(2)).toBeLessThan(1e-7);
  expect(err(1)).toBeLessThan(err(0) / 10);
  expect(err(2)).toBeLessThan(err(1) / 10);
  expect(Math.abs(rows[2].residual)).toBeLessThan(1e-8);
});
it("domains, no bracket, short horizon, damping and absence of equilibrium", () => {
  expect(run({ end: 0.66 }).verdict).toBe("short");
  expect(run({ end: 0.66 }).cct).toBeNull();
  expect(run({ D: 3 }).area).toBeNull();
  expect(run({ xPost: 2 }).verdict).toBe("no-equilibrium");
  for (const o of [
    { pm: 2 },
    { xFault: 0 },
    { H: -1 },
    { dt: 0 },
    { on: -1 },
    { end: 0.4 },
    { dt: 0.5 },
    { D: NaN },
  ])
    expect(() => run(o)).toThrow();
});
it("does not silently undersample large post-slip angles", () => {
  expect(() =>
    run({ H: 1, pm: 1.5, xPost: 3, duration: 0.5, dt: 0.008 }),
  ).toThrow(/90°/);
});
it("rejects extrapolating CCT through a mild fault reversal", () => {
  const r = run({ xFault: 1.2 / 1.3, duration: 0.8 });
  expect(r.cct).toBeNull();
  expect(r.cca).toBeNull();
  expect(r.verdict).toBe("outside");
});
