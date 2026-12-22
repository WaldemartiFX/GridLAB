// Run from project root after placing the four cited MATPOWER data files in tmp/.
// Read only numerical rows, never execute the source files.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const cases = {};
for (const size of [14, 30, 57, 118]) {
  const file = size === 30 ? "case_ieee30" : "case" + size;
  const bytes = readFileSync("tmp/" + file + ".m");
  const data = bytes.toString("utf8").replace(/%[^\n]*/g, "");
  assert.match(data, /mpc\.baseMVA\s*=\s*100;/);
  const table = (key, n) =>
    data
      .split("mpc." + key + " = [")[1]
      .split("];")[0]
      .trim()
      .split(";")
      .filter((s) => s.trim())
      .map((s) => {
        const row = s.trim().split(/\s+/).map(Number);
        assert.ok(row.length >= n && row.every(Number.isFinite));
        return row;
      });
  const buses = table("bus", 13),
    gen = table("gen", 10),
    branches = table("branch", 13);
  assert.equal(buses.length, size);
  assert.ok(
    buses.every(
      ([id, kind, , , gs], i) =>
        id === i + 1 && [1, 2, 3].includes(kind) && gs === 0,
    ),
  );
  assert.ok(branches.every((e) => e[9] === 0 && e[10] === 1));
  assert.ok(gen.every((g) => g[7] === 1));
  assert.equal(new Set(gen.map((g) => g[0])).size, gen.length);
  assert.equal(buses.filter((b) => b[1] !== 1).length, gen.length);
  const result = {
    file,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    nodes: buses.map(([id, kind, p, q, , bs, , v, angle, kv]) => [
      id,
      kind,
      p,
      q,
      bs,
      kv,
      v,
      angle,
    ]),
    sources: gen.map(([id, p, , max, min, v]) => [id, p, v, min, max]),
    links: branches.map(([i, j, r, x, b, rate, , , ratio]) => [
      i,
      j,
      r,
      x,
      b,
      rate,
      ratio,
    ]),
  };
  console.log(
    size,
    branches.length,
    gen.length,
    "slack",
    buses.find((b) => b[1] === 3),
    "kv",
    [...new Set(buses.map((b) => b[9]))],
    "special links",
    result.links.filter(
      ([i, j, r, x, b, rate, t]) =>
        b < 0 ||
        x <= 0 ||
        rate !== 0 ||
        (b && t) ||
        (!t && buses[i - 1][9] !== buses[j - 1][9]),
    ),
    "Q invalid",
    result.sources.filter((g) => g[3] >= g[4]),
    "max B",
    Math.max(...result.links.map((l) => l[4])),
    "negative PG",
    result.sources.filter((g) => g[1] < 0),
  );
  cases[size] = result;
}
mkdirSync("src/simulations/cases", { recursive: true });
writeFileSync(
  "src/simulations/cases/ieee.json",
  JSON.stringify(cases, null, 1).replace(
    /\[\s*([-\d.,\s]+)\s*\]/g,
    (_, r) => "[" + r.replace(/\s+/g, "") + "]",
  ) + "\n",
);
