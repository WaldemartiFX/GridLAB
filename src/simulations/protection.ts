import {
  attached,
  checkProtection,
  grading,
  operate,
  type Relay,
  type Protection,
} from "./relay";
import { snapshot, type Snapshot } from "./faultNetwork";
import type { Project, Solution } from "./gridProject";

export function measurement(state: Snapshot, d: Relay) {
  const m = state.meters.get(d.at);
  if (!m) throw Error("ไม่พบจุดวัดกระแส กรุณาเลือกตำแหน่งรีเลย์ใหม่");
  return d.element === "ground" ? m.ground : m.max;
}
export type Status = "idle" | "timing" | "trip" | "failed" | "open";
export type Event = {
  time: number;
  action: "before" | "fault" | "trip" | "open" | "fail";
  devices: number[];
  state: Snapshot;
  status: Status[];
  progress: number[];
  current: number[];
};
// A separate clock per relay integrates dt / t(I) between discontinuities.
// Once tripped, the breaker action remains scheduled even if another CB opens first.
export function simulate(p: Project, ac: Solution, a: Protection) {
  checkProtection(a);
  if (!attached(p, a)) throw Error("ตำแหน่งฟอลต์หรือจุดวัดไม่ได้ต่อใช้งาน");
  const relays = [a.primary, a.backup];
  const opened = new Set<string>(),
    events: Event[] = [];
  let t = 0,
    state = snapshot(p, ac, a, opened, false);
  const status: Status[] = ["idle", "idle"],
    progress = [0, 0],
    end = [Infinity, Infinity];
  const read = () => relays.map((r) => measurement(state, r));
  const record = (action: Event["action"], devices: number[] = []) =>
    events.push({
      action,
      time: t,
      devices,
      state,
      current: read(),
      status: status.slice(),
      progress: progress.slice(),
    });
  record("before");
  const pretrip = read().map((i, k) => Number.isFinite(operate(relays[k], i)));
  state = snapshot(p, ac, a, opened, true);
  const margin = grading(a, read());
  function times() {
    return read().map((i, k) => {
      if (status[k] !== "idle" && status[k] !== "timing") return Infinity;
      const duration = operate(relays[k], i);
      if (!Number.isFinite(duration)) {
        progress[k] = 0;
        status[k] = "idle";
      } else status[k] = "timing";
      return duration;
    });
  }
  times();
  record("fault");
  let cleared: number | null = null;
  for (let step = 0; step < 6; step++) {
    const durations = times();
    const due = durations.map((d, k) =>
      Number.isFinite(d) ? t + d * (1 - progress[k]) : Infinity,
    );
    const next = Math.min(...due, ...end);
    if (!Number.isFinite(next)) break;
    const group = (xs: number[]) => [0, 1].filter((k) => xs[k] <= next + 1e-10);
    const commands = group(due),
      operations = group(end);
    durations.forEach((d, k) => {
      if (Number.isFinite(d))
        progress[k] = d === 0 ? 1 : Math.min(1, progress[k] + (next - t) / d);
    });
    t = next;
    if (commands.length) {
      for (const k of commands) {
        status[k] = "trip";
        progress[k] = 1;
        end[k] = t + relays[k].breaker / 1000;
      }
      record("trip", commands);
    }
    if (operations.length) {
      const failed = operations.filter((k) => relays[k].fail),
        success = operations.filter((k) => !relays[k].fail);
      for (const k of operations) {
        status[k] = relays[k].fail ? "failed" : "open";
        end[k] = Infinity;
        if (!relays[k].fail) opened.add(relays[k].at);
      }
      if (success.length) {
        state = snapshot(p, ac, a, opened, true);
        if (!state.feeding && cleared === null) cleared = t;
        times();
      }
      if (failed.length) record("fail", failed);
      if (success.length) record("open", success);
    }
  }
  return {
    events,
    margin,
    cleared,
    pretrip,
    final: state,
    first: events[1].state,
  };
}
export type Run = ReturnType<typeof simulate>;
