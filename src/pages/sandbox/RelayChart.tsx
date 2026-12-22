import { useState } from "react";
import { curves, operate, type Protection } from "../../simulations/relay";
import type { Run } from "../../simulations/protection";
import { Field } from "./Inspector";

export const seconds = (v: number) =>
  !Number.isFinite(v)
    ? "ไม่สั่งตัด"
    : v === 0
      ? "ทันที"
      : v < 0.001
        ? v.toExponential(2) + " s"
        : Number(v.toFixed(4)) + " s";
const colors = ["#5bf4d0", "#ffca76"];
export function RelayChart({ a, run }: { a: Protection; run: Run }) {
  const [test, setTest] = useState(3);
  const devices = [a.primary, a.backup],
    measured = run.events[1].current;
  const powers = (lo: number, hi: number) =>
    Array.from({ length: hi - lo + 1 }, (_, k) => k + lo);
  const floor = (x: number) => Math.floor(Math.log10(x)),
    ceil = (x: number) => Math.ceil(Math.log10(x));
  const xmin = Math.min(
      -1,
      floor(test),
      ...devices.map((r) =>
        floor(Math.min(r.pickup, r.high || Infinity) * 0.9),
      ),
    ),
    xmax = Math.max(
      1,
      ceil(test),
      ...measured.map((v) => ceil(v * 1.1)),
      ...devices.map((r) => ceil(Math.max(r.pickup * 10, r.high * 1.1))),
    );
  const times = devices.map((r, k) => operate(r, measured[k]));
  const valid = [...times, ...devices.map((d) => operate(d, test))].filter(
      (v) => v > 0 && Number.isFinite(v),
    ),
    ymin = Math.min(-2, ...valid.map(floor)),
    ymax = Math.max(2, ...valid.map(ceil));
  const x = (v: number) => 64 + (464 * (Math.log10(v) - xmin)) / (xmax - xmin),
    y = (v: number) => 20 + (226 * (ymax - Math.log10(v))) / (ymax - ymin);
  const tick = (k: number) => (Math.abs(k) < 4 ? String(10 ** k) : "1e" + k);
  const testX = x(test);
  return (
    <div className="fp-chart panel">
      <div className="kicker">Time–Current Characteristic</div>
      <h3>กราฟเวลา–กระแส</h3>
      <svg
        viewBox="-14 -20 575 322"
        role="img"
        aria-label="กราฟเวลาและกระแสของรีเลย์หลักกับรีเลย์สำรอง สเกลลอการิทึม"
      >
        <defs>
          <clipPath id="fp-plot">
            <rect x={64} y={20} width={464} height={226} />
          </clipPath>
        </defs>
        {powers(ymin, ymax).map((k) => (
          <g key={k}>
            <line
              x1={64}
              x2={528}
              y1={y(10 ** k)}
              y2={y(10 ** k)}
              stroke="#36516d"
            />
            <text x={55} y={y(10 ** k) + 5} textAnchor="end">
              {tick(k)}
            </text>
          </g>
        ))}
        {powers(xmin, xmax).map((k) => (
          <g key={k}>
            <line
              x1={x(10 ** k)}
              x2={x(10 ** k)}
              y1={20}
              y2={246}
              stroke="#36516d"
            />
            <text x={x(10 ** k)} y={267} textAnchor="middle">
              {tick(k)}
            </text>
          </g>
        ))}
        <text x={6} y={0}>
          t (s)
        </text>
        <text x={295} y={290} textAnchor="middle">
          I (pu)
        </text>
        <line
          x1={testX}
          x2={testX}
          y1={20}
          y2={246}
          stroke="#eef5ff"
          strokeDasharray="3 5"
        />
        {devices.map((r, k) => {
          const color = colors[k],
            high = r.high || Infinity,
            limit = Math.min(high, 10 ** xmax);
          const points =
            limit <= r.pickup
              ? []
              : Array.from({ length: 361 }, (_, j) => {
                  const v =
                    r.pickup *
                    (1 + 1e-6) *
                    (limit / (r.pickup * (1 + 1e-6))) ** (j / 360);
                  return x(v) + "," + y(operate({ ...r, high: 0 }, v));
                });
          const t = times[k],
            current = measured[k],
            trial = operate(r, test);
          return (
            <g key={k}>
              <g clipPath="url(#fp-plot)">
                <polyline
                  fill="none"
                  points={points.join(" ")}
                  stroke={color}
                  strokeWidth="3"
                  strokeDasharray={k ? "9 4" : undefined}
                />
                {r.high > 0 && (
                  <line
                    x1={x(r.high)}
                    x2={x(r.high)}
                    y1={
                      r.high > r.pickup
                        ? y(operate({ ...r, high: 0 }, r.high))
                        : 20
                    }
                    y2={246}
                    stroke={color}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                  />
                )}
                {trial > 0 && Number.isFinite(trial) && (
                  <circle
                    cx={testX}
                    cy={y(trial)}
                    r={5}
                    stroke={color}
                    strokeWidth="2"
                    fill="#081d32"
                  />
                )}
              </g>
              {Number.isFinite(t) && current >= 10 ** xmin && (
                <circle
                  cx={x(current)}
                  cy={t ? y(t) : 246}
                  r={6}
                  fill={color}
                  stroke="#081d32"
                  strokeWidth={1.8}
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className="fp-key">
        {devices.map((r, k) => (
          <span key={k}>
            R{k + 1} · {r.curve} · {seconds(times[k])}
          </span>
        ))}
      </div>
      <p>
        จุดทึบคือค่าตอนเริ่มฟอลต์ เส้นตั้งสีขาวใช้เปรียบเทียบเวลาเมื่อป้อนกระแสเท่ากัน
        จุดบนขอบล่างที่สั่งตัดทันทีแทนเวลา 0 s ซึ่งแสดงบนแกน log ไม่ได้
      </p>
      <Field
        name="กระแสทดสอบ"
        value={test}
        min={0.01}
        max={200}
        step={0.01}
        slider={Math.min(
          200,
          Math.max(10, Math.ceil(test), ...devices.map((r) => r.pickup * 5)),
        )}
        unit="pu"
        set={setTest}
      />
      <div className="sg-reading">
        {devices.map((r, k) => (
          <span key={k}>
            R{k + 1} · {seconds(operate(r, test))}
          </span>
        ))}
      </div>
      <p>
        กระแสเป็น pu บนฐาน ณ จุดวัดของแต่ละรีเลย์ เมื่อจุดวัดอยู่คนละระดับแรงดันหรือวัดคนละปริมาณ
        ให้ใช้กระแสที่วัดได้จริงในการตรวจเวลา
      </p>
      <details>
        <summary>สมการและค่าคงที่</summary>
        <p>
          เมื่อ M = I/Iₚ &gt; 1 เวลารีเลย์ t = TMS × k / (Mᵅ − 1) วินาที
          หากกระแสถึงค่าตัดทันที จะส่งคำสั่งที่เวลา 0 โดยยังต้องรอเบรกเกอร์เปิด
        </p>
        {Object.entries(curves).map(([k, r]) => (
          <p key={k}>
            {r.name} · k = {r.k} · α = {r.alpha}
          </p>
        ))}
        <a
          href="https://library.e.abb.com/public/b22ec718635f225cc1257b130056cc6a/REF601_IEC_UM_1MDU07204-YN_ENc.pdf#page=32"
          target="_blank"
          rel="noreferrer"
        >
          ABB REF601 · §4.7.2
        </a>
      </details>
    </div>
  );
}
