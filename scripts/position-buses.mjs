import { readFileSync, writeFileSync } from "node:fs";
const dir = "src/simulations/cases/";
const cases = JSON.parse(readFileSync(dir + "ieee.json"));
// Stress layout with graph distances. Coordinates only, never passed to the solver.
function layout({ nodes, links }) {
  const n = nodes.length,
    points = nodes.map((_, i) => [
      Math.cos(i * 2.4) * 100,
      Math.sin(i * 2.4) * 100,
    ]);
  const d = points.map((_, i) =>
    points.map((_, j) => (i === j ? 0 : Infinity)),
  );
  for (const [i, j] of links) d[i - 1][j - 1] = d[j - 1][i - 1] = 1;
  for (let k = 0; k < n; k++)
    for (const row of d)
      for (let j = 0; j < n; j++) row[j] = Math.min(row[j], row[k] + d[k][j]);
  function fit() {
    for (let a = 0; a < 2; a++) {
      const vs = points.map((p) => p[a]),
        min = Math.min(...vs),
        scale = (a ? 432 : 716) / (Math.max(...vs) - min);
      points.forEach((p) => (p[a] = (p[a] - min) * scale));
    }
  }
  for (let step = 0; step < 500; step++) {
    for (const [i, p] of points.entries()) {
      let sx = 0,
        sy = 0,
        w = 0;
      for (const [j, q] of points.entries())
        if (i !== j) {
          const l = d[i][j],
            x = p[0] - q[0],
            y = p[1] - q[1],
            r = Math.hypot(x, y) || 0.01,
            k = 1 / (l * l),
            t = ((l * 55) / r - 1) * k;
          sx += x * t;
          sy += y * t;
          w += k;
        }
      p[0] += sx / w;
      p[1] += sy / w;
    }
  }
  fit();
  const gap = n < 40 ? 58 : n < 80 ? 44 : 32;
  for (let s = 0; s < 300; s++) {
    for (const [i, p] of points.entries())
      for (let j = i + 1; j < n; j++) {
        const q = points[j],
          dx = p[0] - q[0],
          dy = p[1] - q[1],
          r = Math.hypot(dx, dy) || 0.01;
        if (r < gap) {
          const t = (gap / r - 1) * 0.5;
          p[0] += dx * t;
          p[1] += dy * t;
          q[0] -= dx * t;
          q[1] -= dy * t;
        }
      }
    fit();
  }
  return points.map(([x, y]) => [
    62 + Math.round(x),
    110 + Math.round(y / 1.8),
  ]);
}
const layouts = Object.fromEntries(
  Object.entries(cases).map(([id, data]) => [id, layout(data)]),
);
layouts[14] = [
  [80, 225],
  [210, 165],
  [355, 112],
  [355, 225],
  [205, 300],
  [355, 343],
  [520, 162],
  [545, 111],
  [570, 230],
  [565, 290],
  [470, 308],
  [500, 350],
  [630, 347],
  [762, 285],
];
writeFileSync(dir + "layout.json", JSON.stringify(layouts) + "\n");
