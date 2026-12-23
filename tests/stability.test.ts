import { describe, expect, it } from "vitest";
import {
  add,
  c,
  div,
  mag,
  mul,
  polar,
  power,
  rad,
  sub,
} from "../src/math/complex";
import { apply, distance, factor } from "../src/math/matrix";
import {
  clearingStudy,
  factors,
  fromWR2,
  inertia,
  parallelLine,
  rotor,
  synchronizing,
  transfer,
  zeroTransfer,
} from "../src/simulations/stability";
import {
  classicalNetwork,
  convergence,
  handSwing,
  integrateMachine,
  multiSwing,
  tableMachine,
} from "../src/simulations/multimachine";

describe("§§16.2–16.5 rotor motion and power transfer", () => {
  it("keeps J, torque, electrical and mechanical angles consistent", () => {
    const r = rotor();
    expect(r.ke).toBe(3750);
    expect(r.ns).toBe(1800);
    expect(r.end).toBe(0.25);
    expect(r.acc).toBeCloseTo((2 * r.torque) / r.J, 11);
    expect(r.result.angle).toBeCloseTo(13.5, 10);
    expect(r.result.mech).toBeCloseTo(6.75, 10);
    expect(r.result.dw).toBeCloseTo(0.005, 11);
    expect(r.result.rpm).toBeCloseTo(1809, 9);
    expect(rotor(7.5, 500, 60, 4, 400, 550).result.angle).toBeCloseTo(
      -13.5,
      10,
    );
    expect(
      rotor(7.5, 500, 60, 4, 400, 400).trace.every((x) => x.rpm === 1800),
    ).toBe(true);
  });
  it("Examples 16.1–16.2, WR² conversion and common-base inertia", () => {
    expect(fromWR2(5820000, 1800, 1333)).toBeCloseTo(3.27, 2);
    const a = inertia();
    expect(a.energy).toEqual([2400, 4358.91]);
    expect(a.sum).toBeCloseTo(67.59, 2);
    expect(a.reduced).toBeCloseTo(15.47791582, 7);
    expect(a.relative).toBeCloseTo(0.5, 12);
    expect(a.coi).toBe(0);
    expect(a.dd).toBeCloseTo(348.884182, 5);
    for (const base of [10, 100, 1000]) {
      const b = inertia(500, 4.8, 1333, 3.27, base, 45, 15);
      expect(b.dd).toBeCloseTo(b.acceleration[0] - b.acceleration[1], 10);
      expect(b.coi).toBeCloseTo((180 * 60 * 60) / (2400 + 4358.91), 10);
    }
  });
  it("Examples 16.3–16.5, power balance and three transfer curves", () => {
    const a = parallelLine();
    expect(a.alpha / rad).toBeCloseTo(17.4576, 4);
    expect(a.current.im).toBeCloseTo(0.153536, 6);
    expect(a.emf.re).toBeCloseTo(0.923232, 6);
    expect(a.emf.im).toBeCloseTo(0.5, 11);
    expect(a.d0 / rad).toBeCloseTo(28.44, 2);
    expect(power(a.terminal, a.current).re).toBeCloseTo(1, 12);
    expect(a.pre * Math.sin(a.d0)).toBeCloseTo(1, 12);
    expect(a.pre).toBeCloseTo(2.1, 3);
    expect(a.fault).toBeCloseTo(0.808, 3);
    expect(a.post).toBeCloseTo(1.5, 3);
    expect(a.acc).toBeCloseTo(8 / 13, 12);
  });
  it("checks independent faulted-bus KCL for 15 operating points", () => {
    const xg = 0.3,
      xl = 0.4;
    for (const loc of [0.01, 0.25, 0.5, 0.75, 0.99]) {
      const a = parallelLine(1, 0.2, 0.1, xl, loc);
      for (const d of [15, 60, 110]) {
        const u = polar(a.e, d);
        const v = div(
          add(div(u, c(xg)), c(1 / xl)),
          c(1 / xg + 1 / xl + 1 / (loc * xl)),
        );
        const i = div(sub(u, v), c(0, xg));
        expect(power(u, i).re).toBeCloseTo(a.fault * Math.sin(d * rad), 11);
      }
    }
  });
  it("Example 16.6, finite difference slope and unstable equilibrium", () => {
    const { sp, d, fn } = synchronizing();
    const h = 1e-5;
    expect(sp).toBeCloseTo(
      (2.1 * (Math.sin(d + h) - Math.sin(d - h))) / (2 * h),
      9,
    );
    expect(fn).toBeCloseTo(1.32792726, 7);
    const high = synchronizing(1, 2.1, 5, 60, 5, true);
    expect(high.sp).toBeCloseTo(-sp, 12);
    expect(high.growth).toBeCloseTo(2 * Math.PI * fn!, 10);
    expect(high.fn).toBeNull();
  });
});

