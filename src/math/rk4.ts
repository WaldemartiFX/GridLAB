export type State = { d: number; w: number };
// Autonomous two-state system. Caller holds the topology fixed across all four stages.
export function rk4(y: State, h: number, f: (s: State) => State): State {
  const offset = (k: State, s: number) => ({
    d: y.d + s * k.d,
    w: y.w + s * k.w,
  });
  const a = f(y),
    b = f(offset(a, h / 2)),
    c = f(offset(b, h / 2)),
    d = f(offset(c, h));
  return {
    d: y.d + (h * (a.d + 2 * b.d + 2 * c.d + d.d)) / 6,
    w: y.w + (h * (a.w + 2 * b.w + 2 * c.w + d.w)) / 6,
  };
}
