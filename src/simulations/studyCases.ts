import cases from "./cases/ieee.json";
import layout from "./cases/layout.json";
import {
  type Project,
  newGen,
  connection,
  fourBusProject,
} from "./gridProject";

export type Study = NonNullable<Project["study"]>;
export const systems = ["14", "30", "57", "118"] as const;
export function title(id: Study) {
  return id === "three"
    ? "ระบบฝึก 3 บัส"
    : id === "five"
      ? "ระบบฝึก 5 บัส"
      : "IEEE " + id + " บัส";
}
export function source(id: Study) {
  return id === "three" || id === "five" ? null : cases[id].file + ".m";
}
export function testSystem(study: Study): Project {
  if (study === "three") {
    return {
      version: 1,
      study,
      slack: 1,
      buses: [
        { id: 1, x: 115, y: 135, kv: 230, gen: newGen(0, 1.04) },
        { id: 2, x: 725, y: 135, kv: 230, gen: newGen(60, 1.02) },
        { id: 3, x: 420, y: 330, kv: 230, load: { mw: 100, mvar: 40 } },
      ],
      branches: [
        [1, 2, 0.02, 0.06, 0.03],
        [1, 3, 0.08, 0.24, 0.025],
        [2, 3, 0.06, 0.18, 0.02],
      ].map(([i, j, r, x, b], k) => ({
        ...connection(k + 1, i, j, "line"),
        r,
        x,
        b,
      })),
    };
  }
  if (study === "five") {
    const p = fourBusProject();
    p.buses.push({ id: 5, x: 340, y: 345, kv: 115, load: p.buses[2].load });
    delete p.buses[2].load;
    p.buses[2].x = p.buses[0].x = 165;
    p.buses[3].x = p.buses[1].x = 675;
    p.buses[2].y = p.buses[3].y = 280;
    p.buses[0].y = p.buses[1].y = 110;
    p.branches.push({
      ...connection(5, 3, 5, "transformer"),
      x: 0.02,
      r: 0,
      rating: 300,
    });
    return { ...p, study };
  }
  const { nodes, sources, links } = cases[study];
  return {
    version: 1,
    study,
    slack: nodes.find((b) => b[1] === 3)![0],
    buses: nodes.map(([id, , mw, mvar, shunt, kv], k) => {
      const g = sources.find((a) => a[0] === id),
        [x, y] = layout[study][k];
      return {
        id,
        x,
        y,
        kv,
        shunt,
        load: mw || mvar ? { mw, mvar } : undefined,
        gen: g
          ? { mw: g[1], v: g[2], limited: false, min: g[3], max: g[4] }
          : undefined,
      };
    }),
    branches: links.map(([from, to, r, x, b, rating, a], k) => ({
      ...connection(k + 1, from, to, a ? "transformer" : "line"),
      r,
      x,
      b,
      rating,
      tap: a ? 1 / a : 1,
    })),
  };
}