describe("§§16.6–16.7 and §§16.11–16.12 first-swing limits", () => {
  it("Example 16.7, exact zero transfer reaches equal areas at the critical time", () => {
    const a = zeroTransfer();
    expect(Math.abs(a.cca / rad - 81.697)).toBeLessThan(0.03);
    expect(a.cct).toBeCloseTo(0.222, 3);
    const edge = zeroTransfer(1, 2.1, 5, 60, a.cct * 1000);
    expect(edge.dc).toBeCloseTo(a.cca, 11);
    expect(edge.margin).toBeCloseTo(0, 11);
    expect(a.margin).toBeGreaterThan(0);
    expect(zeroTransfer(1, 2.1, 5, 60, 240).margin).toBeLessThan(0);
    expect(zeroTransfer(1, 2.1, 5, 60, 500).dec).toBeNull();
    expect(zeroTransfer(1, 2.1, 20).cct).toBeCloseTo(2 * a.cct, 12);
  });
  it("Example 16.8, compares event-aware RK4 to an independent time integral", () => {
    const a = transfer();
    expect(Math.abs(a.cca! / rad - 82.726)).toBeLessThan(0.06);
    // Substitute u = sqrt(delta - delta0) to remove the endpoint singularity.
    const du = Math.sqrt(a.cca! - a.d0) / 2048;
    let t = 0;
    for (let k = 0; k < 2048; k++) {
      const u = du * (k + 0.5),
        x = u * u;
      const work = x - 2 * 0.808 * Math.sin(a.d0 + x / 2) * Math.sin(x / 2);
      t += 2 * u * du * Math.sqrt(5 / (120 * Math.PI * work));
    }
    expect(Math.abs(a.cct! - t)).toBeLessThan(1e-8);
    expect(a.dc / rad).toBeCloseTo(58.68728, 5);
    expect(a.r.verdict).toBe("stable");
    expect(transfer(1, 2.1, 0.808, 1.5, 5, 60, 350).r.verdict).toBe("lost");
    expect(
      Math.abs(transfer(1, 2.1, 0.808, 1.5, 5, 60, t * 1000).margin!),
    ).toBeLessThan(1e-7);
  });
  it("independently recomputes the inertia sweep with unchanged angles", () => {
    const a = factors();
    for (const { h, t } of a.trace) {
      const b = factors(h);
      expect(b.cca!).toBeCloseTo(a.cca!, 12);
      expect(Math.abs(b.cct! - t)).toBeLessThan(1e-8);
    }
    expect(factors(4, 0.2, 0.4, 0.25).x).toBeCloseTo(0.3, 12);
  });
  // Each Pm reaches a different early exit in the critical-angle search.
  it.each([0.5, 0.61, 0.65])(
    "reports first-swing stability for every clearing time at Pm = %s",
    (pm) => {
      const a = transfer(pm);
      expect(a.r.secure).toBe(true);
      expect(a.r.reason).toContain("ไม่ว่าจะตัดฟอลต์เมื่อใด");
      expect(a.cca).toBeNull();
      expect(a.cct).toBeNull();
      for (let ms = 50; ms <= 1000; ms += 50) {
        const { r, du } = transfer(pm, 2.1, 0.808, 1.5, 5, 60, ms);
        expect(r.verdict).not.toBe("lost");
        expect(r.max).toBeLessThan(du!);
      }
    },
  );
  it("keeps ordinary and unrecoverable cases apart from the always-stable one", () => {
    expect(transfer().r.secure).toBe(false);
    const weak = clearingStudy(50, 5, 4, 0.8, 1.6).r;
    expect(weak.secure).toBe(false);
    expect(weak.reason).not.toContain("ไม่ว่าจะตัดฟอลต์เมื่อใด");
  });
  it("keeps the power limits when the stability factors have no critical time", () => {
    const a = factors(4, 0.2, 0.4, 0, 0.5);
    expect(a.cca).toBeNull();
    expect(a.cct).toBeNull();
    expect(a.trace).toEqual([]);
    expect(a.pre).toBeCloseTo(2.1, 12);
    expect(a.post).toBeCloseTo(1.5, 12);
    expect(a.reason).toContain("ไม่ว่าจะตัดฟอลต์เมื่อใด");
  });
  it("sums relay seconds and breaker cycles and handles a missing equilibrium", () => {
    const a = clearingStudy(),
      b = clearingStudy(100, 10);
    expect(a.duration).toBeCloseTo(0.15, 12);
    expect(b.duration).toBeCloseTo(0.3, 12);
    expect(a.r.cct).toBeCloseTo(0.23922494, 8);
    expect(a.r.verdict).toBe("stable");
    expect(b.r.verdict).toBe("lost");
    expect(a.reserve).toBeCloseTo((a.cycles! - 5) / 50, 12);
    expect(b.reserve).toBeLessThan(0);
    const weak = clearingStudy(50, 5, 4, 0.8, 1.6);
    expect(weak.r.verdict).toBe("no-equilibrium");
    expect(weak.reserve).toBeNull();
  });
});

