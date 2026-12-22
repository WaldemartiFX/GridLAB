import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  atPoint,
  direction,
  type Point,
  type Branch,
  type Choice,
  type Project,
  type Solution,
  type Tool,
  type Flow,
  type Node,
} from "../../simulations/gridProject";
import { code, fmt, firstSpace, label, tools, type Relocate } from "./editor";
import { Minus, Plus, Pause, Play, Maximize } from "lucide-react";
import type { Snapshot } from "../../simulations/faultNetwork";
import { mag } from "../../math/complex";

type Props = {
  fault?: {
    state: Snapshot;
    target: string;
    percent: number;
    relays: { at: string; status: string }[];
  };
  project: Project;
  result?: Solution;
  active: Choice | null;
  tool: Tool;
  start?: number;
  action: (tool: Tool, p: Point, target?: Choice) => void;
  move: (id: number, pos: Point) => void;
  transfer: Relocate;
};
const ink = "#cee3f6",
  mint = "#5bf4d0",
  blue = "#78bbff",
  amber = "#ffca76",
  rose = "#ff939c";
const key = (e: Branch): Choice => ({ kind: e.type, id: e.id });
const path = (a: Point, b: Point) =>
  "M" + a.x + " " + a.y + "L" + b.x + " " + b.y;
const mix = (a: Point, b: Point, k: number) => ({
  x: a.x + (b.x - a.x) * k,
  y: a.y + (b.y - a.y) * k,
});
function Pulse({
  a,
  b,
  power,
  color,
  speed,
  compact,
}: {
  a: Point;
  b: Point;
  power: number;
  compact: boolean;
  color: string;
  speed: number;
}) {
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const pt = mix(a, b, compact ? 0.54 : 0.68);
  return (
    <g pointerEvents="none" className="sg-flow" color={color}>
      <path
        className="sg-train"
        d={path(a, b)}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3.7"
        strokeDasharray="8 36"
        style={{
          animationDuration:
            1.65 / (1 + Math.min(Math.abs(power), 400) / 55) / speed + "s",
        }}
      />
      <path
        d={compact ? "M-4 -3.8 L1 0 L-4 3.8" : "M-6 -6 L2 0 L-6 6"}
        transform={"translate(" + pt.x + " " + pt.y + ") rotate(" + angle + ")"}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}
function branchText(e: Branch, flow: Flow | undefined, percent: boolean) {
  if (!e.on) return "OPEN";
  if (!flow) return code(key(e));
  if (percent) return flow.loading === null ? "—" : fmt(flow.loading, 0) + "%";
  return direction(flow) === "both"
    ? "↔"
    : fmt(Math.max(0, flow.from, flow.to), 1);
}
function BranchShape({
  e,
  source,
  dest,
  flow,
  offset,
  selected,
  speed,
  percent,
  compact,
}: {
  e: Branch;
  source: Point;
  dest: Point;
  flow?: Flow;
  offset: number;
  selected: boolean;
  speed: number;
  percent: boolean;
  compact: boolean;
}) {
  const dx = dest.x - source.x,
    dy = dest.y - source.y,
    len = Math.hypot(dx, dy) || 1;
  const shift = (p: Point) => ({
    x: p.x - (dy * offset) / len,
    y: p.y + (dx * offset) / len,
  });
  const a = shift(source),
    b = shift(dest),
    mid = mix(a, b, 0.5),
    angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const way = flow && e.on ? direction(flow) : "idle",
    tx = e.type === "transformer";
  const color = !e.on ? "#98b2cc" : flow?.over ? rose : flow ? mint : ink;
  const split = way === "both";
  const val = branchText(e, flow, percent);
  const stroke =
    "M" +
    source.x +
    " " +
    source.y +
    " L" +
    a.x +
    " " +
    a.y +
    " L" +
    b.x +
    " " +
    b.y +
    " L" +
    dest.x +
    " " +
    dest.y;
  const w = Math.max(50, val.length * 9 + 15);
  const horizontal = Math.abs(dx) > Math.abs(dy);
  const lx = mid.x + (tx && !horizontal ? 41 : 0),
    ly = mid.y + (tx && horizontal ? (dy > 0 ? 30 : -30) : 0);
  return (
    <>
      <path
        d={stroke}
        fill="none"
        stroke="transparent"
        strokeWidth={compact ? 11 : 26}
      />
      {selected && (
        <path
          d={stroke}
          stroke="#78bbff"
          strokeOpacity=".29"
          strokeWidth="12"
          fill="none"
        />
      )}
      <path
        d={stroke}
        fill="none"
        stroke={
          e.on
            ? flow?.over
              ? rose
              : compact && tx
                ? amber
                : "#457493"
            : "#7791aa"
        }
        strokeWidth={compact ? 1.6 : 3}
        strokeDasharray={e.on ? undefined : "7 8"}
      />
      {flow &&
        way !== "idle" &&
        (split ? (
          <>
            <Pulse
              compact={compact}
              a={a}
              b={mid}
              power={flow.from}
              color={color}
              speed={speed}
            />
            <Pulse
              compact={compact}
              a={b}
              b={mid}
              power={flow.to}
              color={color}
              speed={speed}
            />
          </>
        ) : (
          <Pulse
            compact={compact}
            a={way === "reverse" ? b : a}
            b={way === "reverse" ? a : b}
            power={Math.max(flow.from, flow.to)}
            color={color}
            speed={speed}
          />
        ))}
      {tx && !compact && (
        <g
          transform={
            "translate(" + mid.x + " " + mid.y + ") rotate(" + angle + ")"
          }
        >
          <rect x="-26" y="-16" width="52" height="32" rx="8" fill="#081d32" />
          {[-10, 10].map((x) => (
            <circle
              key={x}
              cx={x}
              r="14"
              fill="none"
              stroke={e.on ? blue : ink}
              strokeWidth="2.6"
            />
          ))}
        </g>
      )}
      {(!compact || selected) && (
        <g transform={"translate(" + lx + " " + ly + ")"}>
          <rect
            x={-w / 2}
            y="-13"
            width={w}
            height="26"
            rx="7"
            fill={flow?.over ? "#532735" : "#102d45"}
            stroke={selected ? blue : flow?.over ? rose : "#315675"}
            strokeWidth={selected ? 2 : 1}
          />
          <text y="5" fill={color} fontSize="15">
            {val}
          </text>
        </g>
      )}
    </>
  );
}

// Keep attached devices clear of the adjoining bus and as far from outgoing lines as possible.
function sockets(b: Node, p: Project, portrait: boolean) {
  const adjacent = p.branches
    .filter((e) => e.from === b.id || e.to === b.id)
    .map((e) =>
      p.buses.find((n) => n.id === (e.from === b.id ? e.to : e.from))!,
    );
  const sides = [
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 1, y: 0 },
  ];
  const score = (u: Point) =>
    Math.max(
      0,
      ...adjacent.map(
        (d) =>
          ((d.x - b.x) * u.x + (d.y - b.y) * u.y) /
          (Math.hypot(d.x - b.x, d.y - b.y) || 1),
      ),
    );
  function socket(k: number, exclude?: Point) {
    const best = [k, 2, 3, 1 - k]
      .map((i) => sides[i])
      .filter(
        (u) =>
          u !== exclude &&
          (!u.x || (b.x + u.x * 96 >= 55 && b.x + u.x * 96 <= 785)),
      )
      .sort((u, v) => score(u) - score(v))[0];
    return best;
  }
  const generator = socket(0),
    load = socket(1, b.gen ? generator : undefined);
  const orient = (u: Point) => (portrait ? { x: u.y, y: u.x } : u);
  return { gen: orient(generator), load: orient(load) };
}
function Device({
  kind,
  id,
  u,
  mw,
  selected,
}: {
  kind: "gen" | "load";
  id: number;
  u: Point;
  mw?: number;
  selected: boolean;
}) {
  const gen = kind === "gen",
    color = gen ? mint : amber;
  const x = u.x * 86,
    y = u.y * 62;
  const value = mw === undefined ? "" : " " + fmt(mw, 1);
  return (
    <>
      <line
        x1={0}
        y1={0}
        x2={x}
        y2={y}
        stroke={color}
        strokeWidth="2.5"
        pointerEvents="none"
      />
      <g transform={"translate(" + x + " " + y + ")"}>
        <circle
          r={26}
          fill={selected ? "#1f4863" : "#081d32"}
          stroke={selected ? color : "transparent"}
          strokeWidth="1.8"
          strokeDasharray="4 3"
        />
        {gen ? (
          <>
            <circle r="19" fill="#103b42" stroke={color} strokeWidth="2.6" />
            <path
              d="M-12 0 Q-6 -15 0 0 T12 0"
              fill="none"
              stroke={color}
              strokeWidth="2.5"
            />
          </>
        ) : (
          <path
            d="M-17 -13 H17 L0 16Z"
            transform={"rotate(" + (-90 * u.x + (u.y === -1 ? 180 : 0)) + ")"}
            fill="#493a30"
            stroke={color}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        )}
        <text
          x={-u.x * 20}
          y={u.y === -1 ? -30 : 38}
          fill={color}
          fontSize="15"
        >
          {(gen ? "G" : "D") + id + value}
        </text>
      </g>
    </>
  );
}

