import { c, finite, positive } from "../math/complex";
import { conditioned, seq } from "../math/matrix";

const dot = (a: number[], b: number[]) =>
  a.reduce((t, v, i) => t + v * b[i], 0);
export const project = (H: number[][], x: number[]) =>
  H.map((row) => dot(row, x));
export const peak = (v: number[]) => Math.max(0, ...v.map(Math.abs));

// Regularized upper gamma Q(df/2, J/2). Integer/half-integer log Γ via recurrence.
export function chiTail(J: number, df: number) {
  finite(J, df);
  if (J < 0 || !Number.isInteger(df) || df < 1 || df > 200)
    throw Error("ตรวจสอบค่าสถิติและองศาอิสระ 1–200");
  if (!J) return 1;
  const a = df / 2,
    x = J / 2;
  let logGamma = df % 2 ? Math.log(Math.PI) / 2 : 0;
  for (let k = a - 1; k > 0; k--) logGamma += Math.log(k);
  const scale = Math.exp(a * Math.log(x) - x - logGamma);
  if (x < a + 1) {
    let term = 1 / a,
      sum = term;
    for (let k = 1; k <= 512; k++) {
      term *= x / (a + k);
      sum += term;
      if (term <= 1e-15 * sum) return 1 - scale * sum;
    }
  } else {
    let b = x + 1 - a,
      C = 1e290,
      D = 1 / b,
      f = D;
    for (let k = 1; k <= 512; k++) {
      const q = k * (a - k);
      b += 2;
      D = b + q * D;
      C = b + q / C;
      if (Math.abs(D) < 1e-290) D = 1e-290;
      if (Math.abs(C) < 1e-290) C = 1e-290;
      D = 1 / D;
      const ratio = D * C;
      f *= ratio;
      if (Math.abs(ratio - 1) < 1e-15) return scale * f;
    }
  }
  throw Error("การคำนวณพื้นที่ใต้โค้งไคสแควร์ไม่ลู่เข้า");
}
export function chiLimit(df: number, alpha = 0.01) {
  if (!(alpha > 0 && alpha < 1)) throw Error("กำหนดระดับนัยสำคัญระหว่าง 0 กับ 1");
  let lo = 0,
    hi = 2 * df;
  while (chiTail(hi, df) > alpha) hi *= 2;
  for (let i = 0; i < 72; i++) {
    const mid = (lo + hi) / 2;
    if (chiTail(mid, df) > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
export function weights(H: number[][], sigma: number[]) {
  const n = H[0]?.length,
    m = H.length;
  if (!n || m < n || H.some((r) => r.length !== n) || sigma.length !== m)
    throw Error("จำนวนช่องวัดไม่พอหรือมิติของ H และ σ ไม่ตรงกัน");
  positive(...sigma);
  H.forEach((r) => finite(...r));
  const HTW = seq(n).map((j) => H.map((r, i) => r[j] / sigma[i] ** 2));
  const G = HTW.map((row) =>
    seq(n).map((j) => row.reduce((s, a, i) => s + a * H[i][j], 0)),
  );
  const norm = G.map((r, i) => Math.sqrt(r[i]));
  const fail =
    "ไม่สามารถสังเกตสถานะได้ครบ · H มีอันดับไม่เต็มหรือเมทริกซ์เกนใกล้เอกฐาน ลองเพิ่มช่องวัดอิสระ";
  if (norm.some((v) => !(v > 0 && Number.isFinite(v)))) throw Error(fail);
  // Scale columns to unit weighted norm before solving the normal equations.
  let factor: ReturnType<typeof conditioned>;
  try {
    factor = conditioned(
      G.map((row, i) => row.map((v, j) => c(v / norm[i] / norm[j]))),
    );
  } catch {
    throw Error(fail);
  }
  const covariance = factor.inverse.map((row, i) =>
    row.map((z, j) => z.re / norm[i] / norm[j]),
  );
  function solve(z: number[]) {
    if (z.length !== m) throw Error("จำนวนค่าที่อ่านได้ไม่ตรงกับช่องวัด");
    finite(...z);
    const rhs = project(HTW, z).map((v, j) => c(v / norm[j]));
    return factor.solve(rhs).v.map((v, j) => v.re / norm[j]);
  }
  const A = covariance.map((r) =>
    seq(m).map((i) => r.reduce((s, x, j) => s + x * HTW[j][i], 0)),
  );
  const lever = H.map((row, i) => row.reduce((s, x, j) => s + x * A[j][i], 0));
  const projected = H.map((row) => project(covariance, row));
  const Rprime = H.map((row, i) =>
    projected.map(
      (other, j) => (i === j ? sigma[i] ** 2 : 0) - dot(row, other),
    ),
  );
  return {
    G,
    covariance,
    lever,
    Rprime,
    condition: factor.condition,
    solve,
    A,
    HTW,
  };
}
export function diagnose(
  H: number[][],
  z: number[],
  sigma: number[],
  predicted: number[],
  alpha = 0.01,
) {
  const w = weights(H, sigma);
  if (z.length !== H.length || predicted.length !== z.length)
    throw Error("จำนวนข้อมูลไม่ตรงกับแถวของ H");
  finite(...z, ...predicted);
  const df = H.length - H[0].length;
  const r = z.map((v, i) => v - predicted[i]);
  const J = r.reduce((s, v, i) => s + (v / sigma[i]) ** 2, 0);
  const sd = w.lever.map((v, i) => {
    if (v > 1 + 1e-8 || v < -1e-8) throw Error("ความแปรปรวนของส่วนเหลือผิดขอบเขต");
    return 1 - v <= 1e-10 ? 0 : sigma[i] * Math.sqrt(1 - v);
  });
  const normalized = r.map((v, i) => (sd[i] ? v / sd[i] : null));
  const max = peak(normalized.map((v) => v ?? 0));
  const largest = normalized.flatMap((v, i) =>
    v !== null && max > 1e-9 && max - Math.abs(v) < 1e-8 * Math.max(1, max)
      ? [i]
      : [],
  );
  const threshold = df ? chiLimit(df, alpha) : null,
    p = df ? chiTail(J, df) : null;
  const reject = threshold === null ? null : J >= threshold;
  return {
    ...w,
    H,
    z,
    sigma,
    predicted,
    r,
    df,
    J,
    sd,
    normalized,
    max,
    largest,
    threshold,
    p,
    reject,
    alpha,
  };
}
export type Diagnostic = ReturnType<typeof diagnose>;
export function fit(H: number[][], z: number[], sigma: number[], alpha = 0.01) {
  const x = weights(H, sigma).solve(z);
  return { ...diagnose(H, z, sigma, project(H, x), alpha), x };
}
export const circuitH = [
  [5, -1],
  [-1, 5],
  [3, 1],
  [1, 3],
].map((r) => r.map((v) => v / 8));
export const circuitZ = [9.01, 3.02, 6.98, 5.01];
export function circuit(z = circuitZ, wA = 100, wV = 50) {
  positive(wA, wV);
  return fit(
    circuitH,
    z,
    [wA, wA, wV, wV].map((w) => 1 / Math.sqrt(w)),
  );
}
export function selected(
  H: number[][],
  z: number[],
  sigma: number[],
  omit: number[],
  alpha = 0.01,
) {
  if (
    new Set(omit).size !== omit.length ||
    omit.some((i) => !Number.isInteger(i) || i < 0 || i >= H.length)
  )
    throw Error("ตรวจสอบช่องวัดที่จะตัดออก");
  const ids = seq(H.length).filter((i) => !omit.includes(i));
  return {
    ...fit(
      ids.map((i) => H[i]),
      ids.map((i) => z[i]),
      ids.map((i) => sigma[i]),
      alpha,
    ),
    ids,
  };
}
export function badMeter(z4 = 4.4, alpha = 0.01, omit = -1, z2 = 3.02) {
  const z = [9.01, z2, 6.98, z4],
    sigma = [0.1, 0.1, Math.SQRT2 / 10, Math.SQRT2 / 10];
  const all = selected(circuitH, z, sigma, [], alpha);
  const k =
    omit === -1
      ? all.reject && all.largest.length === 1
        ? all.largest[0]
        : -1
      : omit;
  const next = k === -1 ? all : selected(circuitH, z, sigma, [k], alpha);
  return { all, next, k };
}
export const dcBranches = [
  [1, 2, 0.05],
  [1, 3, 0.1],
  [2, 3, 0.04],
  [2, 4, 0.0625],
  [3, 4, 0.08],
];
export function dcEstimate(
  m4 = -0.24,
  m5 = -0.22,
  s5 = 0.01,
  omit: number[] = [],
) {
  const H = dcBranches.map(([i, j, x]) =>
    [2, 3, 4].map((n) => (+(i === n) - +(j === n)) / x),
  );
  const z = [0.34, 0.26, 0.17, m4, m5],
    sigma = [0.01, 0.01, 0.01, 0.01, s5];
  const all = selected(H, z, sigma, []);
  const next = selected(H, z, sigma, omit);
  return { all, next, flows: project(H, next.x) };
}

// Park–Miller uniforms stay strictly within (0,1). One seed yields a reproducible sequence.
export function gaussian(seed: number) {
  if (!Number.isInteger(seed) || seed < 1 || seed >= 2147483647)
    throw Error("กำหนด seed เป็นจำนวนเต็มบวกที่น้อยกว่า 2147483647");
  let state = seed;
  const uniform = () => (state = (state * 48271) % 2147483647) / 2147483647;
  return () =>
    Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
}
function count(n: number) {
  if (!Number.isInteger(n) || n < 2 || n > 20000)
    throw Error("จำนวนตัวอย่างต้องเป็นจำนวนเต็มตั้งแต่ 2 ถึง 20000");
}
function moments(x: number[]) {
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  const sd = Math.sqrt(
    x.reduce((s, v) => s + (v - mean) ** 2, 0) / (x.length - 1),
  );
  return { mean, sd };
}
export function noise(
  mu = 1,
  sigma = 0.01,
  bias = 0,
  n = 1000,
  seed = 42,
  k = 2,
) {
  count(n);
  finite(mu, bias);
  positive(sigma, k);
  const rand = gaussian(seed);
  const data = seq(n).map(() => mu + bias + sigma * rand());
  const lo = mu - k * sigma,
    hi = mu + k * sigma;
  const observed = data.filter((x) => x >= lo && x <= hi).length / n;
  // Reflect towards the lower tail so that two nearly unit CDFs are never subtracted.
  const Phi = (v: number) => {
    const tail = chiTail(v * v, 1) / 2;
    return v < 0 ? tail : 1 - tail;
  };
  const offset = Math.abs(bias) / sigma;
  const probability = Phi(k - offset) - Phi(-k - offset);
  const width =
    Math.max(
      4.5 * sigma + Math.abs(bias),
      k * sigma,
      ...data.map((x) => Math.abs(x - mu)),
    ) * 1.001;
  const dx = (2 * width) / 32;
  const bins = seq(32).map((i) => ({
    x: mu - width + (i + 0.5) * dx,
    count: 0,
  }));
  for (const z of data) bins[Math.floor((z - mu + width) / dx)].count++;
  const curve = seq(161).map((i) => {
    const x = mu - width + (i * dx) / 5;
    return {
      x,
      pdf:
        Math.exp(-0.5 * ((x - mu - bias) / sigma) ** 2) /
        (sigma * Math.sqrt(2 * Math.PI)),
    };
  });
  return {
    ...moments(data),
    lo,
    hi,
    observed,
    probability,
    data,
    bins,
    width,
    dx,
    curve,
  };
}
export function uncertainty(sA = 0.1, sV = 0.14, n = 1000, seed = 42) {
  count(n);
  const truth = [16, 8],
    sigma = [sA, sA, sV, sV];
  const w = weights(circuitH, sigma),
    normal = gaussian(seed);
  const exact = project(circuitH, truth);
  const samples = seq(n).map(() => {
    const z = exact.map((v, i) => v + sigma[i] * normal());
    const x = project(w.A, z),
      fitted = project(circuitH, x);
    const J = z.reduce((s, v, i) => s + ((v - fitted[i]) / sigma[i]) ** 2, 0);
    return { x, J };
  });
  const states = truth.map((value, i) => ({
    ...moments(samples.map((s) => s.x[i])),
    value,
    theory: Math.sqrt(w.covariance[i][i]),
  }));
  return {
    ...w,
    samples,
    states,
    meanJ: moments(samples.map((s) => s.J)).mean,
  };
}