describe("§16.8 classical network with two generators and an infinite bus", () => {
  it("Examples 16.9–16.10 and Tables 16.2–16.5, internal voltages and admittances", () => {
    const n = classicalNetwork();
    expect(n.e[0]).toBeCloseTo(1.10013, 5);
    expect(n.e[1]).toBeCloseTo(1.06478, 5);
    expect(n.d0[0] / rad).toBeCloseTo(20.82, 2);
    expect(n.d0[1] / rad).toBeCloseTo(16.19, 2);
    expect(n.initial[0]).toBeCloseTo(3.5, 2);
    expect(n.initial[1]).toBeCloseTo(1.85, 2);
    expect(mag(sub(n.full[3][3], c(6.6587, -44.6175)))).toBeLessThan(0.0002);
    expect(mag(sub(n.full[4][4], c(8.9772, -57.2972)))).toBeLessThan(0.0002);
    const fault = [
      [c(0, -11.236), c(0), c(0)],
      [c(0), c(0.1362, -6.2737), c(-0.0681, 5.1661)],
      [c(0), c(-0.0681, 5.1661), c(5.7986, -35.6299)],
    ];
    const post = [
      [c(0.5005, -7.7897), c(0), c(-0.2216, 7.6291)],
      [c(0), c(0.1591, -6.1168), c(-0.0901, 6.0975)],
      [c(-0.2216, 7.6291), c(-0.0901, 6.0975), c(1.3927, -13.8728)],
    ];
    for (let i = 0; i < 3; i++) {
      expect(distance(n.fault[i], fault[i])).toBeLessThan(0.0002);
      expect(distance(n.post[i], post[i])).toBeLessThan(0.0002);
    }
  });
  it("reconstructs load-bus voltages and checks source currents before, during and after", () => {
    for (const short of [4, 5]) {
      const n = classicalNetwork(short);
      for (const [y, yr] of [
        [n.full, n.pre],
        [n.grounded, n.fault],
        [n.opened, n.post],
      ]) {
        const yb = y.slice(3);
        for (const u of [
          [...n.emf, c(1)],
          [polar(1.05, 74), polar(0.92, -23), c(1)],
        ]) {
          const rhs = apply(
            yb.map((row) => row.slice(0, 3)),
            u,
          ).map((v) => mul(c(-1), v));
          const v = factor(yb.map((row) => row.slice(3))).solve(rhs).v;
          const current = apply(y, [...u, ...v]);
          expect(Math.max(...current.slice(3).map(mag))).toBeLessThan(1e-10);
          expect(distance(current.slice(0, 3), apply(yr, u))).toBeLessThan(
            1e-10,
          );
        }
      }
    }
  });
  it("matches independent phasor powers through the clearing event at either end of 4–5", () => {
    for (const short of [4, 5]) {
      const m = multiSwing(225, 11.2, 8, short),
        n = m.net;
      expect(m.trace.filter((s) => s.t === 0.225)).toHaveLength(1);
      expect(m.atClear.during).toBe(false);
      expect(m.trace.at(-1)!.t).toBe(1);
      expect(m.trace.every((s, i) => !i || s.t > m.trace[i - 1].t)).toBe(true);
      let worst = 0;
      for (const s of m.trace) {
        const p = n.electrical(
          s.during ? n.fault : n.post,
          s.angles.map((a) => a * rad),
        );
        for (const i of [0, 1])
          worst = Math.max(worst, Math.abs(p[i] - s.pe[i]));
      }
      expect(worst).toBeLessThan(1e-10);
      const j = short - 4;
      const acc = (180 * 60 * n.pm[j]) / [11.2, 8][j];
      expect(m.atClear.angles[j]).toBeCloseTo(
        n.d0[j] / rad + 0.5 * acc * 0.225 ** 2,
        10,
      );
    }
  });
  it("Fig. 16.15 distinguishes the first outward swing at 200 and 225 ms", () => {
    expect(multiSwing(200).first).toEqual(["วกกลับหลังตัด", "วกกลับหลังตัด"]);
    expect(multiSwing(225).first).toEqual(["ข้ามมุมไม่เสถียร", "วกกลับหลังตัด"]);
    expect(multiSwing(225).atClear.angles[1]).toBeCloseTo(20.73683, 5);
  });
});