export function Diagram({
  project,
  fault,
  result,
  active,
  tool,
  start,
  action,
  move,
  transfer,
}: Props) {
  const svg = useRef<SVGSVGElement>(null),
    shell = useRef<HTMLDivElement>(null);
  const [small, narrow] = useState(false),
    [zoom, setZoom] = useState(1);
  const compact = project.buses.length > 8,
    portrait = small && !compact;
  useEffect(() => setZoom(1), [compact, project.study]);
  const [drag, setDrag] = useState<{ id: number; pos: Point } | null>(null);
  const [tip, hover] = useState<Point | null>(null);
  const [playing, play] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [speed, rate] = useState(1),
    [percent, metric] = useState(false);
  const [ghost, setGhost] = useState<{
    at: Point;
    kind: "gen" | "load";
    id: number;
  } | null>(null);
  const gesture = useRef<{
    base: Point;
    origin: Node;
    pointer: number;
    kind: "bus" | "gen" | "load";
  } | null>(null);
  useEffect(() => {
    const obs = new ResizeObserver(([entry]) =>
      narrow(entry.contentRect.width < 565),
    );
    obs.observe(shell.current!);
    return () => obs.disconnect();
  }, []);
  const proj = drag
    ? {
        ...project,
        buses: project.buses.map((n) =>
          n.id === drag.id ? { ...n, ...drag.pos } : n,
        ),
      }
    : project;
  function projectPoint(b: Point) {
    if (compact) return { x: b.x, y: (b.y - 110) * 1.8 + 34 };
    return portrait ? { x: b.y, y: b.x * 0.82 } : b;
  }
  function branchOffset(e: Branch) {
    const group = proj.branches.filter(
      (l) =>
        (e.from === l.from && e.to === l.to) ||
        (e.to === l.from && e.from === l.to),
    );
    return (
      (group.indexOf(e) - (group.length - 1) / 2) *
      Math.min(
        compact ? 11 : 54,
        (compact ? 20 : 92) / Math.max(1, group.length - 1),
      ) *
      (e.from > e.to ? -1 : 1)
    );
  }
  function terminalPoint(e: Branch, position: number) {
    const a = here(e.from),
      b = here(e.to),
      pt = mix(a, b, position),
      dx = b.x - a.x,
      dy = b.y - a.y;
    const shift = branchOffset(e) / (Math.hypot(dx, dy) || 1);
    return { x: pt.x - shift * dy, y: pt.y + shift * dx };
  }
  function point(e: { clientX: number; clientY: number }) {
    const t = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    );
    if (compact) return { x: t.x, y: (t.y - 34) / 1.8 + 110 };
    return portrait ? { x: t.y / 0.82, y: t.x } : { x: t.x, y: t.y };
  }
  const here = (id: number) =>
    projectPoint(proj.buses.find((b) => b.id === id)!);
  const isActive = (c: Choice) => active?.id === c.id && active.kind === c.kind;
  function choose(e: { target: EventTarget }): Choice | undefined {
    const g = (e.target as Element).closest<SVGGElement>("[data-kind]");
    if (g)
      return {
        kind: g.dataset.kind as Choice["kind"],
        id: Number(g.dataset.id),
      };
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (fault) return;
    if (!e.isPrimary || e.button !== 0) return;
    const c = choose(e);
    if (
      tool === "select" &&
      c &&
      (c.kind === "bus" || c.kind === "gen" || c.kind === "load")
    ) {
      const origin = project.buses.find((b) => b.id === c.id)!;
      gesture.current = {
        base: point(e),
        origin,
        pointer: e.pointerId,
        kind: c.kind,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }
  function follow(e: PointerEvent<SVGSVGElement>) {
    const g = gesture.current,
      pt = point(e);
    if (g && g.pointer === e.pointerId) {
      const x = pt.x - g.base.x,
        y = pt.y - g.base.y;
      if (g.kind !== "bus") {
        if (ghost || Math.hypot(x, y) > 5)
          setGhost({ at: projectPoint(pt), kind: g.kind, id: g.origin.id });
        return;
      }
      if (drag || Math.hypot(x, y) > 5)
        setDrag({
          id: g.origin.id,
          pos: atPoint({ x: g.origin.x + x, y: g.origin.y + y }),
        });
    } else if (start !== undefined) hover(projectPoint(pt));
  }
  const ignoreClick = useRef(false);
  function finish(e: PointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (!g || e.pointerId !== g.pointer) return;
    gesture.current = null;
    setDrag(null);
    setGhost(null);
    if (e.type === "pointercancel") return;
    ignoreClick.current = true;
    if (ghost) {
      const loc = projectPoint(point(e));
      const dest = project.buses.find(
        (b) =>
          Math.abs(here(b.id).x - loc.x) < 58 &&
          Math.abs(here(b.id).y - loc.y) < 32,
      );
      transfer(ghost.kind, g.origin.id, dest?.id ?? -1);
    } else if (drag) move(g.origin.id, drag.pos);
    else action(tool, g.origin, { id: g.origin.id, kind: g.kind });
  }
  function interactive(c: Choice, reading: string) {
    const selected = isActive(c);
    return {
      role: "button",
      tabIndex: 0,
      "aria-label": label(c) + " " + reading,
      "aria-pressed": selected,
      "data-kind": c.kind,
      "data-id": c.id,
      onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          action(tool, firstSpace(project), c);
        } else if (
          !fault &&
          c.kind === "bus" &&
          tool === "select" &&
          e.key.startsWith("Arrow")
        ) {
          e.preventDefault();
          const b = project.buses.find((b) => b.id === c.id)!;
          const dx =
            e.key === "ArrowRight" ? 10 : e.key === "ArrowLeft" ? -10 : 0;
          const dy = e.key === "ArrowDown" ? 10 : e.key === "ArrowUp" ? -10 : 0;
          move(
            c.id,
            atPoint({
              x: b.x + (portrait ? dy : dx),
              y: b.y + (portrait ? dx : dy),
            }),
          );
        }
      },
    };
  }
  return (
    <div className={"sg-panel" + (fault ? " fp-grid" : "")} ref={shell}>
      <div className="sg-band">
        <span className="sg-title">
          {project.study && Number(project.study)
            ? "IEEE " + project.study
            : "AC " + project.buses.length + " BUS"}{" "}
          <span>· 100 MVA</span>
        </span>
        {fault ? (
          <span className="fp-grid-title">
            {fault.state.faulted
              ? fault.state.feeding
                ? "FAULT · " + fault.target
                : "ISOLATED"
              : "PRE-FAULT"}
          </span>
        ) : (
          <div className="sg-switch">
            <button aria-pressed={!percent} onClick={() => metric(false)}>
              MW
            </button>
            <button aria-pressed={percent} onClick={() => metric(true)}>
              โหลดสาย %
            </button>
          </div>
        )}
        <div className="sg-zoom">
          <button
            title="ย่อแผนภาพ"
            aria-label="ย่อแผนภาพ"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => z - 0.25)}
          >
            <Minus size={16} />
          </button>
          <button
            aria-label="แสดงทั้งระบบ"
            title="แสดงทั้งระบบ"
            onClick={() => setZoom(1)}
          >
            <Maximize size={15} />
          </button>
          <button
            aria-label="ขยายแผนภาพ"
            title="ขยายแผนภาพ"
            disabled={zoom >= (compact ? 4 : 2)}
            onClick={() => setZoom((z) => z + (compact ? 0.5 : 0.25))}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div className={"sg-scroll" + (compact ? " sg-compact" : "")}>
        <svg
          ref={svg}
          role="group"
          aria-label="แผนภาพเส้นเดี่ยว"
          viewBox={
            compact ? "0 0 840 500" : portrait ? "0 0 460 689" : "0 0 840 460"
          }
          className={
            "sg-grid " +
            (tool !== "select" ? "sg-adding " : "") +
            (playing ? "" : "sg-still")
          }
          style={{ width: zoom * 100 + "%" }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }}
          onDrop={(e) => {
            e.preventDefault();
            const type = e.dataTransfer.getData(
              "application/x-gridlab",
            ) as Tool;
            if (Object.hasOwn(tools, type)) action(type, point(e), choose(e));
          }}
          onPointerDown={(e) => {
            ignoreClick.current = false;
            down(e);
          }}
          onPointerMove={follow}
          onPointerUp={finish}
          onPointerCancel={finish}
          onPointerLeave={() => hover(null)}
          onClick={(e) => {
            if (!ignoreClick.current) action(tool, point(e), choose(e));
            ignoreClick.current = false;
          }}
        >
          {proj.branches.map((e) => {
            const displayed = fault?.state.opened.includes(code(key(e)))
              ? { ...e, on: false }
              : e;
            const offset = branchOffset(e);
            return (
              <g
                key={"edge" + e.id}
                {...interactive(
                  key(e),
                  branchText(
                    displayed,
                    result?.lines.find((f) => f.id === e.id),
                    percent,
                  ) +
                    (e.on && result && !percent ? " MW" : "") +
                    " · B" +
                    e.from +
                    " – B" +
                    e.to,
                )}
              >
                <BranchShape
                  e={displayed}
                  source={here(e.from)}
                  dest={here(e.to)}
                  flow={result?.lines.find((f) => f.id === e.id)}
                  offset={offset}
                  selected={isActive(key(e))}
                  compact={compact}
                  speed={speed}
                  percent={percent}
                />
              </g>
            );
          })}
          {start !== undefined &&
            tip &&
            proj.buses.some((b) => b.id === start) && (
              <path
                d={path(here(start), tip)}
                stroke={mint}
                strokeWidth="2"
                strokeDasharray="5 4"
                pointerEvents="none"
              />
            )}
          {proj.buses.map((b) => {
            const id = b.id,
              pt = here(id),
              res = result?.buses.find((x) => x.id === id);
            const value = fault
              ? Math.min(...fault.state.busVolts.get(id)!.map(mag)).toFixed(3)
              : res?.v.toFixed(3);
            const dead = fault && !fault.state.live.has(b.id);
            const chosen =
              (active?.kind === "bus" && active.id === id) || start === id;
            if (compact) {
              const highlight =
                chosen ||
                (active?.id === id &&
                  (active.kind === "gen" || active.kind === "load"));
              const stroke = dead
                ? "#70869c"
                : id === proj.slack
                  ? amber
                  : b.gen
                    ? mint
                    : blue;
              const r =
                proj.buses.length > 70 ? 13 : proj.buses.length > 35 ? 16 : 20;
              const text = fault
                ? value + " pu"
                : res
                  ? res.kind +
                    " · " +
                    res.v.toFixed(4) +
                    " pu ∠ " +
                    fmt(res.angle, 2) +
                    "°"
                  : "—";
              return (
                <g
                  key={id}
                  {...interactive({ kind: "bus", id }, text)}
                  aria-label={"บัส " + id + " " + text}
                  transform={"translate(" + pt.x + " " + pt.y + ")"}
                >
                  {highlight && (
                    <circle
                      r={r + 4}
                      stroke="white"
                      fill="none"
                      strokeWidth={2}
                    />
                  )}
                  <circle
                    r={r}
                    fill={
                      dead
                        ? "#2d3540"
                        : res?.alert
                          ? "#652d3c"
                          : b.gen
                            ? "#114541"
                            : "#102e4b"
                    }
                    stroke={stroke}
                    strokeWidth={highlight ? 3 : 1.6}
                  />
                  <text
                    y={r * 0.31}
                    fontSize={Math.min(15, r * 0.84)}
                    fill="white"
                  >
                    {id}
                  </text>
                </g>
              );
            }
            const s = sockets(b, proj, portrait);
            const color = dead
              ? "#91a4b8"
              : res?.alert
                ? rose
                : chosen
                  ? mint
                  : blue;
            return (
              <g key={id} transform={"translate(" + pt.x + " " + pt.y + ")"}>
                {b.gen && (
                  <g
                    {...interactive(
                      { kind: "gen", id },
                      res ? fmt(res.mw, 1) + " MW" : "",
                    )}
                  >
                    <Device
                      id={id}
                      kind="gen"
                      u={s.gen}
                      mw={res?.mw}
                      selected={isActive({ kind: "gen", id })}
                    />
                  </g>
                )}
                {b.load && (
                  <g
                    {...interactive(
                      { kind: "load", id },
                      fault ? "" : fmt(b.load.mw, 1) + " MW",
                    )}
                  >
                    <Device
                      id={id}
                      kind="load"
                      u={s.load}
                      mw={fault ? undefined : b.load.mw}
                      selected={isActive({ kind: "load", id })}
                    />
                  </g>
                )}
                <g
                  {...interactive(
                    { kind: "bus", id },
                    fault
                      ? value + " pu"
                      : res
                        ? res.v.toFixed(3) +
                          " pu · " +
                          res.angle.toFixed(2) +
                          "°"
                        : "—",
                  )}
                >
                  {chosen && (
                    <rect
                      x="-60"
                      y="-25"
                      width="120"
                      height="50"
                      rx="13"
                      fill={color}
                      opacity=".19"
                    />
                  )}
                  <rect
                    x="-55"
                    y="-20"
                    width="110"
                    height="40"
                    rx="9"
                    fill={
                      res?.alert ? "#55283a" : chosen ? "#10434d" : "#102e4b"
                    }
                    stroke={color}
                    strokeWidth="1.7"
                  />
                  <path d="M-15 -11 V11" stroke="#57738c" strokeWidth="1.3" />
                  <text x="-35" y="6" fill={color} fontSize="16">
                    {"B" + id + " "}
                  </text>
                  <text
                    x="20"
                    y="6"
                    fill={res?.alert ? rose : "#f2f8ff"}
                    fontSize="16"
                  >
                    {value ?? "—"}
                  </text>
                </g>
              </g>
            );
          })}
          {fault && (
            <g pointerEvents="none" aria-hidden="true">
              {fault.relays.map((device, k) => {
                const e = proj.branches.find((b) => code(key(b)) === device.at);
                const pt = e
                  ? terminalPoint(e, 0.32)
                  : here(Number(device.at.slice(1)));
                const color =
                  device.status === "open"
                    ? mint
                    : device.status === "failed" || device.status === "trip"
                      ? rose
                      : device.status === "timing"
                        ? amber
                        : ink;
                const open = device.status === "open";
                return (
                  <g
                    key={k}
                    transform={
                      "translate(" + pt.x + " " + (pt.y - (e ? 0 : 36)) + ")"
                    }
                  >
                    <rect
                      x="-17"
                      y="-10"
                      width="34"
                      height="20"
                      rx="4"
                      fill="#081d32"
                      stroke={color}
                      strokeWidth="1.8"
                    />
                    <path
                      d={open ? "M-12 2 h4 l12 -9 M6 2 h6" : "M-12 0 H12"}
                      stroke={color}
                      strokeWidth="2.4"
                      fill="none"
                    />
                    <text y="-14" fontSize="14" fill={color}>
                      R{k + 1}
                    </text>
                  </g>
                );
              })}
              {(() => {
                const e = proj.branches.find(
                  (b) => code(key(b)) === fault.target,
                );
                const pt = e
                  ? terminalPoint(e, fault.percent / 100)
                  : here(Number(fault.target.slice(1)));
                const hot = fault.state.feeding;
                return (
                  <g transform={"translate(" + pt.x + " " + pt.y + ")"}>
                    {!compact && !e ? (
                      <rect
                        x="-59"
                        y="-24"
                        width="118"
                        height="48"
                        rx="12"
                        fill="none"
                        stroke={hot ? rose : amber}
                        strokeDasharray={hot ? undefined : "5 4"}
                        strokeWidth="2.8"
                      />
                    ) : (
                      <circle
                        r={compact ? 19 : 24}
                        fill="none"
                        stroke={hot ? rose : amber}
                        strokeDasharray={hot ? undefined : "5 4"}
                        strokeWidth="2.8"
                      />
                    )}
                    <g
                      transform={
                        "translate(" +
                        (compact ? 16 : e ? 24 : 54) +
                        " " +
                        (compact ? -14 : e ? -25 : -29) +
                        ")"
                      }
                    >
                      <circle
                        r="13"
                        fill={hot ? "#9c2441" : "#214157"}
                        stroke={hot ? rose : amber}
                      />
                      <path
                        d="M2 -10 -7 1 H-1 L-3 10 7 -2 H1 Z"
                        fill={hot ? "white" : amber}
                      />
                    </g>
                  </g>
                );
              })()}
            </g>
          )}
          {ghost && (
            <g pointerEvents="none">
              <circle
                cx={ghost.at.x}
                cy={ghost.at.y}
                r="24"
                fill="#102e4b"
                stroke={mint}
                strokeWidth="2"
              />
              <text x={ghost.at.x} y={ghost.at.y + 5} fill={mint}>
                {code(ghost)}
              </text>
            </g>
          )}
          {!proj.buses.length && (
            <g fill={ink} pointerEvents="none">
              <text x="50%" y="45%" fontSize="24">
                เริ่มจากบัสแรก
              </text>
              <text x="50%" y="52%" fontSize="16">
                เลือกบัสหรือเครื่องกำเนิด แล้วแตะพื้นที่ว่าง
              </text>
            </g>
          )}
        </svg>
      </div>
      <div className="sg-bottom">
        {fault ? (
          <div className="sg-keys">
            <span style={{ color: amber }}>⚡ {fault.target}</span>
            <span>{compact ? "หมายเลขบัส" : "B · แรงดันเฟสต่ำสุด (pu)"}</span>
            <span style={{ color: mint }}>R1 หลัก · R2 สำรอง</span>
          </div>
        ) : (
          <>
            <div className="sg-keys">
              {compact ? (
                <>
                  <span style={{ color: amber }}>Slack</span>
                  <span style={{ color: mint }}>เครื่องกำเนิด</span>
                  <span style={{ color: rose }}>พื้นแดง · แรงดันนอกเกณฑ์</span>
                </>
              ) : (
                <>
                  <span style={{ color: blue }}>B · แรงดัน pu</span>
                  <span style={{ color: mint }}>G · ผลิต MW</span>
                  <span style={{ color: amber }}>D · โหลด MW</span>
                </>
              )}
            </div>
            <div className="sg-play">
              <button onClick={() => play((v) => !v)}>
                {playing ? <Pause size={15} /> : <Play size={15} />}{" "}
                {playing ? "หยุดภาพเคลื่อนไหว" : "เล่นภาพเคลื่อนไหว"}
              </button>
              <select
                aria-label="ความเร็วภาพเคลื่อนไหว"
                value={speed}
                onChange={(e) => rate(+e.target.value)}
              >
                {[0.5, 1, 2].map((x) => (
                  <option key={x} value={x}>
                    {x}×
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
