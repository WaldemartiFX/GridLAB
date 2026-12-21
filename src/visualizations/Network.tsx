import { useState, useMemo, type ReactNode } from "react";
import { LabShell, Metrics, Export, csv, fmt } from "../components/LabShell";
import { Experiment, type Metric } from "../components/Experiment";
import type { NetworkLab } from "../content/catalog";
import { smallConfigs, type Small } from "../content/chapter-07/labs";
import { type Complex, mag, arg, c, sub } from "../math/complex";
import {
  type Matrix,
  transpose,
  seq,
  norm,
  times,
  column,
  difference,
  apply,
  distance,
  elimination,
  reduceBuses,
  factor,
  symmetricSolve,
} from "../math/matrix";
import {
  type Grid,
  type Assembly,
  fourBus,
  assemble,
  solveGrid,
  stamps,
  terms,
  modification,
} from "../simulations/admittance";
import { ZProbe } from "./ZProbe";
import { inverseError } from "../simulations/impedance";
import { GridEditor } from "./GridEditor";
import {
  GridPlot,
  ReducedPlot,
  Stepper,
  Mat,
  Table,
  names,
  dec,
  rect,
  phase,
  pairLab,
  latticeLab,
  ordering,
} from "./NetworkDiagrams";
import "./network.css";
type StudyId = Exclude<NetworkLab, Small> | "zbus";
type Solved = ReturnType<typeof solveGrid>;
const sci = (n: number) => (n === 0 ? "0" : n.toExponential(2));
export function preset(id: StudyId, other = false) {
  const g = fourBus(
    id !== "ymod" && (id !== "ybus" || other),
    id === "factors" && !other,
  );
  if (id === "ymod" && other) g.lines[3].on = false;
  if (id === "netcheck") g.lines[3].r = other ? 0.12 : 0.02;
  if (other && ["incidence", "gaussian", "kron", "zbus"].includes(id)) g.xm = 0;
  return g;
}
function Tabs({
  names,
  pick,
  select,
}: {
  names: string[];
  pick: number;
  select: (index: number) => void;
}) {
  return (
    <div className="ad-tabs">
      {names.map((s, i) => (
        <button
          key={s}
          className="chip"
          aria-pressed={i === pick}
          onClick={() => select(i)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
function Builder({ a }: { a: Assembly }) {
  const [cell, choose] = useState<[number, number]>([0, 1]),
    [count, go] = useState<number | null>(null);
  const steps = stamps(a),
    end = steps.length,
    step = Math.min(count ?? end, end);
  const selected = steps[step - 1];
  const [i, j] = cell;
  const included = steps.slice(0, step).flatMap((t) => t.label.split("+"));
  const list = terms(a, i, j).filter((t) =>
    included.includes(t.name.split("·")[0]),
  );
  const y = selected?.Y ?? a.Y.map((row) => row.map(() => c(0)));
  return (
    <>
      <Stepper
        step={step}
        max={end}
        go={(n) => go(n === end ? null : n)}
        description={
          step
            ? "รวมกลุ่ม " +
              steps
                .slice(0, step)
                .map((s) => s.label)
                .join(" → ")
            : "เริ่มจากเมทริกซ์ศูนย์"
        }
      />
      <Mat
        title={step === end ? "Ybus รวม · pu" : "Y สะสม · pu"}
        a={y}
        marked={cell}
        pick={(i, j) => choose([i, j])}
      />
      <div className="ad-inspect">
        <b>
          Y{1 + i}
          {1 + j} = {rect(y[i][j])} pu
        </b>
        <div>
          {list.length
            ? list.map((t) => t.name + " (" + rect(t.value) + ")").join(" + ")
            : "ยังไม่มีสาขาที่ให้ค่าในช่องนี้"}
        </div>
      </div>
      <small>
        กดช่องเมทริกซ์เพื่อดูพจน์ที่นำมารวม · เครื่องหมายกลางชื่อสาขาระบุพจน์ร่วม ·
        ค่าผลลัพธ์ด้านล่างใช้วงจรเต็ม
      </small>
      {selected && (
        <details>
          <summary>เฉพาะผลของกลุ่ม {selected.label}</summary>
          <Mat title="ΔY · pu" a={selected.delta} />
        </details>
      )}
    </>
  );
}
function Incidence({ a, s }: { a: Assembly; s: Solved }) {
  const [k, pick] = useState(0);
  const rows = a.active.map((e) => e.id);
  const titles = ["A", "Ypr", "AᵀYpr", "Ybus", "Ybus⁻¹"];
  return (
    <>
      <Tabs names={titles} pick={k} select={pick} />
      <Mat
        title={titles[k] + (k === 0 ? " · ไม่มีหน่วย" : " · pu")}
        a={[a.A, a.Ypr, a.left, a.Y, s.inverse][k]}
        rows={k < 2 ? rows : undefined}
        cols={k === 1 || k === 2 ? rows : undefined}
      />
      <small>
        {
          [
            "+1 ออกจากบัส · −1 เข้าบัส · ไม่มีคอลัมน์บัส 0",
            "อิมพีแดนซ์คู่ควบต้องกลับทั้งบล็อกก่อนรวมลงเมทริกซ์",
            "แถวเป็นบัส คอลัมน์เป็นสาขา · คูณด้วย A ทางขวาเพื่อหา Ybus",
            "แต่ละช่องเป็นผลคูณแถวของ AᵀYpr กับคอลัมน์ของ A",
            "แต่ละคอลัมน์ได้จากการฉีดกระแส 1 pu ที่บัสนั้นเพียงบัสเดียว · คูณด้วย I เพื่อหา V",
          ][k]
        }
      </small>
      <Mat
        title="แรงดันตกและกระแสตามลูกศร · pu"
        a={s.flow.map((i, k) => [s.drop[k], i])}
        cols={["AV", "Ypr AV"]}
        rows={rows}
      />
    </>
  );
}
function Gaussian({ a }: { a: Assembly }) {
  const [step, go] = useState(0),
    n = a.I.length;
  const { steps, v } = elimination(a.Y, a.I),
    state = steps[Math.min(n, step)];
  const start = 2 * n - step;
  const description =
    step === 0
      ? "ระบบตั้งต้น YV = I"
      : step <= n
        ? "หารแถว " + step + " ด้วย " + rect(state.pivot!) + " แล้วกำจัดพจน์ด้านล่าง"
        : "แทนกลับ · V" + (start + 1) + " = " + phase(v[start]) + " pu";
  return (
    <>
      <Stepper step={step} max={2 * n} go={go} description={description} />
      <Mat
        title="เมทริกซ์แต่งเติม [Y | I] หลังดำเนินการทางแถว"
        a={state.Y.map((r, i) => [...r, state.rhs[i]])}
        cols={[...names(n).map((k) => "V" + k), "ขวา"]}
        focus={step <= n ? step - 1 : start}
      />
      {step > n && (
        <Table
          title="แรงดันที่แทนกลับแล้ว · pu"
          heads={["บัส", "V", "ขนาด ∠ มุม"]}
          rows={seq(n - start).map((k) => [
            start + k + 1,
            rect(v[start + k]),
            phase(v[start + k]),
          ])}
        />
      )}
      <small>
        แถวที่หารด้วยพิวอตแล้วมีสัมประสิทธิ์นำเป็น 1 ·
        ด้านล่างแสดงคำตอบจากตัวแก้สมการที่เลือกพิวอตได้
      </small>
    </>
  );
}
function FactorView({ a, ref }: { a: Assembly; ref: Complex[] }) {
  const [k, pick] = useState(0);
  const f = factor(a.Y, false),
    original = f.solve(ref),
    now = f.solve(a.I),
    alt = symmetricSolve(f, a.I);
  const D = f.L.map((r, i) => r.map((x, j) => (i === j ? x : c(0))));
  return (
    <>
      <Tabs names={["L", "U", "D", "V″ และ V′"]} pick={k} select={pick} />
      {k < 3 ? (
        <Mat
          title={["L · เก็บคอลัมน์พิวอต", "U · แนวทแยงหนึ่ง", "D · แนวทแยงของ L"][k]}
          a={[f.L, f.U, D][k]}
        />
      ) : (
        <Mat
          title="ผลระหว่างทาง · pu"
          a={alt.u.map((u, i) => [u, alt.w[i], now.w[i]])}
          cols={["V″", "D⁻¹V″", "L⁻¹I"]}
        />
      )}
      <div className="ad-inspect">
        ‖Y − LU‖∞ = {sci(norm(difference(a.Y, times(f.L, f.U))))} · max |Vᴸᵁ −
        Vᵁᵀᴰᵁ| = {sci(distance(now.v, alt.v))}
      </div>
      <Table
        title="ใช้ตัวประกอบร่วมกัน · pu"
        heads={["บัส", "I ฐาน", "V ฐาน", "V ปัจจุบัน"]}
        rows={ref.map((val, i) => [
          i + 1,
          phase(val),
          phase(original.v[i]),
          phase(now.v[i]),
        ])}
      />
      <small>
        ชุดฐานฉีด 1∠−90° ที่บัส 3 และ 0.68∠−135° ที่บัส 4 เฉพาะเมื่อมีบัสนั้น ·
        ทั้งสองชุดใช้โครงข่ายปัจจุบัน
      </small>
    </>
  );
}
function KronView({
  a,
  s,
  remove,
}: {
  a: Assembly;
  s: Solved;
  remove: number[];
}) {
  const z = reduceBuses(a.Y, a.I, remove),
    labels = z.ids.map(String);
  const ordinary = remove.every((i) => mag(a.I[i - 1]) === 0);
  return (
    <>
      <div className="ad-inspect">
        {ordinary
          ? "Kron · กระแสฉีดที่บัสที่ลดเป็นศูนย์"
          : "กำจัดกรณีทั่วไป · กระจายกระแสฉีดร่วมด้วย"}
        <br />
        ลด {remove.join(" → ")} · เก็บบัส {labels.join(" · ")}
      </div>
      <ReducedPlot full={a.Y} Y={z.Y} ids={z.ids} />
      <Mat title="Y ลดรูป · pu" a={z.Y} rows={labels} cols={labels} />
      <Table
        title="ตรวจที่บัสคงเหลือ · pu"
        heads={["บัส", "I ใหม่", "V ลดรูป", "|ΔV|"]}
        rows={z.ids.map((id, i) => [
          id,
          rect(z.I[i]),
          phase(z.v[i]),
          sci(mag(sub(z.v[i], s.v[id - 1]))),
        ])}
      />
      <small>กู้คืนทุกบัสแล้ว max |ΔV| = {sci(distance(z.all, s.v))} pu</small>
      {z.history.map(({ p, Y, I, ids }) => (
        <details key={ids[p]}>
          <summary>
            ก่อนลดบัส {ids[p]} · พิวอต {rect(Y[p][p])}
          </summary>
          <Mat
            title="ระบบก่อนกำจัดบัสนี้"
            a={Y.map((r, i) => [...r, I[i]])}
            rows={ids.map(String)}
            cols={[...ids.map(String), "I"]}
          />
        </details>
      ))}
    </>
  );
}
function CompareY({ a, b }: { a: Assembly; b: Assembly }) {
  const [k, pick] = useState(1);
  const { delta, count, error } = modification(b, a);
  return (
    <>
      <Tabs names={["ก่อน", "ผลต่าง", "หลัง"]} pick={k} select={pick} />
      <Mat
        title={["Y ฐาน", "ΔY = Y หลัง − Y ฐาน", "Y หลังแก้ไข"][k] + " · pu"}
        a={[b.Y, delta, a.Y][k]}
      />
      <div className="ad-inspect">
        เปลี่ยน {count} ช่อง · ‖ΔY‖∞ = {dec(norm(delta))} pu
      </div>
      <small>เทียบกับการรวมผลต่างทีละกลุ่ม · คลาดเคลื่อน {sci(error)} pu</small>
    </>
  );
}
function PowerCheck({ a, s }: { a: Assembly; s: Solved }) {
  const returned = apply(transpose(a.A), s.flow);
  return (
    <>
      <Table
        title="กระแสและกำลังรายสาขา · pu"
        heads={["สาขา", "กระแส", "P", "Q"]}
        rows={s.flow.map((x, i) => [
          a.active[i].id,
          phase(x),
          dec(s.loss[i].re, 7),
          dec(s.loss[i].im, 7),
        ])}
      />
      <Table
        title="กระแสรายบัส · pu"
        heads={["บัส", "I ฉีด", "Aᵀi", "|ΔI|"]}
        rows={returned.map((x, i) => [
          i + 1,
          rect(a.I[i]),
          rect(x),
          sci(mag(sub(x, a.I[i]))),
        ])}
      />
      <div className="ad-inspect">
        Σ S ฉีด = {rect(s.supplied, 7)} pu
        <br />Σ S ดูดกลืน = {rect(s.absorbed, 7)} pu
      </div>
      <small>
        Σ R|i|² ={" "}
        {dec(
          a.active.reduce((sum, e, i) => sum + e.r * mag(s.flow[i]) ** 2, 0),
          7,
        )}{" "}
        pu · ΔS = {sci(s.balance)} pu
      </small>
    </>
  );
}

const format = (v: number | null) =>
  v === null ? "—" : v !== 0 && Math.abs(v) < 1e-9 ? sci(v) : fmt(v, 6);
export function analyzeGrid(
  id: StudyId,
  g: Grid,
  base: Grid,
  remove: number[],
) {
  const a = assemble(g),
    s = solveGrid(a);
  const metrics: Metric[] = [
    ["จำนวนบัส", g.n],
    ["สาขาที่ต่อ", a.active.length],
    ["κ∞ ของ Y", s.condition],
    ["max |ΔI|", s.residual, "pu"],
    ["P รวม", s.absorbed.re, "pu"],
    ["Q รวม", s.absorbed.im, "pu"],
  ];
  const record: Record<string, number | string> = {
    n: g.n,
    mutual_a: g.pair[0] || "-",
    mutual_b: g.pair[1] || "-",
    Xm_pu: g.xm,
  };
  function save(name: string, z: Complex) {
    record[name + "_re"] = z.re;
    record[name + "_im"] = z.im;
  }
  function saveMatrix(name: string, Y: Matrix) {
    Y.forEach((r, i) =>
      r.forEach((x, j) => save(name + "_" + (i + 1) + "_" + (j + 1), x)),
    );
  }
  for (const l of g.lines) {
    const k = l.id + "_";
    record[k + "from"] = l.from;
    record[k + "to"] = l.to;
    record[k + "on"] = +l.on;
    save(k + "Z", c(l.r, l.x));
  }
  a.active.forEach((e, i) => {
    save(e.id + "_flow", s.flow[i]);
    save(e.id + "_S", s.loss[i]);
  });
  saveMatrix("Y", a.Y);
  a.I.forEach((z, i) => {
    save("I" + (i + 1), z);
    save("V" + (i + 1), s.v[i]);
    metrics.push(
      ["|V" + (i + 1) + "|", mag(s.v[i]), "pu"],
      ["∠V" + (i + 1), arg(s.v[i]), "°"],
    );
  });
  let view: ReactNode;
  try {
    switch (id) {
      case "zbus":
        saveMatrix("Zbus", s.inverse);
        metrics.unshift(
          ["‖YZ − E‖∞", inverseError(a.Y, s.inverse)],
          ["max |ZI − V|", distance(apply(s.inverse, a.I), s.v), "pu"],
          ...seq(g.n).map((i): Metric => [
            "|Z" + (i + 1) + (i + 1) + "|",
            mag(s.inverse[i][i]),
            "pu",
          ]),
        );
        view = <ZProbe key={g.n} Y={a.Y} Z={s.inverse} I={a.I} />;
        break;
      case "ybus":
        view = <Builder a={a} key={g.n} />;
        break;
      case "ymod": {
        if (g.n !== base.n)
          throw Error("จำนวนบัสเปลี่ยนไป กดใช้วงจรนี้เป็นฐานก่อนเปรียบเทียบ");
        const b = assemble(base),
          { delta, count } = modification(b, a);
        saveMatrix("baseY", b.Y);
        saveMatrix("deltaY", delta);
        metrics.unshift(["ช่องที่เปลี่ยน", count], ["‖ΔY‖∞", norm(delta), "pu"]);
        view = <CompareY a={a} b={b} />;
        break;
      }
      case "incidence":
        saveMatrix("A", a.A);
        saveMatrix("Ypr", a.Ypr);
        saveMatrix("inverse", s.inverse);
        view = <Incidence a={a} s={s} />;
        break;
      case "gaussian": {
        const { steps, v } = elimination(a.Y, a.I);
        steps.forEach(({ Y, rhs }, i) =>
          saveMatrix(
            "step" + i,
            Y.map((r, k) => [...r, rhs[k]]),
          ),
        );
        metrics.unshift(["ต่างจากวิธีเลือกพิวอต", distance(v, s.v), "pu"]);
        view = <Gaussian a={a} key={g.n} />;
        break;
      }
      case "kron": {
        if (!remove.length) throw Error("เลือกบัสที่ต้องการกำจัด");
        const z = reduceBuses(a.Y, a.I, remove);
        record.eliminate = remove.join(">");
        record.keep = z.ids.join(">");
        saveMatrix("reducedY", z.Y);
        saveMatrix("reducedI", column(z.I));
        saveMatrix("reducedV", column(z.v));
        metrics.unshift(
          ["บัสที่เก็บไว้", z.ids.length],
          ["max |ΔV|", distance(z.all, s.v), "pu"],
        );
        view = <KronView a={a} s={s} remove={remove} />;
        break;
      }
      case "factors": {
        const f = factor(a.Y, false),
          current = assemble(fourBus()).I,
          ref = seq(g.n).map((i) => current[i] ?? c(0));
        const alt = symmetricSolve(f, a.I);
        saveMatrix("L", f.L);
        saveMatrix("U", f.U);
        saveMatrix("refI", column(ref));
        saveMatrix("refV", column(f.solve(ref).v));
        saveMatrix("Vprime", column(alt.w));
        saveMatrix("Vdoubleprime", column(alt.u));
        metrics.unshift(["max |ΔV|", distance(s.v, alt.v), "pu"]);
        view = <FactorView a={a} ref={ref} />;
        break;
      }
      case "netcheck":
        metrics.unshift(["|ΔS|", s.balance, "pu"]);
        view = <PowerCheck a={a} s={s} />;
        break;
    }
  } catch (err) {
    return {
      a,
      s,
      metrics,
      view: (
        <div role="alert" className="ad-inspect">
          {(err as Error).message} · แสดงเฉพาะคำตอบระบบเต็ม
        </div>
      ),
      record: null,
    };
  }
  metrics.forEach(
    ([name, val, u]) => (record[name + (u ? "_" + u : "")] = val ?? "N/A"),
  );
  return { a, s, metrics, view, record };
}
function Workspace({ id }: { id: StudyId }) {
  const [g, set] = useState(() => preset(id)),
    [selected, select] = useState("d"),
    [version, refresh] = useState(0);
  const [base, setBase] = useState(() => fourBus()),
    [remove, reduce] = useState([2]);
  const [pin, save] = useState<{ metrics: Metric[]; desc: string } | null>(
    null,
  );
  function reset(other = false) {
    set(preset(id, other));
    select("d");
    reduce([2]);
    setBase(fourBus());
    refresh((t) => t + 1);
    if (!other) save(null);
  }
  const result = useMemo(() => {
    try {
      return { data: analyzeGrid(id, g, base, remove) };
    } catch (err) {
      let partial: Assembly | undefined;
      try {
        partial = assemble(g);
      } catch {}
      return { message: (err as Error).message, partial };
    }
  }, [id, g, base, remove]);
  const data = result.data;
  function change(next: Grid) {
    if (next.n !== g.n) reduce([2]);
    set(next);
  }
  return (
    <LabShell
      reset={() => reset()}
      controls={
        <GridEditor
          key={version}
          id={id}
          g={g}
          set={change}
          version={version}
          selected={selected}
          select={select}
          alternate={() => reset(true)}
          pinned={!!pin}
          pin={
            data?.record
              ? () =>
                  save({
                    metrics: data.metrics,
                    desc:
                      g.n +
                      " บัส · Xm " +
                      g.xm +
                      " · " +
                      g.lines
                        .filter((e) => e.on)
                        .map((e) => e.id)
                        .join(" ") +
                      (id === "kron" ? " · ลด " + remove.join(" → ") : ""),
                  })
              : null
          }
        />
      }
    >
      <div key={version} className="terminal ad-board">
        <div className="ad-heading">
          <b>
            {g.n} BUS · {g.lines.filter((e) => e.on).length} BRANCH
          </b>
          <span>RMS / pu</span>
        </div>
        <GridPlot g={g} selected={selected} />
        <div className="ad-tabs">
          {g.lines.map((e) => (
            <button
              key={e.id}
              aria-label={"เลือกสาขา " + e.id}
              aria-pressed={selected === e.id}
              className="chip"
              onClick={() => select(e.id)}
            >
              {e.on ? e.id : <s>{e.id}</s>}
            </button>
          ))}
        </div>
        {id === "ymod" && (
          <div className="ad-flex">
            <button
              className="chip"
              disabled={!data}
              onClick={() => setBase(g)}
            >
              ใช้วงจรนี้เป็นฐาน
            </button>
            <span>
              ฐาน {base.n} บัส · Xm {dec(base.xm)}
            </span>
          </div>
        )}
        {id === "kron" && (
          <>
            <small>เลือกบัสที่จะกำจัดตามลำดับ · กดซ้ำเพื่อถอนหรือเปลี่ยนบัสเดียว</small>
            <div className="ad-tabs">
              {seq(g.n)
                .map((i) => i + 1)
                .map((i) => (
                  <button
                    className="chip"
                    key={i}
                    aria-pressed={remove.includes(i)}
                    disabled={
                      remove.length === g.n - 1 &&
                      !remove.includes(i) &&
                      g.n > 2
                    }
                    onClick={() =>
                      reduce(
                        remove.includes(i)
                          ? remove.filter((k) => k !== i)
                          : g.n === 2
                            ? [i]
                            : [...remove, i],
                      )
                    }
                  >
                    บัส {i}
                  </button>
                ))}
            </div>
          </>
        )}
        {data ? (
          <>
            {data.view}
            <details open={id !== "kron" && id !== "netcheck"}>
              <summary>คำตอบเต็ม · แรงดันและกระแส</summary>
              <Table
                title="เฟเซอร์บัส · pu"
                heads={["บัส", "I ฉีด", "V", "ขนาด ∠ มุม"]}
                rows={data.s.v.map((v, i) => [
                  i + 1,
                  phase(data.a.I[i]),
                  rect(v),
                  phase(v),
                ])}
              />
            </details>
          </>
        ) : (
          <>
            <div className="ad-inspect" role="alert">
              {result.message}
            </div>
            {result.partial && (
              <Mat title="Ybus · pu (ยังไม่แก้แรงดัน)" a={result.partial.Y} />
            )}
          </>
        )}
      </div>
      {data && (
        <>
          <Metrics
            values={data.metrics.map(([name, value, unit]) => [
              name,
              format(value),
              unit,
            ])}
          />
          <div className="row flex-wrap">
            {data.record && (
              <Export
                save={() =>
                  csv(id, [
                    Object.keys(data.record!),
                    Object.values(data.record!),
                  ])
                }
              />
            )}
            {pin && (
              <button className="chip" onClick={() => save(null)}>
                ล้างผลที่ปัก
              </button>
            )}
          </div>
          {pin && (
            <div className="panel p-4 tx-compare">
              <b>เปรียบเทียบผล</b>
              <p>
                <small>{pin.desc}</small>
              </p>
              <table>
                <thead>
                  <tr>
                    <th>ปริมาณ</th>
                    <th>ปักไว้</th>
                    <th>ปัจจุบัน</th>
                  </tr>
                </thead>
                <tbody>
                  {data.metrics.map(([name, value, unit]) => (
                    <tr key={name}>
                      <th>
                        {name} {unit}
                      </th>
                      <td>
                        {format(
                          pin.metrics.find((m) => m[0] === name)?.[1] ?? null,
                        )}
                      </td>
                      <td>{format(value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </LabShell>
  );
}
export default function Network({ id }: { id: NetworkLab | "zbus" }) {
  if (id === "mutual" || id === "lattice" || id === "ordering")
    return (
      <Experiment
        id={id}
        conf={smallConfigs[id]}
        solve={(v, o) =>
          id === "mutual"
            ? pairLab(v)
            : id === "lattice"
              ? latticeLab(v, !o[0])
              : ordering(v[0], !!o[0])
        }
      />
    );
  return <Workspace id={id} />;
}
