import { useState } from "react";
import { Trash2, Plus, ArrowRight, SlidersHorizontal } from "lucide-react";
import {
  removePart,
  type Branch,
  type Choice,
  type Project,
  type Solution,
} from "../../simulations/gridProject";
import { choices, code, fmt, label, replaceBus } from "./editor";

type FieldProps = {
  name: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  slider?: number;
  set: (v: number) => void;
};
export function Field({
  name,
  unit,
  value,
  min,
  max,
  step = 0.01,
  slider,
  set,
}: FieldProps) {
  const [draft, edit] = useState<string | null>(null);
  const invalid =
    draft !== null &&
    (draft === "" || !Number.isFinite(+draft) || +draft < min || +draft > max);
  return (
    <div className="sg-field">
      <label>
        <span>
          {name} <small>{unit}</small>
        </span>
        <input
          type="number"
          step="any"
          min={min}
          max={max}
          value={draft ?? value}
          aria-invalid={invalid}
          aria-label={name + " (" + unit + ")"}
          onChange={(e) => {
            const s = e.target.value;
            edit(s);
            if (s !== "" && Number.isFinite(+s) && +s >= min && +s <= max)
              set(+s);
          }}
          onBlur={() => edit(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      </label>
      {invalid && (
        <small role="alert">
          ใช้ค่าเดิมจนกว่าจะระบุค่าในช่วง {min} ถึง {max}
        </small>
      )}
      {slider && (
        <input
          type="range"
          aria-label={"ปรับ" + name}
          min={Math.max(min, Math.min(value, -slider))}
          max={Math.min(max, Math.max(value, slider))}
          value={value}
          step={step}
          onChange={(e) => set(+e.target.value)}
        />
      )}
    </div>
  );
}

type Props = {
  transfer: import("./editor").Relocate;
  p: Project;
  sel: Choice | null;
  result?: Solution;
  choose: (sel: Choice | null) => void;
  commit: (p: Project, c?: Choice | null) => void;
  begin: (type: "line" | "transformer", id: number) => void;
  attach: (type: "gen" | "load", id: number) => void;
};
export function Inspector({
  p,
  sel,
  result,
  choose,
  commit,
  begin,
  transfer,
  attach,
}: Props) {
  const items = choices(p);
  const branch =
    sel && (sel.kind === "line" || sel.kind === "transformer")
      ? p.branches.find((e) => e.id === sel.id)
      : undefined;
  const bus = sel && !branch ? p.buses.find((b) => b.id === sel.id) : undefined;
  const b = bus && result?.buses.find((n) => n.id === bus.id);
  const f = branch && result?.lines.find((n) => n.id === branch.id);
  const change = (k: Partial<Branch>) =>
    commit({
      ...p,
      branches: p.branches.map((e) =>
        e.id === branch!.id ? { ...e, ...k } : e,
      ),
    });
  const gen = bus?.gen,
    load = bus?.load,
    ref = p.slack === bus?.id;
  const updateGen = (patch: Partial<NonNullable<typeof gen>>) =>
    commit(replaceBus(p, { ...bus!, gen: { ...gen!, ...patch } }));
  const updateLoad = (patch: Partial<NonNullable<typeof load>>) =>
    commit(replaceBus(p, { ...bus!, load: { ...load!, ...patch } }));
  const links = bus
    ? p.branches.filter((e) => e.from === bus.id || e.to === bus.id)
    : [];
  const reading = (one: string, two: string) => (
    <div className="sg-reading">
      <b>{one}</b>
      <span>{two}</span>
    </div>
  );
  return (
    <aside className="sg-inspect panel">
      <div className="sg-label">
        <SlidersHorizontal size={17} /> คุณสมบัติอุปกรณ์
      </div>
      <select
        aria-label="เลือกอุปกรณ์"
        value={sel ? code(sel) : ""}
        onChange={(e) =>
          choose(items.find((c) => code(c) === e.target.value) ?? null)
        }
      >
        <option value="">เลือกอุปกรณ์บนแผนภาพ</option>
        {items.map((c) => (
          <option key={code(c)} value={code(c)}>
            {label(c)}
            {c.kind === "line" || c.kind === "transformer"
              ? " · " +
                p.branches
                  .filter((e) => e.id === c.id)
                  .map((e) => "B" + e.from + " → B" + e.to)
              : ""}
          </option>
        ))}
      </select>
      {!sel && (
        <div className="sg-tips">
          <h3>สร้างโครงข่ายของคุณ</h3>
          <p>เลือกบัสแล้วแตะพื้นที่ว่าง หรือใช้เมาส์ลากอุปกรณ์จากแถบเครื่องมือ</p>
          <p>
            เพิ่มเครื่องกำเนิดไฟฟ้าและโหลดโดยแตะบัสที่ต้องการ เครื่องแรกทำหน้าที่เป็นบัสอ้างอิง
          </p>
          <p>เลือกสายส่งหรือหม้อแปลงแล้วแตะบัสสองแห่ง โปรแกรมจะคำนวณทันทีเมื่อวงจรพร้อม</p>
        </div>
      )}
      {sel && bus && (
        <>
          <div className="sg-sub">
            {"B" + bus.id} · {b?.kind ?? (ref ? "Slack" : gen ? "PV" : "PQ")} ·{" "}
            {bus.kv ? fmt(bus.kv) + " kV" : "ไม่ระบุแรงดันฐาน"}
          </div>
          {(sel.kind === "gen" || sel.kind === "load") && (
            <label className="sg-location">
              ต่ออยู่ที่บัส
              <select
                value={bus.id}
                onChange={(e) => {
                  if (sel.kind === "gen" || sel.kind === "load")
                    transfer(sel.kind, bus.id, +e.target.value);
                }}
              >
                {p.buses.map((n) => (
                  <option
                    key={n.id}
                    value={n.id}
                    disabled={
                      n.id !== bus.id && !!(sel.kind === "gen" ? n.gen : n.load)
                    }
                  >
                    B{n.id}
                  </option>
                ))}
              </select>
            </label>
          )}
          {b &&
            reading(
              b.v.toFixed(4) + " pu ∠ " + fmt(b.angle, 3) + "°",
              b.kv === null ? "ไม่ระบุแรงดันฐาน" : fmt(b.kv) + " kV",
            )}
          {sel.kind === "bus" && (
            <>
              <Field
                name="แรงดันฐาน"
                unit="kV"
                value={bus.kv}
                min={0}
                max={1000}
                set={(kv) => commit(replaceBus(p, { ...bus, kv }))}
              />
              <Field
                name="ชันต์ที่ 1 pu"
                unit="Mvar"
                min={-1000}
                max={1000}
                value={bus.shunt ?? 0}
                set={(shunt) => commit(replaceBus(p, { ...bus, shunt }))}
              />
              <small>แรงดันฐาน 0 หมายถึงไม่ระบุ · ชันต์บวกจ่าย Q ชันต์ลบดูดกลืน Q</small>
              <div className="sg-pair">
                {(["gen", "load"] as const).map((t) => (
                  <button
                    className="chip"
                    key={t}
                    onClick={() =>
                      bus[t]
                        ? choose({ kind: t, id: bus.id })
                        : attach(t, bus.id)
                    }
                  >
                    {bus[t] ? <ArrowRight size={15} /> : <Plus size={15} />}
                    {t === "gen" ? "เครื่องกำเนิด" : "โหลด"}
                  </button>
                ))}
              </div>
              <div className="sg-pair">
                <button className="chip" onClick={() => begin("line", bus.id)}>
                  ต่อสายส่ง
                </button>
                <button
                  className="chip"
                  onClick={() => begin("transformer", bus.id)}
                >
                  ต่อหม้อแปลง
                </button>
              </div>
              <p className="sg-sub">
                ลากบัสเพื่อย้ายตำแหน่ง หรือเลือกด้วยแป้น Tab แล้วใช้ปุ่มลูกศร
              </p>
            </>
          )}
          {sel.kind === "gen" && gen && (
            <>
              {!ref ? (
                <button
                  className="chip"
                  onClick={() => commit({ ...p, slack: bus.id })}
                >
                  ใช้บัสนี้เป็นบัสอ้างอิง
                </button>
              ) : (
                <p className="sg-sub">
                  บัสอ้างอิงรักษามุม 0° และปรับกำลังผลิตให้สมดุลกับโหลดและกำลังสูญเสีย
                </p>
              )}
              {!ref && (
                <Field
                  name="กำลังผลิต"
                  unit="MW"
                  value={gen.mw}
                  min={0}
                  max={3000}
                  step={1}
                  slider={250}
                  set={(mw) => updateGen({ mw })}
                />
              )}
              <Field
                name="แรงดันที่กำหนด"
                unit="pu"
                value={gen.v}
                min={0.8}
                max={1.2}
                slider={1.2}
                step={0.005}
                set={(v) => updateGen({ v })}
              />
              {b && reading(fmt(b.mw) + " MW", fmt(b.mvar) + " Mvar")}
              <label className="sg-check">
                <input
                  type="checkbox"
                  checked={gen.limited}
                  onChange={(e) => updateGen({ limited: e.target.checked })}
                />
                {ref ? "เตือนเมื่อ Q เกินขีดจำกัด" : "กำหนดขีดจำกัด Q"}
              </label>
              {gen.limited && (
                <>
                  {(["min", "max"] as const).map((k) => (
                    <Field
                      key={k}
                      name={k === "min" ? "Q ต่ำสุด" : "Q สูงสุด"}
                      unit="Mvar"
                      min={-3000}
                      max={3000}
                      value={gen[k]}
                      set={(n) => updateGen({ [k]: n })}
                    />
                  ))}
                </>
              )}
            </>
          )}
          {sel.kind === "load" && load && (
            <>
              <Field
                name="กำลังไฟฟ้าจริง"
                unit="MW"
                value={load.mw}
                min={0}
                max={3000}
                slider={250}
                step={1}
                set={(mw) => updateLoad({ mw })}
              />
              <Field
                name="กำลังรีแอกทีฟ"
                unit="Mvar"
                value={load.mvar}
                min={-3000}
                max={3000}
                slider={100}
                step={1}
                set={(mvar) => updateLoad({ mvar })}
              />
              {reading(
                "S = " + fmt(Math.hypot(load.mw, load.mvar)) + " MVA",
                load.mvar === 0 ? "Q = 0" : load.mvar > 0 ? "ล้าหลัง" : "นำหน้า",
              )}
              <p className="sg-sub">
                โหลดกำลังคงที่ · Q เป็นบวกเมื่อโหลดรับกำลังรีแอกทีฟ
                และเป็นลบเมื่อจ่ายกลับเข้าระบบ
              </p>
            </>
          )}
          {sel.kind !== "bus" && (
            <button
              className="sg-link"
              onClick={() => choose({ kind: "bus", id: bus.id })}
            >
              แก้ไขบัส B{bus.id}
              <ArrowRight size={15} />
            </button>
          )}
        </>
      )}
      {branch && (
        <>
          <div className="sg-pair">
            {(["from", "to"] as const).map((side) => (
              <label key={side}>
                {side === "from" ? "ต้นทาง" : "ปลายทาง"}
                <select
                  value={branch[side]}
                  onChange={(e) => change({ [side]: +e.target.value })}
                >
                  {p.buses.map((x) => (
                    <option
                      value={x.id}
                      key={x.id}
                      disabled={
                        x.id === branch[side === "from" ? "to" : "from"]
                      }
                    >
                      B{x.id}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label className="sg-check">
            <input
              type="checkbox"
              checked={branch.on}
              onChange={(e) => change({ on: e.target.checked })}
            />
            {branch.on ? "ต่อใช้งาน" : "ปลดออกจากระบบ"}
          </label>
          {f &&
            branch.on &&
            reading(
              fmt(f.mva) + " MVA",
              f.loading === null ? "ไม่ระบุพิกัด" : fmt(f.loading, 1) + "% ของพิกัด",
            )}
          <Field
            name="ความต้านทาน R"
            unit="pu"
            value={branch.r}
            min={0}
            max={2}
            set={(r) => change({ r })}
          />
          <Field
            name="รีแอกแตนซ์ X"
            unit="pu"
            value={branch.x}
            min={0.0001}
            max={3}
            set={(x) => change({ x })}
          />
          {branch.tap === 1 && (
            <Field
              name="ซัสเซปแตนซ์รวม B"
              unit="pu"
              value={branch.b}
              min={0}
              max={2}
              set={(b) => change({ b })}
            />
          )}
          {branch.type === "transformer" &&
            (branch.b ? (
              <small>ตั้ง B เป็นศูนย์ก่อนปรับแท็ปจาก 1</small>
            ) : (
              <Field
                name="แท็ปด้านต้นทาง"
                unit="pu"
                min={0.7}
                max={1.3}
                value={branch.tap}
                slider={1.3}
                step={0.005}
                set={(tap) => change({ tap })}
              />
            ))}
          <Field
            name="พิกัด"
            unit="MVA"
            min={0}
            max={5000}
            value={branch.rating}
            set={(rating) => change({ rating })}
          />
          <small>พิกัด 0 หมายถึงไม่ระบุ จึงไม่คำนวณภาระเป็นเปอร์เซ็นต์</small>
          {f && branch.on && (
            <div className="sg-sub">
              P, Q ที่ต้นทาง {fmt(f.from)} MW · {fmt(f.qFrom)} Mvar
              <br />
              P, Q ที่ปลายทาง {fmt(f.to)} MW · {fmt(f.qTo)} Mvar
            </div>
          )}
        </>
      )}
      {sel && (
        <div className="sg-delete">
          {sel.kind === "bus" && (links.length > 0 || gen || load) && (
            <small>ลบบัสพร้อมอุปกรณ์และสาขาที่ต่ออยู่ {links.length} สาขา</small>
          )}
          <button onClick={() => commit(removePart(p, sel), null)}>
            <Trash2 size={15} />
            ลบ{label(sel)}
          </button>
        </div>
      )}
    </aside>
  );
}
