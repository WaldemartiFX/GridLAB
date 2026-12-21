import { useState } from "react";
import { ParameterControl } from "../components/LabShell";
import {
  branch,
  reverseBranch,
  type Grid,
  type Branch,
} from "../simulations/admittance";
import { seq } from "../math/matrix";
import type { NetworkLab } from "../content/catalog";
import { hints } from "../content/chapter-07/labs";
import { phase, rect } from "./NetworkDiagrams";
import { c, polar } from "../math/complex";

type Props = {
  id: NetworkLab | "zbus";
  g: Grid;
  set: (g: Grid) => void;
  selected: string;
  select: (s: string) => void;
  version: number;
  alternate: () => void;
  pin: (() => void) | null;
  pinned: boolean;
};
export function GridEditor({
  id,
  g,
  set,
  selected,
  select,
  version,
  alternate,
  pin,
  pinned,
}: Props) {
  const [tab, show] = useState(id === "factors" ? 1 : 0);
  const [current, choose] = useState(4);
  const bus = Math.min(current, g.n),
    source = g.sources[bus - 1],
    line = g.lines.find((e) => e.id === selected)!;
  const update = (change: Partial<Grid>) => set({ ...g, ...change });
  const change = (patch: Partial<Branch>) =>
    update({
      lines: g.lines.map((e) => (e.id === selected ? { ...e, ...patch } : e)),
    });
  const inject = (amp: number, angle: number) =>
    update({
      sources: g.sources.map((s, i) => (i === bus - 1 ? { amp, angle } : s)),
    });
  const actions = ["สาขา", "กระแสฉีด", "คู่ควบ"];
  function add() {
    const key = [..."abcdefghijkl"].find(
      (key) => !g.lines.some((e) => e.id === key),
    )!;
    update({
      lines: [...g.lines, branch(key, g.n, 1, 0.25)],
      pair: g.lines.length === 1 ? [g.lines[0].id, key] : g.pair,
    });
    select(key);
  }
  function remove() {
    const lines = g.lines.filter((e) => e.id !== selected);
    update(
      g.pair.includes(selected)
        ? { lines, xm: 0, pair: [lines[0].id, lines[1]?.id ?? ""] }
        : { lines },
    );
    select(lines[0].id);
  }
  const lastUsed = g.lines.some((e) => e.from === g.n || e.to === g.n);
  const field = (
    name: string,
    value: number,
    min: number,
    max: number,
    step: number,
    fn: (v: number) => void,
    unit = "pu",
  ) => (
    <ParameterControl
      field={[name, unit, min, max, step]}
      value={value}
      set={fn}
    />
  );
  return (
    <div className="ad-editor">
      <div className="row flex-wrap">
        <button className="chip" onClick={alternate}>
          ลองชุดที่ 2
        </button>
        <button className="chip" disabled={!pin} onClick={() => pin?.()}>
          ปักผลเปรียบเทียบ
        </button>
      </div>
      <small>
        ชุดที่ 2 ·{" "}
        {id === "ybus"
          ? "เพิ่ม Xm = 0.15 pu"
          : id === "ymod"
            ? "ปลดสาขา d หลังยกเลิกการควบ"
            : id === "netcheck"
              ? "เพิ่ม R ของ d เป็น 0.12 pu"
              : id === "factors"
                ? "ใช้ I₄ = 0.68∠−135° pu"
                : "ยกเลิกการควบของ b และ c"}
      </small>
      {pinned && <small role="status">ปักผลแล้ว · ดูตารางด้านล่าง</small>}
      <div className="ad-tabs">
        {actions.map((label, i) => (
          <button
            key={label}
            className="chip"
            aria-pressed={tab === i}
            onClick={() => show(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div key={version + "-" + selected + "-" + tab + "-" + bus}>
        {tab === 0 ? (
          <>
            <label className="row">
              เลือกสาขา
              <select value={selected} onChange={(e) => select(e.target.value)}>
                {g.lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.id} · {l.from} → {l.to}
                    {l.on ? "" : " (ปลด)"}
                  </option>
                ))}
              </select>
            </label>
            <div className="ad-flex">
              {(["from", "to"] as const).map((side, i) => (
                <label key={side}>
                  {i ? "ไปบัส" : "จากบัส"}{" "}
                  <select
                    value={line[side]}
                    onChange={(e) => change({ [side]: +e.target.value })}
                  >
                    {seq(g.n + 1).map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="ad-flex">
              <button className="chip" onClick={() => change({ on: !line.on })}>
                {line.on ? "ปลดสาขา" : "ต่อสาขา"}
              </button>
              <button
                className="chip"
                onClick={() => set(reverseBranch(g, selected))}
              >
                กลับทิศอ้างอิง
              </button>
            </div>
            {field("ความต้านทาน R", line.r, 0, 5, 0.01, (r) => change({ r }))}
            {field("รีแอกแตนซ์ X", line.x, -5, 5, 0.005, (x) => change({ x }))}
            <div className="ad-flex">
              <button
                className="chip"
                disabled={g.lines.length >= 12}
                onClick={add}
              >
                + เพิ่มสาขา
              </button>
              <button
                className="chip"
                onClick={remove}
                disabled={g.lines.length < 2}
              >
                ลบสาขา {selected}
              </button>
            </div>
            <div className="ad-flex">
              <button
                className="chip"
                disabled={g.n >= 6}
                onClick={() =>
                  update({
                    n: g.n + 1,
                    sources: [...g.sources, { amp: 0, angle: 0 }],
                  })
                }
              >
                + เพิ่มบัส
              </button>
              <button
                className="chip"
                disabled={g.n <= 2 || lastUsed}
                onClick={() =>
                  update({ n: g.n - 1, sources: g.sources.slice(0, -1) })
                }
              >
                ลบบัส {g.n}
              </button>
            </div>
            <small>
              บัส 0 เป็นจุดอ้างอิง · ลบบัสสุดท้ายได้เมื่อย้ายหรือลบสาขาที่ต่ออยู่แล้ว
              การเพิ่มบัสจะสร้างบัสว่าง ให้เพิ่มสาขาเพื่อเชื่อมต่อ
            </small>
          </>
        ) : tab === 1 ? (
          <>
            <label className="row mb-4">
              ฉีดเข้าบัส
              <select value={bus} onChange={(e) => choose(+e.target.value)}>
                {seq(g.n).map((i) => (
                  <option key={i}>{i + 1}</option>
                ))}
              </select>
            </label>
            {field("ขนาดกระแส", source.amp, 0, 3, 0.01, (x) =>
              inject(x, source.angle),
            )}
            {field(
              "มุมกระแส",
              source.angle,
              -180,
              180,
              1,
              (x) => inject(source.amp, x),
              "°",
            )}
            <div className="ad-list">
              {g.sources.map((s, i) => (
                <button
                  key={i}
                  className="chip"
                  aria-pressed={bus === i + 1}
                  onClick={() => choose(i + 1)}
                >
                  I{i + 1} · {phase(polar(s.amp, s.angle))} pu
                </button>
              ))}
            </div>
            <small>
              แหล่งกระแสภายนอกแยกจากสาขาลงบัส 0 เมื่อปลดสาขา กระแสฉีดจะยังเท่าเดิม
            </small>
          </>
        ) : (
          <>
            <div className="ad-flex">
              {g.pair.map((p, i) => (
                <label key={i}>
                  สาขา {i ? "B" : "A"}{" "}
                  <select
                    value={p}
                    disabled={g.lines.length < 2}
                    onChange={(e) =>
                      update({
                        pair: i
                          ? [g.pair[0], e.target.value]
                          : [e.target.value, g.pair[1]],
                      })
                    }
                  >
                    {g.lines.map((l) => (
                      <option key={l.id}>{l.id}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {g.lines.length < 2 ? (
              <small>เพิ่มอีกหนึ่งสาขาเพื่อเลือกคู่ควบ</small>
            ) : (
              field("mutual Xm", g.xm, -2, 2, 0.005, (xm) => update({ xm }))
            )}
            <div className="ad-flex">
              <button className="chip" onClick={() => update({ xm: 0 })}>
                ยกเลิกการควบ
              </button>
              <button
                className="chip"
                disabled={!g.xm}
                onClick={() => update({ xm: -g.xm })}
              >
                กลับขั้วจุด
              </button>
            </div>
            <small>
              ค่า Xm บวกเมื่อจุดอยู่ด้านต้นทั้งคู่ หากปลดสาขาหนึ่ง อีกสาขาจะใช้ Z ของตนเอง ต้องมี
              X ทั้งคู่เป็นบวกและ Xm² &lt; XaXb
            </small>
          </>
        )}
      </div>
      <details>
        <summary>ข้อมูลสาขา · {g.lines.length} รายการ</summary>
        <div className="ad-list">
          {g.lines.map((e) => (
            <button
              key={e.id}
              className="chip"
              aria-pressed={selected === e.id}
              onClick={() => {
                show(0);
                select(e.id);
              }}
            >
              {e.id} · {e.from}→{e.to} ·{" "}
              {e.on ? rect(c(e.r, e.x)) + " pu" : "ปลด"}
            </button>
          ))}
        </div>
      </details>
      <p>
        {id === "zbus"
          ? "เลือก Z₄₄ แล้วสลับไป Ybus เทียบผลที่ได้จากการป้อนหนึ่งหน่วย เปลี่ยน X ของสาขา d และดูผลต่อ Z₄₄ ซึ่งอยู่ห่างออกไป"
          : hints[id]}
      </p>
    </div>
  );
}
