import { version } from "../../../package.json";
import {
  type Analysis,
  type Table,
  type Cell,
  display,
  analyze,
  compare,
  events,
  protectionData,
  eventComparison,
} from "../../simulations/scenarioResults";
import { type Book, type Scenario, sameGrid } from "../../simulations/workbook";
import { source, title } from "../../simulations/studyCases";
import { branchId } from "../../simulations/relay";
import thai from "@fontsource-variable/noto-sans-thai/files/noto-sans-thai-thai-wght-normal.woff2?inline";
import license from "@fontsource-variable/noto-sans-thai/LICENSE?raw";
import css from "./paper.css?raw";

export function download(name: string, mime: string, body: string) {
  const url = URL.createObjectURL(
    new Blob([body], { type: mime + ";charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.download = name.replace(/[\\/:*?"<>|]/g, "-");
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
const escapeText = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const print = (x: Cell) => escapeText(display(x));
function asCsv(v: Cell) {
  if (v == null || typeof v === "number")
    return v == null || !Number.isFinite(v) ? "" : String(v);
  // Keep user-supplied names and notes as text in spreadsheet readers.
  const t = /^[\s\uFEFF]*[=+@-]/.test(v) ? "'" + v : v;
  return '"' + t.replaceAll('"', '""') + '"';
}
export type Pair = {
  a: Scenario;
  b: Scenario;
  left: Analysis;
  right: Analysis;
};
function comparisonTables({ left, right }: Pair) {
  const { summary, changes, buses, branches } = compare(left, right);
  return [
    summary,
    changes,
    buses,
    branches,
    ...(left.grid.protection || right.grid.protection
      ? [eventComparison(left, right)]
      : []),
  ];
}
export function comparisonCsv(book: Book, p: Pair) {
  const rows: Cell[][] = [
    ["GRIDLAB", version],
    ["โครงงาน", book.name],
    ["A", p.a.name, p.left.problem || "ลู่เข้า", p.a.note],
    ["B", p.b.name, p.right.problem || "ลู่เข้า", p.b.note],
    ["ผลต่าง", "B ลบ A"],
  ];
  for (const warning of compare(p.left, p.right).warnings)
    rows.push(["ข้อสังเกต", warning]);
  for (const t of comparisonTables(p))
    rows.push([], [t.title], t.head, ...t.rows);
  for (const [k, s] of [p.left, p.right].entries()) {
    const label = k ? "B" : "A";
    for (const w of s.r?.warnings ?? []) rows.push([label, w]);
    if (s.fault) {
      const t = events(s.fault);
      rows.push([], [label, t.title], t.head, ...t.rows);
    }
  }
  return "\uFEFF" + rows.map((row) => row.map(asCsv).join(",")).join("\r\n");
}
function table(t: Table) {
  return (
    (t.rows.length <= 12 ? '<div class="short">' : "<div>") +
    "<h3>" +
    escapeText(t.title) +
    "</h3>" +
    (!t.rows.length
      ? "<p>ไม่มีรายการที่ต่างกัน</p>"
      : '<div class="wide"><table><thead><tr>' +
        t.head.map((x) => "<th>" + escapeText(x) + "</th>").join("") +
        "</tr></thead><tbody>" +
        t.rows
          .map(
            (row) =>
              "<tr>" +
              row
                .map((v, k) =>
                  k
                    ? "<td>" + print(v) + "</td>"
                    : '<th scope="row">' + print(v) + "</th>",
                )
                .join("") +
              "</tr>",
          )
          .join("") +
        "</tbody></table></div>") +
    "</div>"
  );
}
const note = (head: string, value: string) =>
  value
    ? "<h3>" + head + '</h3><p class="note">' + escapeText(value) + "</p>"
    : "";
function section(key: string, scenario: Scenario, s: Analysis) {
  const { grid: p, r, fault } = s;
  const sample = p.study
    ? title(p.study) +
      " · " +
      (source(p.study) ? "MATPOWER " + source(p.study) : "แบบฝึก GRIDLAB")
    : "ผังใน Sandbox";
  const text = [
    '<section class="case"><div class="tag">' +
      key +
      "</div><h2>" +
      escapeText(scenario.name) +
      "</h2>",
    "<p>" +
      escapeText(sample) +
      " · " +
      p.buses.length +
      " บัส · " +
      s.active +
      "/" +
      p.branches.length +
      " สาขาที่ต่ออยู่ · Slack " +
      (p.slack ? "B" + p.slack : "—") +
      "</p>",
    "<p>" +
      (scenario.time
        ? "บันทึก " + escapeText(scenario.time)
        : "ผังขณะจัดทำรายงาน") +
      "</p>",
    note("บันทึกการทดลอง", scenario.note),
    r
      ? "<p>ลู่เข้า · " +
        r.rounds +
        " ชุด · " +
        r.iterations +
        " รอบในชุดสุดท้าย · ผลต่างสูงสุด " +
        print(r.err) +
        " pu · สมดุลคลาดเคลื่อน " +
        print(r.residual) +
        " MVA</p>"
      : '<p class="warn">' + escapeText(s.problem) + "</p>",
    ...(r?.warnings ?? []).map(
      (w) => '<p class="warn">' + escapeText(w) + "</p>",
    ),
    table({
      title: "ข้อมูลบัสและค่ากำหนด",
      head: [
        "บัส",
        "ฐาน kV",
        "P โหลด MW",
        "Q โหลด Mvar",
        "ชันต์ Mvar",
        "Pg MW",
        "Vg pu",
        "Q ต่ำสุด",
        "Q สูงสุด",
        "จำกัด Q",
      ],
      rows: p.buses.map((b) => [
        "B" + b.id,
        b.kv || null,
        b.load?.mw,
        b.load?.mvar,
        b.shunt ?? 0,
        b.id === p.slack ? "Slack" : b.gen?.mw,
        b.gen?.v,
        b.gen?.min,
        b.gen?.max,
        b.gen ? (b.gen.limited ? "ใช่" : "ไม่") : null,
      ]),
    }),
    table({
      title: "ข้อมูลสาขาและสถานะ",
      head: [
        "สาขา",
        "จาก",
        "ถึง",
        "R pu",
        "X pu",
        "B pu",
        "แท็ป",
        "พิกัด MVA",
        "สถานะ",
      ],
      rows: p.branches.map((e) => [
        branchId(e),
        "B" + e.from,
        "B" + e.to,
        e.r,
        e.x,
        e.b,
        e.tap,
        e.rating || null,
        e.on ? "ต่อ" : "ปลด",
      ]),
    }),
  ];
  if (r) {
    text.push(
      table({
        title: "ผลการเดินระบบ",
        head: [
          "โหลด MW",
          "ผลิต MW",
          "สูญเสีย MW",
          "ต่ำสุด",
          "V ต่ำสุด pu",
          "Q ชันต์ Mvar",
        ],
        rows: [
          [
            r.demand,
            r.generation,
            r.loss,
            "B" + s.lowest!.id,
            s.lowest!.v,
            r.shunt,
          ],
        ],
      }),
      table({
        title: "ผลรายบัส",
        head: ["บัส", "ชนิด", "V pu", "δ (°)", "V kV", "Pg MW", "Qg Mvar"],
        rows: r.buses.map((b) => [
          "B" + b.id,
          b.kind,
          b.v,
          b.angle,
          b.kv,
          b.mw,
          b.mvar,
        ]),
      }),
      table({
        title: "ผลรายสาขา · เครื่องหมายบวกหมายถึงไหลเข้าสาขาที่ปลายนั้น",
        head: [
          "สาขา",
          "P จาก MW",
          "Q จาก Mvar",
          "P ถึง MW",
          "Q ถึง Mvar",
          "สูญเสีย MW",
          "MVA สูงสุด",
          "ภาระ %",
        ],
        rows: r.lines.map((l, i) => [
          branchId(p.branches[i]),
          l.from,
          l.qFrom,
          l.to,
          l.qTo,
          l.loss,
          l.mva,
          p.branches[i].on ? l.loading : null,
        ]),
      }),
    );
  }
  if (s.sweep.rows.length) text.push(table(s.sweep));
  if (p.protection) {
    text.push(
      table(protectionData(p.protection)),
      "<p>" + escapeText(s.faultStatus) + "</p>",
    );
    if (fault) {
      text.push(
        "<p>เวลาแยกฟอลต์ " +
          print(fault.cleared) +
          " s · เวลาเผื่อ " +
          print(fault.margin.gap) +
          " s · เปิดวงจร " +
          print(fault.final.opened.join(", ")) +
          "</p>",
        table(events(fault)),
        ...fault.pretrip.flatMap((high, i) =>
          high ? ['<p class="warn">R' + (i + 1) + " ถึงเกณฑ์ก่อนฟอลต์</p>"] : [],
        ),
      );
    }
  }
  return text.join("") + "</section>";
}
export function report(book: Book, p: Pair, all: boolean) {
  const single = !p.b.id && sameGrid(p.a, p.b);
  const included = new Set([p.a.id, p.b.id]);
  const rest = all ? book.cases.filter((s) => !included.has(s.id)) : [];
  const stamp = new Date().toISOString();
  const styles =
    "@font-face{font-family:ReportThai;src:url(" +
    thai +
    ") format('woff2');font-weight:100 900}" +
    css;
  return [
    '<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'\">",
    "<title>GRIDLAB · " +
      escapeText(book.name) +
      "</title><style>" +
      styles +
      "</style></head><body><main>",
    '<div class="tag">GRIDLAB · ENGINEERING SANDBOX · ' +
      version +
      "</div><h1>" +
      escapeText(book.name) +
      "</h1>",
    "<p>รายงานผลการทดลองเพื่อการศึกษา · " +
      ((single ? 1 : 2) + rest.length) +
      " กรณี · " +
      (book.author ? escapeText(book.author) + " · " : "") +
      stamp +
      " · เวลาบันทึกเป็น UTC</p>",
    note("วัตถุประสงค์", book.objective),
    ...(single
      ? ["<p>รายงานกรณีเดียว · " + escapeText(p.a.name) + "</p>"]
      : [
          '<div class="pair"><div><strong>A · ' +
            escapeText(p.a.name) +
            "</strong><br>" +
            escapeText(p.left.problem || "ลู่เข้า") +
            "</div><div><strong>B · " +
            escapeText(p.b.name) +
            "</strong><br>" +
            escapeText(p.right.problem || "ลู่เข้า") +
            "</div></div>",
          "<p>ผลต่างเท่ากับ B ลบ A คิดจากค่าก่อนปัดเศษ เครื่องหมาย — หมายถึงไม่ระบุ ไม่ใช้ หรือไม่มีผลที่เปรียบเทียบได้</p>",
          ...compare(p.left, p.right).warnings.map(
            (w) => '<p class="warn">' + escapeText(w) + "</p>",
          ),
          ...comparisonTables(p).map(table),
        ]),
    note("อภิปรายและสรุปผล", book.conclusion),
    "<h3>เงื่อนไขการคำนวณ</h3><p>ระบบสามเฟสสมดุล ฐาน 100 MVA ใช้ Newton–Raphson เกณฑ์ผลต่าง 10⁻⁹ pu พิกัดคิดจาก MVA ที่มากกว่าของสองปลาย ขีดจำกัด Q และชันต์ที่ 1 pu มีหน่วย Mvar แต่ละบัสจับคู่ด้วยหมายเลข สาขาจับคู่ด้วยรหัสและบัสต้นทางกับปลายทาง</p>",
    [p.a, p.b, ...rest].some((s) => s.grid.protection)
      ? "<p>กรณีฟอลต์ใช้กระแส RMS (pu) โหลดอิมพีแดนซ์คงที่ หม้อแปลง Yg–Yg และพารามิเตอร์ลำดับสมมติ ใช้สมการรีเลย์ผกผันตาม ABB REF601 §4.7.2 เวลาเผื่อ = เวลาสั่งตัด R2 − (เวลาสั่งตัด R1 + เวลาเปิดเบรกเกอร์หลัก)</p>"
      : "",
    section("A", p.a, p.left),
    single ? "" : section("B", p.b, p.right),
    ...rest.map((s, i) => section("กรณีเพิ่มเติม " + (i + 1), s, analyze(s.grid))),
    "<!-- " + license.replaceAll("--", "—") + " --></main></body></html>",
  ].join("");
}