describe("§§16.9–16.10 integration of the rounded equations", () => {
  it("Example 16.11, all 18 printed G2 angles in Table 16.6", () => {
    const a = handSwing();
    expect(a.k).toBeCloseTo(3.375, 12);
    const angles = [
      16.19, 16.5798, 17.6279, 19.0083, 20.2945, 21.0921, 19.941, 17.2558,
      14.0148, 11.4163, 10.433, 11.435, 14.0451, 17.2865, 19.9607, 21.0938,
      20.2777, 17.8061,
    ];
    const gaps = angles.map((v, i) => Math.abs(v - a.trace[i].angle));
    expect(Math.max(...gaps)).toBeLessThan(0.0003);
    expect(a.trace[0].used).toBeCloseTo(a.trace[0].after / 2, 12);
    expect(a.trace[4].used).toBeCloseTo(
      tableMachine(1).pa(a.trace[4].angle, true),
      12,
    );
    expect(a.trace[5].used).toBeCloseTo(
      tableMachine(1).pa(a.trace[5].angle, false),
      12,
    );
  });
  it("averages both accelerations at a step boundary and reproduces the fault parabola", () => {
    const a = handSwing(200, 50, 0);
    const edge = a.trace[4];
    expect(edge.before).toBe(3.5);
    expect(edge.after).toBeLessThan(0);
    expect(edge.used).toBeCloseTo((edge.before + edge.after) / 2, 12);
    for (const s of a.trace.slice(0, 5)) {
      expect(s.angle).toBeCloseTo(20.82 + (3375 * (s.ms / 1000) ** 2) / 2, 10);
    }
  });
  it("integrates a non-grid switch once and uses the new topology at its timestamp", () => {
    const t = integrateMachine(0, 225, 40);
    expect(t.filter((s) => s.ms === 225)).toHaveLength(1);
    const edge = t.find((s) => s.ms === 225)!;
    expect(edge.angle).toBeCloseTo(106.2496875, 9);
    expect(edge.pa).toBeCloseTo(tableMachine(0).pa(edge.angle, false), 12);
    expect(t.at(-1)!.ms).toBe(1000);
  });
  it("reports the differences from Table 16.7 instead of fitting endpoints to the scan", () => {
    for (const [ms, i, angle, printed] of [
      [225, 0, 778.8632, 767.7],
      [225, 1, 20.83574, 20.8],
      [50, 0, 36.25959, 36.2],
      [50, 1, 16.21298, 16.0],
    ]) {
      const fine = integrateMachine(i, ms, 1, "RK4", 750).at(-1)!.angle;
      const finer = integrateMachine(i, ms, 0.5, "RK4", 750).at(-1)!.angle;
      expect(Math.abs(fine - finer)).toBeLessThan(1e-5);
      expect(Math.abs(fine - angle)).toBeLessThan(0.00001);
      if (i === 0 && ms === 225) expect(fine - printed).toBeGreaterThan(11);
      else expect(Math.abs(fine - printed)).toBeLessThan(0.22);
    }
  });
  it("halving RK4 steps reduces error against a 0.25 ms reference", () => {
    const { ref, rows } = convergence();
    expect(ref).toBeCloseTo(20.83573818, 7);
    expect(rows[0].error).toBeGreaterThan(8);
    expect(rows[1].error).toBeLessThan(0.0012);
    expect(rows[2].error).toBeLessThan(rows[1].error / 12);
  });
});
it("rejects invalid machines, topology, equilibria and integration settings", () => {
  for (const fn of [
    () => rotor(7, 500, 60, 3),
    () => rotor(1, 100, 50, 2, 500, 0, 40),
    () => inertia(0),
    () => fromWR2(1, 0, 1),
    () => parallelLine(1, 0.2, 0.1, 0.4, 1),
    () => synchronizing(2.1, 2.1),
    () => zeroTransfer(1, 2.1, 5, 60, -1),
    () => transfer(1, 2, 1.5, 1.4),
    () => factors(4, 0.2, 0.4, 1),
    () => clearingStudy(-1),
    () => classicalNetwork(3),
    () => multiSwing(501),
    () => multiSwing(100, 0),
    () => handSwing(211, 50),
    () => integrateMachine(2, 100, 20),
    () => integrateMachine(0, 200, 0.001),
    () => integrateMachine(1, 800, 10, "RK4", 750),
    () => multiSwing(NaN),
  ])
    expect(fn).toThrow();
});
