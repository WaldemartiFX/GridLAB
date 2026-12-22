// Independent reference calculation. No imports from the app or its numerical routines.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const dir = "src/simulations/cases/";
const cases = JSON.parse(readFileSync(dir + "ieee.json"));
cases.three = {
  nodes: [
    [1, 3, 0, 0, 0],
    [2, 2, 0, 0, 0],
    [3, 1, 100, 40, 0],
  ],
  sources: [
    [1, 0, 1.04],
    [2, 60, 1.02],
  ],
  links: [
    [1, 2, 0.02, 0.06, 0.03],
    [1, 3, 0.08, 0.24, 0.025],
    [2, 3, 0.06, 0.18, 0.02],
  ],
};
cases.five = {
  nodes: [
    [1, 3, 50, 30.99, 0],
    [2, 1, 170, 105.35, 0],
    [3, 1, 0, 0, 0],
    [4, 2, 80, 49.58, 0],
    [5, 1, 200, 123.94, 0],
  ],
  sources: [
    [1, 0, 1],
    [4, 318, 1.02],
  ],
  links: [
    [1, 2, 0.01008, 0.0504, 0.1025],
    [1, 3, 0.00744, 0.0372, 0.0775],
    [2, 4, 0.00744, 0.0372, 0.0775],
    [3, 4, 0.01272, 0.0636, 0.1275],
    [3, 5, 0, 0.02, 0],
  ],
};
// Apply Givens rotations to augmented system and solve the triangular factor.
function qr(rows) {
  const n = rows.length;
  for (let k = 0; k < n; k++) {
    const p = rows[k];
    for (let i = k + 1; i < n; i++) {
      const q = rows[i];
      if (q[k] === 0) continue;
      const h = Math.hypot(p[k], q[k]),
        c = p[k] / h,
        s = q[k] / h;
      for (let j = k; j <= n; j++) {
        const x = p[j],
          y = q[j];
        p[j] = c * x + s * y;
        q[j] = c * y - s * x;
      }
    }
  }
  const x = new Float64Array(n);
  for (let k = n - 1; k >= 0; k--) {
    const row = rows[k];
    assert.ok(Math.abs(row[k]) > 1e-12);
    let r = row[n];
    for (let j = k + 1; j < n; j++) r -= row[j] * x[j];
    x[k] = r / row[k];
  }
  return x;
}
function reference({ nodes, sources, links }) {
  const n = nodes.length,
    slack = nodes.find((r) => r[1] === 3)[0],
    gens = new Map(sources.map((g) => [g[0], g]));
  const vars = nodes
    .filter((r) => r[0] !== slack)
    .flatMap(([i]) => [2 * i, 2 * i + 1]);
  const v = new Float64Array(2 * n + 2);
  for (const [i] of nodes) v[2 * i] = gens.get(i)?.[2] ?? 1;
  const p = new Float64Array(n + 1),
    q = p.slice();
  function equations() {
    const ir = new Float64Array(n + 1),
      ii = ir.slice();
    for (const [i, j, r, x, b, , ratio] of links) {
      const a = ratio || 1,
        dr = v[2 * i] / a - v[2 * j],
        di = v[2 * i + 1] / a - v[2 * j + 1];
      const re = (dr * r + di * x) / (r * r + x * x),
        im = (di * r - dr * x) / (r * r + x * x);
      ir[i] += re / a - (b * v[2 * i + 1]) / (2 * a * a);
      ii[i] += im / a + (b * v[2 * i]) / (2 * a * a);
      ir[j] -= re + (b * v[2 * j + 1]) / 2;
      ii[j] += (b * v[2 * j]) / 2 - im;
    }
    const f = [];
    for (const [i, kind, pd, qd, bs] of nodes) {
      const g = gens.get(i),
        a = v[2 * i],
        b = v[2 * i + 1];
      ir[i] -= (bs * b) / 100;
      ii[i] += (bs * a) / 100;
      p[i] = a * ir[i] + b * ii[i] + pd / 100;
      q[i] = b * ir[i] - a * ii[i] + qd / 100;
      if (i !== slack)
        f.push(
          p[i] - (g?.[1] ?? 0) / 100,
          kind === 2 ? a * a + b * b - g[2] ** 2 : q[i],
        );
    }
    return f;
  }
  for (let step = 0; step < 15; step++) {
    const f = equations(),
      err = Math.max(...f.map(Math.abs));
    if (err < 1e-11) {
      const buses = nodes.map(([i]) =>
        [
          i,
          Math.hypot(v[2 * i], v[2 * i + 1]),
          (Math.atan2(v[2 * i + 1], v[2 * i]) * 180) / Math.PI,
          100 * p[i],
          100 * q[i],
        ].map((x) => +x.toFixed(11)),
      );
      const loss =
        100 * p.reduce((x, y) => x + y) - nodes.reduce((s, r) => s + r[2], 0);
      return { slack, loss: +loss.toFixed(10), buses };
    }
    const rows = f.map((r) => {
      const row = new Float64Array(f.length + 1);
      row[f.length] = -r;
      return row;
    });
    const h = 0.00001;
    vars.forEach((k, j) => {
      const x = v[k];
      v[k] = x + h;
      const plus = equations();
      v[k] = x - h;
      const minus = equations();
      v[k] = x;
      rows.forEach((row, i) => (row[j] = (plus[i] - minus[i]) / (2 * h)));
    });
    const dx = qr(rows);
    vars.forEach((k, j) => (v[k] += dx[j]));
  }
  throw Error("Reference calculation failed to converge");
}
const results = {};
for (const [id, data] of Object.entries(cases)) {
  const r = reference(data);
  console.log(id, r.loss, r.buses[r.slack - 1]);
  results[id] = r;
}
writeFileSync(dir + "reference.json", JSON.stringify(results) + "\n");
