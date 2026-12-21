import { expect, it } from "vitest";
import { mag, rad, sub, polar } from "../src/math/complex";
import {
  rotatingField,
  generated,
  machineCircuit,
  fieldFromLoad,
  excitation,
  capability,
  capabilityBand,
  park,
  parkStudy,
  dqVoltage,
  reactances,
  faultEnvelope,
  parallelFault,
  type Three,
} from "../src/simulations/synchronousMachine";
const close = (actual: number, expected: number, abs = 1e-10) =>
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(abs);
const limits = { v: 1, x: 1.7241, imax: 1, emax: 2.34, pm: 1, angle: 80 };
it("3.1 field sum, reversed sequence, pole pairs, speed and cycle parity", () => {
  for (const p of [2, 4, 6, 12])
    for (const rev of [false, true])
      for (const t of [0, 5, 11, 19.99, 40]) {
        const s = rotatingField(50, p, 12, rev, t);
        close(s.rpm, (rev ? -6000 : 6000) / p);
        close(mag(sub(s.vector, polar(18, (s.mechanical * p) / 2))), 0);
        close(
          s.components.reduce((a, b) => a + b),
          0,
        );
      }
});
it("3.2 balanced emf, RMS, no field and independent Faraday derivative refinement", () => {
  const z = (t: number) => generated(50, 20, 10, 0, t);
  const v = z(0);
  close(v.peak, 20 * Math.PI);
  close(v.line, Math.sqrt(1.5) * 20 * Math.PI);
  close(
    z(3).emf.reduce((a, b) => a + b),
    0,
  );
  close(generated(60, 10, 0, 0, 1).peak, 0);
  const err = (h: number) =>
    Math.abs(((z(-h).flux[0] - z(h).flux[0]) * 500) / h - v.peak);
  expect(err(0.05) / err(0.025)).toBeCloseTo(4, 3);
  console.log("Faraday errors", err(0.05), err(0.025));
});
it("Examples 3.1 and 3.2 · 635 MVA, 24 kV · pp 98–105", () => {
  const xd = 120 * Math.PI * 0.0041484,
    v = 24000 / Math.sqrt(3),
    i = 635e6 / (3 * v),
    theta = Math.acos(0.9) / rad;
  const f = fieldFromLoad(60, 31.695, 433.6569, v, i, theta, xd);
  const e = machineCircuit(1, 1, theta, 0, (xd * 635) / 576);
  close(xd, 1.5639, 0.00005);
  close((xd * 635) / 576, 1.7241, 0.00005);
  close(f.fieldA, 3838, 0.5);
  close(f.peak, 45855, 1);
  close(f.linkage, 716.32, 0.2);
  close(mag(e.e), 2.34, 0.0005);
  close(e.delta!, 41.5384, 0.0005);
  close(fieldFromLoad(60, 31.695, 433.6569, v, 0, 0, xd).fieldA, 1640, 0.5);
  console.log("3.1", f);
});
it("machine and motor real loss, reactive absorption and arrow", () => {
  for (const motor of [true, false]) {
    const z = machineCircuit(1, 0.7, 15, 0.02, 1, motor);
    close(z.internal.re - z.terminal.re, 0.02 * 0.49);
    close(z.internal.im - z.terminal.im, 0.49);
    close(z.terminal.re, (motor ? -1 : 1) * 0.7 * Math.cos(15 * rad));
  }
});
it("3.3 excitation at constant P initial and ±20%", () => {
  const e = mag(machineCircuit(1, 0.8, Math.acos(0.9) / rad, 0, 1.7241).e);
  for (const [scale, delta, q] of [
    [1, 37.7862, 0.3487],
    [1.2, 30.7016, 0.6325],
    [0.8, 49.9827, 0.0245],
  ]) {
    const z = excitation(0.72, 1, 1.7241, scale * e);
    close(z.p, 0.72);
    close(z.delta, delta, 0.003);
    close(z.qr, q, 0.00005);
    console.log("3.3", z.delta, z.qr);
  }
});
it("excitation nose, zero and unity PF, signed motor power", () => {
  close(excitation(1, 1, 1, 1).delta, 90);
  expect(excitation(0, 1, 1, 1).pf).toBeNull();
  close(excitation(-0.75, 1, 1, 1.25).qr, 0);
  expect(() => excitation(1.01, 1, 1, 1)).toThrow();
});
it("3.4 capability at actual terminal voltage and rescaled chart point", () => {
  const z = capability(458.47 / 635, 114.62 / 635, { ...limits, v: 0.95 });
  close(mag(z.e), 1.83, 0.0005);
  close(z.delta!, 45.7239, 0.001);
  close(mag(z.e) * 24, 43.92, 0.002);
  close(458.47 / 635 / 0.95 ** 2, 0.8, 0.00001);
  close(114.62 / 635 / 0.95 ** 2, 0.2, 0.00001);
  expect(z.violations).toEqual([]);
});
it("band intersection equals four constraints including outside and limiting cases", () => {
  for (const p of [0, 0.2, 0.6, 0.9, 1, 1.1])
    for (const q of [-1, -0.5, 0, 0.3, 0.8, 1]) {
      const band = capabilityBand(p, limits),
        op = capability(p, q, limits);
      expect(op.violations.length === 0).toBe(
        !!band && q >= band.low && q <= band.high,
      );
    }
  expect(capability(0.91, 0, { ...limits, pm: 0.9 }).violations).toEqual([2]);
  expect(capability(0, 0.9, limits).violations).toEqual([1]);
  expect(capability(0.4, -0.55, limits).violations).toEqual([3]);
  expect(capabilityBand(0.95, { ...limits, emax: 0.5 })).toBeNull();
});
it("3.5 Park sign, zero sequence, inverse and instantaneous power", () => {
  const v: Three = [-2, 6, 9],
    i: Three = [5, 2, -1];
  for (const d of [-67, 0, 90, 210, 365]) {
    const a = park(v, d),
      b = park(i, d),
      orig = park(b, d, true);
    close(
      a.reduce((s, x, j) => s + x * b[j], 0),
      -7,
    );
    i.forEach((x, j) => close(orig[j], x));
    const z = parkStudy(60, 10, 30, d, 2, 13);
    close(z.dq[0], -Math.sqrt(3) * 5);
    close(z.dq[1], 15);
    close(z.dq[2], 2 * Math.sqrt(3));
  }
});
it("3.6 no-load dq voltage projected to abc and speed terms at standstill", () => {
  for (const t of [0, 2, 7, 10]) {
    const z = generated(50, 10, 20, 20, t);
    const d = dqVoltage(
      100 * Math.PI,
      0,
      0,
      0,
      Math.sqrt(1.5) * 0.2,
      0,
      0,
      0,
      z.theta,
    );
    d.abc.forEach((v, i) => close(v, z.emf[i]));
  }
  const s = dqVoltage(0, 1, 2, 3, 4, 5, 6, 7, 0);
  close(s.vd, -8);
  close(s.vq, -10);
});
it("3.7 transient reactance and independently expanded damper equation", () => {
  const m = reactances(4.1484, 433.6569, 31.695, 10, 1, 0, 60, 24, 635);
  close(m.transient, 0.6736, 0.00005);
  close(m.ohms[1], 0.254, 0.00005);
  close(m.pu[1], 0.28, 0.0005);
  const n = reactances(10, 40, 10, 20, 6, 5, 50, 10, 100);
  close(
    n.subtransient,
    10 - (1.5 * (100 * 20 + 36 * 40 - 2 * 10 * 6 * 5)) / (40 * 20 - 25),
  );
  console.log("3.7", m);
});
it("3.57–60 exponential envelope, RMS/peak, time constants and limiting currents", () => {
  const m = faultEnvelope(1, 2, 0.5, 0.25, 1, 0.04, 50);
  close(m.at(0).rms, 4);
  close(m.at(100).rms, 0.5);
  close(m.at(1).transient, 1.5 / Math.E);
  close(m.at(0.04).subtransient, 2 / Math.E);
  close(m.at(0.005).instant, Math.SQRT2 * m.at(0.005).rms);
});
it("3.8 parallel unloaded generators, independent ohmic base, KCL and both voltage drops", () => {
  const z = parallelFault(50, 0.25, 25, 0.25, 75, 0.1, 13.8, 69, 66);
  close(z.total, 2.735, 0.003);
  close(z.i1, 1.823, 0.002);
  close(z.i2, 0.912, 0.002);
  close(z.i1 + z.i2, z.total);
  close(z.bus + z.i1 * z.a, z.emf);
  close(z.bus + z.i2 * z.b, z.emf);
  close(z.faultA, 66000 / Math.sqrt(3) / ((0.35 * 69 ** 2) / 75));
  console.log("3.8", z);
});
it("non-finite, singular, impossible inductances, invalid poles, time and denominators", () => {
  for (const f of [
    () => rotatingField(50, 3, 1, false, 0),
    () => generated(0, 1, 1, 1, 1),
    () => machineCircuit(1, 1, 20, -1, 1),
    () => park([0, NaN, 1], 90),
    () => capability(1, 1, { ...limits, x: 0 }),
    () => reactances(10, 1, 0, 1, 0, 1, 50, 10, 10),
    () => reactances(1, 2, 1, 1, 1, 0, 50, 10, 10),
    () => faultEnvelope(1, 1, 0.2, 0.5, 1, 0.04, 50),
    () => faultEnvelope(1, 1, 0.5, 0.2, 1, 1, 50),
    () => parallelFault(1, 0, 1, 1, 1, 0, 1, 1, 1),
  ])
    expect(f).toThrow();
});

