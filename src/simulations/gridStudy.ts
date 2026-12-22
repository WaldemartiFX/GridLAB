import {
  conditioned,
  difference,
  eye,
  norm,
  times,
  type Matrix,
} from "../math/matrix";
import { type Scenario, trial } from "./workbook";
import { solveProject } from "./gridProject";
import { branchId } from "./relay";

export function zbus(Y: Matrix, ids: number[], fixedSlack: boolean) {
  const first = fixedSlack ? 1 : 0;
  const y = Y.slice(first).map((row) => row.slice(first));
  const { inverse, condition } = conditioned(y);
  const residual = norm(difference(times(y, inverse), eye(y.length)));
  if (!Number.isFinite(residual) || residual > 1e-7)
    throw Error("ผลคูณ YZ ไม่ผ่านเกณฑ์ตรวจสอบ");
  return { ids: ids.slice(first), z: inverse, residual, condition };
}
export type Outage = {
  id: string;
  endpoints: string;
  problem: string;
  minimum?: number;
  loss?: number;
  lowBus?: number;
  loading?: number;
  over?: number;
  badVoltage?: number;
  unknown?: number;
};
export function outage(a: Scenario, id: string): Outage {
  const grid = trial(a, 100, id).grid;
  const e = grid.branches.find((t) => branchId(t) === id)!;
  const endpoints = "B" + e.from + " → B" + e.to;
  try {
    const r = solveProject(grid);
    const lowest = r.buses.reduce((x, y) => (x.v < y.v ? x : y));
    const working = r.lines.filter((l, i) => grid.branches[i].on);
    const rated = working.filter((l) => l.loading != null);
    return {
      id,
      endpoints,
      problem: "",
      minimum: lowest.v,
      lowBus: lowest.id,
      loss: r.loss,
      badVoltage: r.buses.filter((b) => b.alert).length,
      loading: rated.length
        ? Math.max(...rated.map((r) => r.loading!))
        : undefined,
      over: rated.length ? rated.filter((l) => l.over).length : undefined,
      unknown: working.length - rated.length,
    };
  } catch (e) {
    return { id, endpoints, problem: (e as Error).message };
  }
}
