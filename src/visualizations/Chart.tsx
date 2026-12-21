import { memo, useEffect, useRef, useState } from "react";
import { fmt } from "../components/LabShell";
export const colors = ["#63f6d5", "#ffb66c", "#83b7ff", "#f79dd4", "#fff"];
export type Point = [number, number];
export type Series = {
  name: string;
  points: Point[];
  color?: string;
  dash?: string;
};
type Props = {
  series: Series[];
  domain: Point;
  range: Point;
  xUnit: string;
  yUnit: string;
  cursor?: number;
  dots?: Point[];
  events?: number[];
  areas?: { points: Point[]; color: string }[];
};
const Grid = memo(
  function Grid({
    series,
    domain,
    range,
    xUnit,
    yUnit,
    width,
    events,
    areas,
  }: Props & { width: number }) {
    const [lo, hi] = domain,
      [min, max] = range;
    const X = (x: number) => 78 + ((x - lo) * (width - 100)) / (hi - lo),
      Y = (y: number) => 202 - ((y - min) * 166) / (max - min);
    const nx = width < 425 ? 3 : 5;
    function line(points: Point[]) {
      return points
        .map(([x, y]) => X(x).toFixed(2) + "," + Y(y).toFixed(2))
        .join(" ");
    }
    return (
      <>
        <text x="8" y="19">
          {yUnit}
        </text>
        <text x={width - 12} y="19" textAnchor="end">
          {xUnit}
        </text>
        {Array.from({ length: nx + 1 }, (_, i) => {
          const v = lo + (i * (hi - lo)) / nx;
          return (
            <g key={i}>
              <path d={"M" + X(v) + " 36V202"} stroke="#29465e" />
              <text x={X(v)} y={222} textAnchor="middle">
                {fmt(v, 2)}
              </text>
            </g>
          );
        })}
        {[0, 1, 2, 3, 4].map((i) => {
          const v = min + (i * (max - min)) / 4;
          return (
            <g key={i}>
              <path d={"M78 " + Y(v) + "H" + (width - 22)} stroke="#355168" />
              <text x="71" y={Y(v) + 4} textAnchor="end">
                {Math.abs(v) < (max - min) * 1e-5
                  ? "0"
                  : Math.abs(v) > 9999
                    ? v.toExponential(1)
                    : fmt(v, Math.abs(max - min) < 0.1 ? 4 : 2)}
              </text>
            </g>
          );
        })}
        {areas?.map(({ points, color }, i) => (
          <polygon key={i} points={line(points)} fill={color} opacity=".35" />
        ))}
        {series.map(({ points, color, dash }, i) => (
          <polyline
            key={i}
            points={line(points)}
            fill="none"
            stroke={color ?? colors[i]}
            strokeDasharray={dash}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        ))}
        {events?.map(
          (x, i) =>
            x >= lo &&
            x <= hi && (
              <g key={i}>
                <path
                  d={"M" + X(x) + " 29V202"}
                  stroke={colors[i + 1]}
                  strokeDasharray="4 4"
                />
                <text
                  x={X(x)}
                  y={25}
                  fill={colors[i + 1]}
                  textAnchor={i ? "start" : "end"}
                >
                  {i ? "C" : "F"}
                </text>
              </g>
            ),
        )}
      </>
    );
  },
  (a, b) =>
    a.width === b.width &&
    a.series === b.series &&
    a.range.join() === b.range.join() &&
    a.domain.join() === b.domain.join() &&
    a.areas === b.areas &&
    a.events === b.events &&
    a.xUnit === b.xUnit &&
    a.yUnit === b.yUnit,
);
export function Chart(props: Props) {
  const {
    series,
    domain: [lo, hi],
    range: [min, max],
    cursor,
    dots,
  } = props;
  const ref = useRef<HTMLDivElement>(null),
    [width, resize] = useState(550);
  useEffect(() => {
    const o = new ResizeObserver(([e]) =>
      resize(Math.max(269, Math.floor(e.contentRect.width))),
    );
    o.observe(ref.current!);
    return () => o.disconnect();
  }, []);
  const X = (x: number) => 78 + ((x - lo) * (width - 100)) / (hi - lo),
    Y = (y: number) => 202 - ((y - min) * 166) / (max - min);
  return (
    <div ref={ref} className="plot">
      <div className="legend">
        {series.map((s, i) => (
          <span key={s.name} style={{ color: s.color ?? colors[i] }}>
            <svg
              aria-hidden
              width="22"
              height="10"
              style={{ width: 22, display: "inline-block" }}
            >
              <path
                d="M0 5H22"
                stroke="currentColor"
                strokeDasharray={s.dash}
                strokeWidth="2.3"
              />
            </svg>{" "}
            {s.name}
          </span>
        ))}
      </div>
      <svg
        role="img"
        aria-label={
          series.map((s) => s.name).join(", ") +
          " · " +
          props.yUnit +
          " / " +
          props.xUnit
        }
        viewBox={"0 0 " + width + " 234"}
      >
        <Grid {...props} width={width} />
        {cursor !== undefined && cursor >= lo && cursor <= hi && (
          <line
            x1={X(cursor)}
            x2={X(cursor)}
            y1={36}
            y2={202}
            stroke="white"
            opacity=".7"
          />
        )}
        {dots?.map(([x, y], i) => (
          <circle
            key={i}
            cx={X(x)}
            cy={Y(y)}
            r={4.5}
            stroke="#081d32"
            fill={colors[i]}
          />
        ))}
      </svg>
    </div>
  );
}
export function Diagram({
  label,
  children,
  box = "0 0 360 200",
}: {
  label: string;
  children: React.ReactNode;
  box?: string;
}) {
  return (
    <svg viewBox={box} className="diagram" role="img" aria-label={label}>
      {children}
    </svg>
  );
}