it("worked examples 3.1 to 3.5 and the review agree with the lab data", () => {
  const shaft = rotatingField(50, 4, 100, false, 10);
  close(shaft.mechanical, 90);
  close(shaft.electrical, 180);
  close(mag(shaft.vector), 150);
  const z = generated(50, 20, 10, 0, 5);
  close(z.flux[0], -0.2);
  close(z.emf[0], 0);
  const m = machineCircuit(1, 0.8, 30, 0, 1);
  close(mag(m.e), 1.56205, 0.000005);
  close(m.delta!, 26.33, 0.001);
  const v = excitation(0.75, 1, 0.8, 1.2);
  close(v.qr, 0.049038, 0.0000005);
  close(v.qs, 0.500962, 0.0000005);
  close(v.normal, 1.16619, 0.000005);
  const op = capability(0.8, 0.2, limits);
  close(op.band!.low, -0.43895, 0.000005);
  close(op.band!.high, 0.51638, 0.000005);
  close((op.band!.high - 0.2) * 635, 200.9, 0.005);
  close(mag(op.e), 1.92638, 0.000005);
  close(op.delta!, 45.725, 0.0005);
  close(mag(capability(0.8, 0, limits).e), 1.70365, 0.000005);
});
it("worked examples 3.6 to 3.9 including common-mode offset and both fault studies", () => {
  const z = parkStudy(50, 10, 30, 0, 2, 0);
  close(
    z.dq.reduce((s, i) => s + i * i, 0),
    312,
  );
  const v = dqVoltage(300, 0.2, -5, 10, 0.4, 0.1, 0, 0, 90);
  close(v.vd, -29);
  close(v.vq, 118);
  close(v.watts, 1325);
  close(v.abc[0], 96.347, 0.0005);
  const machine = reactances(10, 40, 10, 20, 4, 0, 50, 10, 100);
  close(machine.base, 1);
  close(machine.transient, 6.25);
  close(machine.subtransient, 5.05);
  const parts = faultEnvelope(1, 2, 0.5, 0.25, 1, 0.04, 50).at(0.04);
  close(parts.rms, 2.67694, 0.000005);
  close(parts.instant, 0);
  const parallel = parallelFault(60, 0.2, 40, 0.2, 100, 0.1, 11, 110, 110);
  close(parallel.i1, 2);
  close(parallel.i2, 4 / 3);
  close(parallel.faultA, 1749.55, 0.005);
  expect(() =>
    parallelFault(60, 0.2, 40, 0.2, 100, 0.1, 110, 11, 110),
  ).toThrow();
});
