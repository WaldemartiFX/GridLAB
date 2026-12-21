import { it, expect } from "vitest";
import { c, add, arg, mag, polar, power, mul } from "../src/math/complex";
import {
  bases,
  branch,
  compensation,
  generator,
  load,
  nodes,
  rebase,
  transformer,
} from "../src/simulations/circuits";
import { waveform, normal } from "../src/simulations/threePhase";
const close = (x: number, y: number, t = 1e-9) =>
  expect(Math.abs(x - y)).toBeLessThan(t);
it("230 V 50 Hz defaults and 60 Hz", () => {
  const s = waveform(normal);
  close(s.line, 398.372, 0.0005);
  close(s.peak, 325.269, 0.0005);
  close(s.period, 20);
  close(s.at(5)[0].v, s.peak);
  close(waveform({ ...normal, hz: 60 }).period, 1000 / 60);
});
it("ABC / ACB, initial angle, zero sequence and numerical RMS", () => {
  for (const sequence of [1, -1] as const) {
    const w = waveform({ ...normal, sequence, phase: 30 });
    const first = w.at(0);
    close(first[0].v, w.peak / 2);
    close(first[0].angle - first[1].angle, 120 * sequence);
    let a = 0,
      ab = 0;
    for (let k = 0; k < 360; k++) {
      const [x, y, z] = w.at((k * w.period) / 360).map((s) => s.v);
      close(x + y + z, 0);
      a += x * x;
      ab += (x - y) ** 2;
    }
    close(Math.sqrt(a / 360), 230);
    close(Math.sqrt(ab / 360), w.line);
  }
});
it("Example 1.1 • printed 13–14, PDF 35–36 • power balance with arrows entering each element", () => {
  const a = c(100),
    b = polar(100, 30),
    z = c(0, 5);
  const { current: i, absorbed } = branch(a, b, z);
  close(i.re, -10);
  close(i.im, -2.68, 0.005);
  const s1 = power(a, mul(i, c(-1))),
    s2 = power(b, i);
  close(s1.re, 1000);
  close(s2.re, -1000);
  close(s1.im, -268, 0.5);
  close(s2.im, -268, 0.5);
  close(absorbed.im, 536, 0.5);
  close(mag(add(add(s1, s2), absorbed)), 0);
});
it("Example 1.2 • printed 19, PDF 41 • Y positive sequence", () => {
  const v = polar(173.2 / Math.sqrt(3), -30),
    { current } = branch(v, c(0), polar(10, 20));
  close(mag(current), 10, 0.001);
  close(arg(current)!, -50);
});
it("load, generation, PF and capacitor sizing", () => {
  const s = load(100, 10, (Math.acos(0.8) * 180) / Math.PI, false);
  close(s.p, 800);
  close(s.q, 600);
  close(s.s, 1000);
  close(s.pf!, 0.8);
  close(compensation(s.p, s.q, 1), 0.6);
  close(load(400, 10, -30, true).p, 6000);
  expect(load(400, 10, -30, true).q).toBeLessThan(0);
  expect(load(1, 1, 150, false).p).toBeLessThan(0);
  expect(load(1, 0, 0, true).pf).toBeNull();
});
it("Example 1.5 • printed 30, PDF 52 and independent round-trip", () => {
  close(rebase(0.25, 18, 500, 20, 100).next, 0.0405);
  close(bases(10, 100).ohm, 1);
  close(bases(10, 100).amps, 5773.502692, 0.00001);
  close(rebase(rebase(0.12, 11, 50, 22, 100).next, 22, 100, 11, 50).next, 0.12);
});
it("KCL, reciprocity and topology", () => {
  const { v1, v2, flow } = nodes(1, 2, 3, 4, 5);
  close(v1 + flow, 4);
  close(2 * v2 - flow, 5);
  close(v1, nodes(2, 1, 3, 5, 4).v2);
  expect(() => nodes(0, 0, 1, 1, -1)).toThrow();
});
it("Examples 2.1 (46 / 68), 3.3 initial point (109 / 131)", () => {
  const { v2, i2 } = transformer(2000, 500, 1200, 5);
  close(v2, 300);
  close(i2, 20);
  close(v2 * i2, 6000);
  const point = generator(2.0261, 1, 1.7241, 37.7862);
  close(point.p, 0.72, 0.0001);
  close(point.qr, 0.3487, 0.0001);
});
it("generator receiving and sending Q and series absorption", () => {
  const s = generator(1.2, 1, 0.8, 30);
  close(s.p, 0.75);
  close(s.qr, 0.049038, 0.000001);
  close(s.qs - s.qr, 0.8 * mag(s.current) ** 2);
});
it("rejects invalid inputs", () => {
  for (const fn of [
    () => generator(1, 1, 0, 0),
    () => bases(0, 10),
    () => waveform({ ...normal, hz: NaN }),
    () => branch(c(1), c(0), c(0)),
    () => transformer(1.5, 2, 1, 1),
    () => load(10, Infinity, 0, true),
  ])
    expect(fn).toThrow();
});

import { instantaneous } from "../src/simulations/circuits";
it("instantaneous phase power oscillates while balanced total is constant", () => {
  let sum = 0;
  for (let k = 0; k < 100; k++) {
    const angle = (k * Math.PI) / 50;
    close(instantaneous(400, 10, 30, true, angle).total, 6000);
    sum += instantaneous(200, 5, 60, false, angle).total;
  }
  close(sum / 100, 500);
  close(instantaneous(200, 5, 60, false, Math.PI / 6).total, 1500);
});
