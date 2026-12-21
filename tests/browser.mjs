import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { preview } from "vite";
const sm = {
  field: "Rotating Magnetic Field",
  generation: "Three-Phase Generation",
  machine: "Synchronous Circuit",
  angle: "Power–Angle Curve",
  excitation: "Excitation Control",
  capability: "Loading Capability",
  park: "Park Transformation",
  dq: "Salient-Pole Voltages",
  reactance: "Transient Reactances",
  decrement: "Short-Circuit Decay",
  parallel: "Parallel Generators",
};
const lines = {
  strands: "Conductor Strands",
  resistance: "Conductor Resistance",
  rac: "AC & DC Resistance",
  magnetic: "Magnetic Field",
  outside: "External Flux",
  twowire: "Two-Wire Line",
  linkage: "Flux Superposition",
  composite: "GMD & GMR",
  lookup: "Reactance Tables",
  triangle: "Equilateral Spacing",
  transpose: "Phase Transposition",
  bundle: "Bundled Conductors",
  series: "Series Impedance",
};
const caps = {
  electric: "Electric Field",
  potential: "Potential Difference",
  paircap: "Two-Wire Capacitance",
  eqcap: "Equilateral Capacitance",
  caplayout: "Transposed Capacitance",
  earth: "Earth Effect",
  capbundle: "Bundle Capacitance",
  duplex: "Parallel Circuits",
  charging: "Line Charging",
};
const routeTests = {
  lineparams: "Line Parameters",
  shortline: "Short Line",
  nominalpi: "Nominal π",
  profile: "Voltage & Current Profile",
  sil: "Surge Impedance Loading",
  longline: "Long Line ABCD",
  exactpi: "Equivalent π",
  powercircle: "Receiving-End Power Circle",
  seriescomp: "Series Compensation",
  shuntcomp: "Shunt Compensation",
  surge: "Surge Injection",
  travel: "Traveling Waves",
  reflect: "Wave Reflections",
  hvdc: "HVDC Link",
  compareline: "Line Model Comparison",
};
const sequencesOnly = process.argv.includes("--chapter11");
const unbalancedOnly = process.argv.includes("--chapter12");
const stabilityOnly = process.argv.includes("--chapter16");
const stabilityTests = {
  strotor: "Rotor Acceleration",
  stbase: "Machine Inertia",
  stline: "Parallel Line Fault",
  stsync: "Synchronizing Power",
  stzero: "Zero Transfer Fault",
  stfault: "Critical Clearing",
  stnetwork: "Generator Network",
  ststep: "Swing Curve Steps",
  strk: "Integration Accuracy",
  stmargin: "Stability Factors",
  ststudy: "Clearing Time Study",
  stmulti: "Multimachine Swing",
};
const estimationOnly = process.argv.includes("--chapter15");
const estimationTests = {
  sefit: "Weighted Least Squares",
  senoise: "Measurement Noise",
  sebad: "Bad Data Detection",
  seac: "AC State Estimation",
  sejac: "Measurement Jacobian",
  segrid: "SCADA Snapshot",
  seuncert: "Estimator Uncertainty",
  sedc: "DC Observability",
  sepolarity: "Meter Polarity",
};
const contingencyOnly = process.argv.includes("--chapter14");
const contingencyTests = {
  ctmulti: "Branch Compensation",
  cttie: "Piecewise Interconnection",
  ctout: "Line Outage",
  ctpair: "Double Contingency",
  ctdc: "DC Contingency",
  ctward: "Ward Equivalent",
  ctscan: "N−1 Screening",
  ctshift: "Generation Shift",
  ctlimit: "Overload Relief",
};
const economicsOnly = process.argv.includes("--chapter13");
const economicTests = {
  edplant: "Economic Dispatch",
  edpenalty: "Penalty Factors",
  edloss: "Transmission Losses",
  edtransform: "Transformation C",
  edlambda: "Dispatch with Losses",
  edagc: "Automatic Generation Control",
  edstates: "Commitment States",
  edcommit: "Unit Commitment",
  edcompare: "Dispatch Comparison",
  edcost: "Generator Cost Curves",
  eddroop: "Governor Droop",
};
const unbalancedTests = {
  ufbus: "Fault Bus & Zbus",
  ufslg: "Single Line-to-Ground",
  ufll: "Line-to-Line",
  ufllg: "Double Line-to-Ground",
  ufmotor: "Motor Fault Contributions",
  ufopen: "Open Conductors",
  ufcompare: "Fault Type Comparison",
  ufline: "Ground Return Paths",
};
const sequenceTests = {
  seqbuild: "Sequence Synthesis",
  seqsplit: "Phase Decomposition",
  seqdelta: "Y–Delta Phasors",
  seqpower: "Sequence Power",
  seqload: "Neutral & Delta Paths",
  seqline: "Line Sequence Impedance",
  seqgen: "Machine Sequences",
  seqtx: "Transformer Zero Paths",
  seqseries: "Sequence Coupling",
  seqgrid: "Sequence Networks",
  seqcheck: "Sequence Cross-Check",
  seqshift: "Transformer Phase Shift",
};
const faultTests = {
  rlfault: "RL Transient & DC Offset",
  faultemf: "Loaded Machine Fault",
  zfault: "Three-Phase Bus Fault",
  zequiv: "Fault Equivalent Circuit",
  scrating: "Short-Circuit MVA",
  faultcheck: "Fault Solution Check",
  lineend: "Line-End Fault",
  scduty: "Motor Feeder Duty",
};
const flowTests = {
  pfbus: "Bus Types & Mismatches",
  gsflow: "Gauss–Seidel Power Flow",
  pftwo: "Two-Bus Newton Method",
  nrflow: "Newton–Raphson Power Flow",
  pfstudy: "Line Flows & Losses",
  pftap: "Tap Regulation",
  pffast: "Decoupled Power Flow",
  pfcompare: "Power-Flow Comparison",
  pfshift: "Parallel Transformers",
};
const impedanceTests = {
  zbus: "Zbus Explorer",
  thevenin: "Thévenin Equivalent",
  zmod: "Zbus Modification",
  zbuild: "Zbus Builder",
  zcolumn: "Selected Zbus Columns",
  zref: "Reference Bus Shift",
  zmutual: "Coupled Zbus",
  zcheck: "Impedance Cross-Check",
};
const networkTests = {
  ybus: "Ybus Builder",
  mutual: "Mutual Coupling",
  lattice: "Equivalent Admittance",
  ymod: "Ybus Modification",
  incidence: "Incidence Matrix",
  gaussian: "Gaussian Elimination",
  kron: "Kron Reduction",
  factors: "Triangular Factorization",
  ordering: "Sparse Ordering",
  netcheck: "Network Balance",
};
const tx = {
  ...unbalancedTests,
  ...economicTests,
  ...contingencyTests,
  ...estimationTests,
  ...stabilityTests,
  ...sequenceTests,
  ...faultTests,
  ...flowTests,
  ...impedanceTests,
  ...networkTests,
  ...routeTests,
  ...caps,
  ...lines,
  ...sm,
  transformer: "Transformer Turns Ratio",
  flux: "Magnetic Flux",
  coupled: "Coupled Coils",
  equivalent: "Equivalent Circuit",
  ocsc: "OC & SC Tests",
  txbase: "Transformer Bases",
  vector: "Three-Phase Connections",
  auto: "Autotransformer",
  windings: "Three-Winding Transformer",
  tap: "Tap Changing",
};
const dir = "tmp/ui";
await mkdir(dir, { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4181, open: false },
});
let browser;
try {
  browser = await chromium.launch(
    process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: "msedge" },
  );
  const errors = [];
  const base = server.resolvedUrls.local[0];
  for (const width of [1440, 375, 768, 320]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 920 },
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.warn("console", m.text().slice(0, 140));
    });
    page.setDefaultTimeout(5500);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const snap = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: dir + "/" + name + width + ".png" });
    };
    const audit = async (name) => {
      if (width === 1440 || width === 375) {
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        if (results.violations.length)
          errors.push(
            name + " axe violations " + results.violations.map((v) => v.id),
          );
        for (const v of results.violations)
          console.log(
            "axe",
            width,
            name,
            v.id,
            v.nodes.length,
            v.nodes[0].target,
            v.nodes[0].failureSummary.slice(0, 230),
          );
      }
    };
    const fit = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (extra > 1) {
        errors.push(name + " @ " + width + " overflow " + extra);
        await snap("overflow-" + name);
      }
    };
    if (
      !sequencesOnly &&
      !unbalancedOnly &&
      !economicsOnly &&
      !contingencyOnly &&
      !estimationOnly &&
      !stabilityOnly
    ) {
      await page.goto(base);
      await page.locator(".heroart").waitFor();
      await page.locator(".preview .plot").waitFor();
      console.log(
        "home",
        width,
        "ms to waveform",
        Math.round(await page.evaluate(() => performance.now())),
      );
      await snap("home");
      await fit("home");
      await audit("home");
      assert.equal(await page.locator(".card").count(), 16);
      await page.getByLabel("กรองบทเรียน").selectOption("1");
      assert.equal(await page.locator(".card").count(), 1);
      await page.getByLabel("กรองบทเรียน").selectOption("0");
      await button("เปลี่ยนธีม").click();
      await button("แบบรายการ").click();
      await button("บันทึกบทที่ 1").click();
      await button("Basic Concepts").focus();
      await page.keyboard.press("Enter");
      await page.locator("dialog").waitFor();
      await page.keyboard.press("Escape");
      await page.locator("dialog").waitFor({ state: "hidden" });
      await button("Basic Concepts").click();
      await page.locator("dialog").getByText("เริ่มหัวข้อ 1.1").click();
      await page.locator(".answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await button("บันทึกบทเรียน").click();
      await page.reload();
      await page.locator(".answer").first().waitFor();
      assert.match(await page.locator("body").innerText(), /ถูกต้อง/);
      assert(await page.locator("body.dark").count());
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.match(
        await page.locator(".dashboard").innerText(),
        /บทที่ 1 · Basic Concepts/,
      );
      await fit("save");
      await button("ค้นหาบทเรียน").click();
      await page.locator("#q").fill("Per-unit");
      await page.locator("dialog a").first().click();
      await page.locator(".reader").waitFor();
      await fit("reader");
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await snap("reader");
      await audit("reader");
      if (width === 375 || width === 1440)
        for (let i = 0; i < 9; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n),
            ["1.1 ", "1.2", "1.4", "1.5", "1.8", "1.9", "1.10", "1.12", "1.13"][
              i
            ],
          );
          await page.locator(".metrics").waitFor();
          await fit("lesson " + i);
        }
      await page.goto(base + "#book/2");
      await page.getByText("เริ่มหัวข้อ 2.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await button("บันทึกบทเรียน").click();
      await page.reload();
      await page.locator(".reader").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .evaluateAll((xs) => xs.map((x) => [x.value, x.max])),
        [
          [1, 9],
          [1, 11],
          [0, 10],
          [0, 13],
          [0, 9],
          [0, 14],
          [0, 10],
          [0, 8],
          [0, 8],
          [0, 6],
          [0, 11],
          [0, 7],
          [0, 9],
          [0, 7],
          [0, 6],
          [0, 12],
        ],
      );
      await page.goto(base + "#book");
      await page.getByLabel("กรองบทเรียน").selectOption("9");
      assert.equal(await page.locator(".card").count(), 16);
      await button("Transformers").click();
      if (width <= 760)
        await page.locator("dialog .chapter-index summary").click();
      await page.locator("dialog .chapter-labs").waitFor();
      assert.equal(await page.locator("dialog .chapter-labs a").count(), 10);
      await snap("txindex");
      await page.keyboard.press("Escape");
      await page.locator("dialog").waitFor({ state: "hidden" });
      if (width === 375 || width === 1440)
        for (let i = 9; i < 20; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "2." + (i - 8),
          );
          await page.locator(".metrics").first().waitFor();
          if (i === 9 || i === 11) {
            await page
              .locator(".reader article > details > summary")
              .nth(1)
              .click();
            await page.locator(".metrics").last().waitFor();
          }
          if (i === 11) {
            await page.evaluate(() =>
              scrollTo({ top: 0, behavior: "instant" }),
            );
            await snap("txlesson");
            await audit("txlesson");
          }
          if (i === 19)
            assert.match(await page.locator(".metrics").innerText(), /99.5037/);
          await fit("chapter2 " + i);
        }
      await page.goto(base + "#book/3");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 11);
      await snap("smindex");
      await page.getByText("เริ่มหัวข้อ 3.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await button("บันทึกบทเรียน").click();
      await page.reload();
      await page.locator(".reader").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .evaluateAll((xs) => xs.map((x) => [x.value, x.max])),
        [
          [1, 9],
          [1, 11],
          [1, 10],
          [0, 13],
          [0, 9],
          [0, 14],
          [0, 10],
          [0, 8],
          [0, 8],
          [0, 6],
          [0, 11],
          [0, 7],
          [0, 9],
          [0, 7],
          [0, 6],
          [0, 12],
        ],
      );
      if (width === 375 || width === 1440)
        for (let i = 20; i < 30; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "3." + (i - 19),
          );
          await page.locator(".metrics").first().waitFor();
          if (i === 23 || i === 28) {
            await page
              .locator(".reader article > details > summary")
              .nth(1)
              .click();
            await page.locator(".metrics").last().waitFor();
          }
          if (i === 23) {
            await page.evaluate(() =>
              scrollTo({ top: 0, behavior: "instant" }),
            );
            await snap("smlesson");
            await audit("smlesson");
          }
          if (i === 29)
            assert.equal(
              await page.locator(".reader article details").count(),
              5,
            );
          await fit("chapter3 " + i);
        }
      await page.goto(base + "#book/4");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 13);
      await snap("lineindex");
      await page.getByText("เริ่มหัวข้อ 4.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await button("บันทึกบทเรียน").click();
      await page.reload();
      await page.locator(".reader").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .evaluateAll((xs) => xs.map((x) => [x.value, x.max])),
        [
          [1, 9],
          [1, 11],
          [1, 10],
          [1, 13],
          [0, 9],
          [0, 14],
          [0, 10],
          [0, 8],
          [0, 8],
          [0, 6],
          [0, 11],
          [0, 7],
          [0, 9],
          [0, 7],
          [0, 6],
          [0, 12],
        ],
      );
      await button("ค้นหาบทเรียน").click();
      await page.locator("#q").fill("4.12");
      await page.locator('dialog a[href="#lesson/41"]').click();
      await page.locator(".reader .metrics").waitFor();
      if (width === 375 || width === 1440)
        for (let i = 30; i <= 42; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "4." + (i - 29),
          );
          await page.locator(".metrics").waitFor();
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          if (i === 40) {
            await page.evaluate(() =>
              scrollTo({ top: 0, behavior: "instant" }),
            );
            await snap("linelesson");
            await audit("linelesson");
          }
          if (i === 42)
            assert.equal(
              await page.locator(".reader article details").count(),
              5,
            );
          await fit("chapter4 " + i);
        }
      await page.goto(base + "#book/5");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 9);
      await snap("capindex");
      await page.getByText("เริ่มหัวข้อ 5.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await button("บันทึกบทเรียน").click();
      await page.reload();
      await page.locator(".reader .metrics").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .evaluateAll((xs) => xs.map((x) => [x.value, x.max])),
        [
          [1, 9],
          [1, 11],
          [1, 10],
          [1, 13],
          [1, 9],
          [0, 14],
          [0, 10],
          [0, 8],
          [0, 8],
          [0, 6],
          [0, 11],
          [0, 7],
          [0, 9],
          [0, 7],
          [0, 6],
          [0, 12],
        ],
      );
      await button("ค้นหาบทเรียน").click();
      await page.locator("#q").fill("5.6");
      await page.locator('dialog a[href="#lesson/48"]').click();
      await page.locator(".reader .metrics").waitFor();
      if (width === 375 || width === 1440)
        for (let i = 43; i <= 51; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "5." + (i - 42),
          );
          await page.locator(".reader .metrics").waitFor();
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          assert.match(
            await page.locator(".reader article").innerText(),
            new RegExp(
              "PDF " + [194, 195, 196, 200, 203, 206, 209, 211, 213][i - 43],
            ),
          );
          if (i === 48) {
            await page.evaluate(() =>
              scrollTo({ top: 0, behavior: "instant" }),
            );
            await snap("caplesson");
            await audit("caplesson");
          }
          if (i === 51)
            assert.equal(
              await page.locator(".reader article details").count(),
              5,
            );
          await fit("chapter5 " + i);
        }
      await page.goto(base + "#book/6");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 15);
      await snap("routeindex");
      await page.getByText("เริ่มหัวข้อ 6.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(5)
          .evaluate((p) => [p.value, p.max]),
        [1, 14],
      );
      if (width === 375 || width === 1440)
        for (let i = 52; i <= 65; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "6." + (i - 51),
          );
          await page.locator(".reader .metrics").first().waitFor();
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          assert.match(
            await page.locator(".reader article").innerText(),
            new RegExp(
              "PDF " +
                [
                  219, 220, 224, 226, 229, 231, 236, 239, 242, 245, 246, 250,
                  255, 257,
                ][i - 52],
            ),
          );
          if (i === 60) {
            await page
              .getByText("Shunt Compensation", { exact: true })
              .first()
              .click();
            await page.locator(".reader .metrics").last().waitFor();
          }
          if (i === 63) {
            await snap("routelesson");
            await audit("routelesson");
          }
          if (i === 65)
            assert.equal(
              await page.locator(".reader article details").count(),
              5,
            );
          await fit("chapter6 " + i);
        }
      await page.goto(base + "#book/7");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 10);
      await snap("networkindex");
      await page.getByText("เริ่มหัวข้อ 7.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(6)
          .evaluate((p) => [p.value, p.max]),
        [1, 10],
      );
      if (width === 375 || width === 1440)
        for (let i = 66; i <= 75; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "7." + (i - 65),
          );
          await page.locator(".reader .metrics").waitFor();
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          assert.match(
            await page.locator(".reader article").innerText(),
            new RegExp(
              "PDF " +
                [264, 270, 276, 280, 282, 288, 296, 299, 304, 305][i - 66],
            ),
          );
          if (i === 72) {
            await snap("networklesson");
            await audit("networklesson");
          }
          if (i === 75)
            assert.equal(
              await page.locator(".reader article > details").count(),
              5,
            );
          await fit("chapter7 " + i);
        }
      await page.goto(base + "#book/8");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 8);
      await snap("impedanceindex");
      await page.getByText("เริ่มหัวข้อ 8.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(7)
          .evaluate((p) => [p.value, p.max]),
        [1, 8],
      );
      if (width === 375 || width === 1440)
        for (let i = 76; i <= 83; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "8." + (i - 75),
          );
          await page.locator(".reader .metrics").waitFor();
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          assert.match(
            await page.locator(".reader article").innerText(),
            new RegExp(
              "PDF " + [310, 313, 320, 327, 332, 336, 342, 350][i - 76],
            ),
          );
          if (i === 79) {
            await snap("impedancelesson");
            await audit("impedancelesson");
          }
          if (i === 83)
            assert.equal(
              await page.locator(".reader article > details").count(),
              5,
            );
          await fit("chapter8 " + i);
        }
      await page.goto(base + "#book/9");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 9);
      await snap("flowindex");
      await page.getByText("เริ่มหัวข้อ 9.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(8)
          .evaluate((p) => [p.value, p.max]),
        [1, 8],
      );
      if (width === 375 || width === 1440)
        for (let i = 84; i <= 91; i++) {
          await page.goto(base + "#lesson/" + i);
          await page.waitForFunction(
            (n) =>
              document
                .querySelector(".reader article .kicker")
                ?.textContent?.startsWith(n + " ·"),
            "9." + (i - 83),
          );
          await page.locator(".reader .metrics").first().waitFor();
          if (i === 89) {
            await page
              .locator(".reader article > details > summary")
              .nth(1)
              .click();
            await page.locator(".reader .metrics").last().waitFor();
          }
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          assert.match(
            await page.locator(".reader article").innerText(),
            new RegExp(
              "PDF " + [355, 361, 368, 373, 382, 387, 394, 400][i - 84],
            ),
          );
          if (i === 87) {
            await snap("flowlesson");
            await audit("flowlesson");
          }
          if (i === 91)
            assert.equal(
              await page.locator(".reader article > details").count(),
              5,
            );
          await fit("chapter9 " + i);
        }
      await page.goto(base + "#book/10");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 8);
      await snap("faultindex");
      await page.getByText("เริ่มหัวข้อ 10.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader10");
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(9)
          .evaluate((p) => [p.value, p.max]),
        [1, 6],
      );
      if (width === 375 || width === 1440)
        for (let i = 92; i <= 97; i++) {
          await page.goto(base + "#lesson/" + i);
          await page
            .locator(".reader article .kicker")
            .filter({ hasText: "10." + (i - 91) + " ·" })
            .waitFor();
          await page.locator(".reader .metrics").first().waitFor();
          if ([92, 95, 96].includes(i)) {
            await page
              .locator(".reader article > details > summary")
              .nth(1)
              .click();
            await page.locator(".reader .metrics").nth(1).waitFor();
          }
          if (i === 97)
            assert.equal(
              await page.locator(".reader article > details").count(),
              5,
            );
          await fit("chapter10 " + i);
        }
    }
    if (
      !unbalancedOnly &&
      !economicsOnly &&
      !contingencyOnly &&
      !estimationOnly &&
      !stabilityOnly
    ) {
      await page.goto(base + "#book/11");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 12);
      await snap("sequenceindex");
      await page.getByText("เริ่มหัวข้อ 11.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader11");
      if (width === 1440 || width === 375) {
        await button("เปลี่ยนธีม").click();
        await audit("reader11 alternate theme");
        await button("เปลี่ยนธีม").click();
      }
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(10)
          .evaluate((p) => [p.value, p.max]),
        [1, 11],
      );
      if (width === 375 || width === 1440)
        for (let i = 98; i <= 108; i++) {
          await page.goto(base + "#lesson/" + i);
          await page
            .locator(".reader article .kicker")
            .filter({ hasText: "11." + (i - 97) + " ·" })
            .waitFor();
          await page.locator(".reader .metrics").first().waitFor();
          if (i === 105) {
            await page
              .locator(".reader article > details > summary")
              .nth(1)
              .click();
            await page.locator(".reader .metrics").nth(1).waitFor();
          }
          if (i === 108)
            assert.equal(
              await page.locator(".reader article > details").count(),
              5,
            );
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          await fit("chapter11 " + i);
        }
    }
    if (
      !sequencesOnly &&
      !economicsOnly &&
      !contingencyOnly &&
      !estimationOnly &&
      !stabilityOnly
    ) {
      await page.goto(base + "#book/12");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 8);
      await snap("unbalancedindex");
      await page.getByText("เริ่มหัวข้อ 12.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader12");
      if (width === 1440 || width === 375) {
        await button("เปลี่ยนธีม").click();
        await audit("reader12 alternate theme");
        await button("เปลี่ยนธีม").click();
      }
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(11)
          .evaluate((p) => [p.value, p.max]),
        [1, 7],
      );
      if (width === 375 || width === 1440)
        for (let i = 109; i <= 115; i++) {
          await page.goto(base + "#lesson/" + i);
          await page
            .locator(".reader article .kicker")
            .filter({ hasText: "12." + (i - 108) + " ·" })
            .waitFor();
          await page.locator(".reader .metrics").first().waitFor();
          if (i === 113) {
            await page
              .locator(".reader article > details > summary")
              .nth(1)
              .click();
            await page.locator(".reader .metrics").nth(1).waitFor();
          }
          if (i === 115)
            assert.equal(
              await page.locator(".reader article > details").count(),
              5,
            );
          assert.equal(await page.locator(".reader .katex-error").count(), 0);
          await fit("chapter12 " + i);
        }
    }
    if (
      !sequencesOnly &&
      !unbalancedOnly &&
      !contingencyOnly &&
      !estimationOnly &&
      !stabilityOnly
    ) {
      await page.goto(base + "#book/13");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 11);
      await snap("economicIndex");
      await page.getByText("เริ่มหัวข้อ 13.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader13");
      await button("เปลี่ยนธีม").click();
      await audit("reader13 alternate");
      await button("เปลี่ยนธีม").click();
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(12)
          .evaluate((p) => [p.value, p.max]),
        [1, 9],
      );
      for (let i = 116; i <= 124; i++) {
        await page.goto(base + "#lesson/" + i);
        await page
          .locator(".reader article .kicker")
          .filter({ hasText: "13." + (i - 115) + " ·" })
          .waitFor();
        await page.locator(".reader .metrics").first().waitFor();
        if (i === 116 || i === 121) {
          await page
            .locator(".reader article > details > summary")
            .nth(1)
            .click();
          await page.locator(".reader .metrics").nth(1).waitFor();
        }
        if (i === 124)
          assert.equal(
            await page.locator(".reader article > details").count(),
            5,
          );
        assert.equal(await page.locator(".reader .katex-error").count(), 0);
        await fit("chapter13 " + i);
      }
    }
    if (
      !sequencesOnly &&
      !unbalancedOnly &&
      !economicsOnly &&
      !estimationOnly &&
      !stabilityOnly
    ) {
      await page.goto(base + "#book/14");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 9);
      await snap("contingencyIndex");
      await page.getByText("เริ่มหัวข้อ 14.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader14");
      await button("เปลี่ยนธีม").click();
      await audit("reader14 alternate");
      await button("เปลี่ยนธีม").click();
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(13)
          .evaluate((p) => [p.value, p.max]),
        [1, 7],
      );
      for (let i = 125; i <= 131; i++) {
        await page.goto(base + "#lesson/" + i);
        await page
          .locator(".reader article .kicker")
          .filter({ hasText: "14." + (i - 124) + " ·" })
          .waitFor();
        await page.locator(".reader .metrics").first().waitFor();
        if (i === 127 || i === 129) {
          await page
            .locator(".reader article > details > summary")
            .nth(1)
            .click();
          await page.locator(".reader .metrics").nth(1).waitFor();
        }
        if (i === 131)
          assert.equal(
            await page.locator(".reader article > details").count(),
            5,
          );
        assert.equal(await page.locator(".reader .katex-error").count(), 0);
        await fit("chapter14 " + i);
      }
    }
    if (
      !sequencesOnly &&
      !unbalancedOnly &&
      !economicsOnly &&
      !contingencyOnly &&
      !stabilityOnly
    ) {
      await page.goto(base + "#book/15");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 9);
      await snap("estimationIndex");
      await page.getByText("เริ่มหัวข้อ 15.1").click();
      await page.locator(".reader .answer").nth(1).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader15");
      await button("เปลี่ยนธีม").click();
      await audit("reader15 alternate");
      await button("เปลี่ยนธีม").click();
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(14)
          .evaluate((p) => [p.value, p.max]),
        [1, 6],
      );
      for (let i = 132; i <= 137; i++) {
        await page.goto(base + "#lesson/" + i);
        await page
          .locator(".reader article .kicker")
          .filter({ hasText: "15." + (i - 131) + " ·" })
          .waitFor();
        await page.locator(".reader .metrics").first().waitFor();
        if (i >= 133 && i <= 135) {
          await page
            .locator(".reader article > details > summary")
            .nth(1)
            .click();
          await page.locator(".reader .metrics").nth(1).waitFor();
        }
        if (i === 137)
          assert.equal(
            await page.locator(".reader article > details").count(),
            5,
          );
        assert.equal(await page.locator(".reader .katex-error").count(), 0);
        await fit("chapter15 " + i);
      }
    }
    if (
      !sequencesOnly &&
      !unbalancedOnly &&
      !economicsOnly &&
      !contingencyOnly &&
      !estimationOnly
    ) {
      await page.goto(base + "#book/16");
      if (width <= 760) await page.locator(".chapter-index summary").click();
      await page.locator(".chapter-labs").waitFor();
      assert.equal(await page.locator(".chapter-labs a").count(), 13);
      await snap("stabilityIndex");
      await page.getByText("เริ่มหัวข้อ 16.1").click();
      await page.locator(".reader .answer").nth(0).click();
      await button("ทำเครื่องหมายว่าเรียนจบ").click();
      await page.reload();
      await page.locator(".reader .metrics").first().waitFor();
      assert.match(await page.locator(".reader article").innerText(), /ถูกต้อง/);
      await audit("reader16");
      await button("เปลี่ยนธีม").click();
      await audit("reader16 alternate");
      await button("เปลี่ยนธีม").click();
      await page.goto(base + "#save");
      await page.locator(".dashboard").waitFor();
      assert.deepEqual(
        await page
          .locator("progress")
          .nth(15)
          .evaluate((p) => [p.value, p.max]),
        [1, 12],
      );
      for (let i = 138; i <= 149; i++) {
        await page.goto(base + "#lesson/" + i);
        await page
          .locator(".reader article .kicker")
          .filter({ hasText: "16." + (i - 137) + " ·" })
          .waitFor();
        await page.locator(".reader .metrics").first().waitFor();
        if (i === 145) {
          await page
            .locator(".reader article > details > summary")
            .nth(1)
            .click();
          await page.locator(".reader .metrics").nth(1).waitFor();
        }
        if (i === 149)
          assert.equal(
            await page.locator(".reader article > details").count(),
            5,
          );
        assert.equal(await page.locator(".reader .katex-error").count(), 0);
        await fit("chapter16 " + i);
      }
    }
    await button("เปลี่ยนธีม").click();
    for (const id of [
      "wave",
      "power",
      "base",
      "phasor",
      "node",
      ...Object.keys(tx),
      "swing",
    ]) {
      if (sequencesOnly && !(id in sequenceTests)) continue;
      if (unbalancedOnly && !(id in unbalancedTests)) continue;
      if (economicsOnly && !(id in economicTests)) continue;
      if (contingencyOnly && !(id in contingencyTests)) continue;
      if (estimationOnly && !(id in estimationTests)) continue;
      if (stabilityOnly && !(id in stabilityTests) && id !== "swing") continue;
      await page.goto(base + "#lab/" + id);
      await page.waitForFunction(
        (n) => document.querySelector(".lab h1")?.textContent === n,
        {
          wave: "Three-Phase Waveform",
          power: "Complex Power",
          base: "Per-Unit Conversion",
          phasor: "Phasor & Impedance",
          node: "Node Equations",
          ...tx,
          swing: "Transient Stability",
        }[id],
      );
      await page.locator(".metrics").waitFor();
      await fit(id);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const clipped = await page
        .locator(".plot > svg text")
        .evaluateAll((labels) =>
          labels
            .filter(
              (t) =>
                t.getBBox().x < -0.1 ||
                t.getBBox().x + t.getBBox().width >
                  t.ownerSVGElement.viewBox.baseVal.width + 0.1,
            )
            .map((t) => t.textContent),
        );
      if (clipped.length) errors.push([width, id, "clipped", clipped]);
      if (width === 1440 && ["power", "phasor", "node", "angle"].includes(id))
        await snap(id);
      if (id === "power" && width === 1440) await audit(id);
      if (id in tx) {
        if (
          id in sm ||
          id in lines ||
          id in caps ||
          id in routeTests ||
          id in unbalancedTests ||
          id in economicTests ||
          id in contingencyTests ||
          id in estimationTests ||
          id in stabilityTests ||
          id in sequenceTests ||
          id in faultTests ||
          id in flowTests ||
          id in impedanceTests ||
          id in networkTests
        ) {
          await snap(id);
          if (width === 375 || width === 320)
            await page
              .locator(".terminal")
              .screenshot({ path: dir + "/" + id + "plot" + width + ".png" });
          await audit(id);
          const input = (i) => page.getByRole("spinbutton").nth(i);
          if (id === "strotor") {
            await input(3).fill("3");
            assert.match(await page.getByRole("alert").innerText(), /คู่/);
            await button("คืนค่า").click();
          }
          if (id === "stline") {
            await button("หลังตัด").click();
            assert.match(await page.locator(".terminal").innerText(), /OPEN/);
            await button("ก่อนฟอลต์").click();
          }
          if (id === "stzero")
            assert.match(
              await page.locator(".metrics").innerText(),
              /222\.1223/,
            );
          if (id === "stfault") {
            await input(3).fill("0.9");
            assert.match(
              await page.locator(".terminal").innerText(),
              /ไม่มีสมดุล/,
            );
            await button("คืนค่า").click();
          }
          if (id === "stnetwork") {
            await page.getByLabel("ตำแหน่งฟอลต์").selectOption("1");
            assert.match(await page.locator(".terminal").innerText(), /V5 = 0/);
            await button("คืนค่า").click();
          }
          if (id === "ststep") {
            await button("ถัดไป").click();
            assert.match(
              await page.locator(".ad-inspect").innerText(),
              /16\.57996/,
            );
            await input(0).fill("103");
            assert.match(await page.getByRole("alert").innerText(), /กึ่งกลาง/);
            await button("คืนค่า").click();
          }
          if (id === "stmulti")
            assert.match(
              await page.locator(".terminal").innerText(),
              /ข้ามมุมไม่เสถียร/,
            );
          if (id === "seac") {
            await button("ถัดไป").click();
            assert.match(
              await page.locator(".terminal").innerText(),
              /-0\.1495/,
            );
            await button("รอบสุดท้าย").click();
            assert.match(await page.locator(".terminal").innerText(), /รอบ 11/);
          }
          if (id === "sejac") {
            await page.getByRole("button", { name: /^H P2→3 .*V4/ }).click();
            assert.match(
              await page.locator(".terminal").innerText(),
              /ศูนย์ตามโครงสร้าง/,
            );
          }
          if (id === "sedc") {
            await page.getByLabel("ช่องที่ตัดออก").selectOption("3");
            assert.match(
              await page.getByRole("alert").innerText(),
              /อันดับไม่เต็ม/,
            );
            await button("คืนค่า").click();
          }
          if (id === "sebad")
            assert.match(
              await page.locator(".metrics").innerText(),
              /15\.1009/,
            );
          if (id === "segrid")
            assert.match(
              await page.locator(".terminal").innerText(),
              /ช่องต้องสงสัย P1→3/,
            );
          if (id === "ctout") {
            assert.match(
              await page.locator(".metrics").innerText(),
              /1\.379574/,
            );
            await page.getByLabel("ติดตามสาย").selectOption("3");
            assert.match(await page.locator(".terminal").innerText(), /ถูกปลด/);
          }
          if (id === "ctpair") {
            await page.getByLabel("ปลดสาย b").selectOption("3");
            assert.match(await page.getByRole("alert").innerText(), /ซ้ำ/);
            await page.getByLabel("ปลดสาย a").selectOption("2");
            await page.getByLabel("ปลดสาย b").selectOption("4");
            assert.match(
              await page.getByRole("alert").innerText(),
              /islanding.*3/,
            );
            assert.equal(await page.locator(".metrics").count(), 0);
          }
          if (id === "ctdc")
            assert.match(
              await page.locator(".metrics").innerText(),
              /115\.1223/,
            );
          if (id === "ctward") {
            await input(0).fill("2");
            assert.match(
              await page.locator(".terminal").innerText(),
              /18\.83615/,
            );
          }
          if (id === "ctlimit") {
            await input(1).fill("80");
            assert.match(
              await page.locator(".terminal").innerText(),
              /OVERLOAD/,
            );
          }
          if (id === "ctscan") {
            await input(3).fill("0.99");
            assert.match(
              await page.locator(".metrics").innerText(),
              /6\s*\/ 6/,
            );
          }
          if (id === "edplant") {
            assert.match(
              await page.locator(".metrics").innerText(),
              /181\.8182/,
            );
            await input(0).fill("1250");
            await input(2).fill("400");
            await page.getByRole("alert").waitFor();
          }
          if (id === "edagc" || id === "edlambda") {
            await button("เลื่อนหนึ่งขั้น").click();
            await button("สุดท้าย").click();
            assert.match(
              await page.locator(".terminal").innerText(),
              id === "edagc" ? /รอบ 20/ : /ผ่านเกณฑ์/,
            );
          }
          if (id === "edcommit") {
            assert.match(
              await page.locator(".terminal").innerText(),
              /360,945\.72/,
            );
            assert.match(
              await page.locator(".terminal").innerText(),
              /361,536\.00/,
            );
            await input(2).fill("250");
            await page.getByRole("alert").waitFor();
          }
          if (
            [
              "field",
              "generation",
              "park",
              "decrement",
              "seqbuild",
              "rlfault",
              "magnetic",
              "electric",
              "charging",
              "surge",
              "travel",
              "reflect",
            ].includes(id)
          ) {
            await button("เลื่อนหนึ่งขั้น").click();
            assert(
              Number(await page.getByLabel("เวลาแสดงผล").inputValue()) > 0,
            );
            await button("เล่น").click();
            await button("หยุด").click();
          }
          if (
            id in unbalancedTests &&
            ["ufslg", "ufll", "ufllg", "ufcompare"].includes(id)
          ) {
            assert.equal(await page.locator(".uf-pair .diagram").count(), 2);
          }
          if (id === "ufcompare") {
            const drawing = page.locator(".uf-pair .diagram").first();
            for (const [q, phrase] of [
              [1, "เฟส b ผ่าน Zf ไปเฟส c"],
              [2, "ร่วมผ่าน Zf ลงดิน"],
              [3, "สามเฟสผ่าน Zf"],
            ]) {
              await page
                .getByLabel("แผนภาพ", { exact: false })
                .filter({ has: page.locator("option") })
                .selectOption(String(q));
              assert(
                (await drawing.getAttribute("aria-label")).includes(phrase),
              );
            }
            await button("คืนค่า").click();
          }
          if (id === "ufslg") {
            assert.match(await page.locator(".metrics").innerText(), /0\.9313/);
            await input(1).fill("0.1");
            assert.doesNotMatch(
              await page.locator(".metrics").innerText(),
              /0\.9313/,
            );
            await button("คืนค่า").click();
          }
          if (id === "ufopen") {
            await page.getByLabel("สายที่เปิด").selectOption("1");
            assert.match(
              await page.locator(".terminal").innerText(),
              /สาย a ที่เหลือ/,
            );
            await page
              .getByLabel("หม้อแปลง", { exact: false })
              .filter({ has: page.locator("option") })
              .selectOption("1");
            assert.match(
              await page.locator(".terminal").innerText(),
              /0\.43293/,
            );
            await button("คืนค่า").click();
          }
          if (id === "ufline") {
            await page.getByLabel("นิวทรัล T2").selectOption("1");
            assert.match(
              await page.locator(".terminal").innerText(),
              /ทางกลับเหลือที่ T1/,
            );
            await button("คืนค่า").click();
          }
          if (id === "seqshift") {
            const panel = page.locator(".terminal");
            assert.match(await panel.innerText(), /116\.79/);
            await page.getByLabel("ทิศแปลง").selectOption("1");
            assert.match(await panel.innerText(), /13\.6°/);
            await button("คืนค่า").click();
          }
          if (id === "seqpower") {
            await input(0).fill("1");
            await page.getByRole("alert").waitFor();
            await button("คืนค่า").click();
          }
          if (id === "seqsplit") {
            await button("2 ลบ").click();
            assert.equal(
              await button("2 ลบ").getAttribute("aria-pressed"),
              "true",
            );
          }
          if (id === "seqgrid") {
            await page.getByLabel("บัสทดสอบ").selectOption("0");
            await page.getByLabel("นิวทรัล G").selectOption("1");
            await page
              .locator(".terminal")
              .getByText(/X ที่ k = เปิดวงจร/)
              .waitFor();
            await button("คืนค่า").click();
          }
          if (id === "lineend") {
            await page.getByLabel("ด้านไกล · CB1").selectOption("1");
            await page.locator(".terminal").getByText("แยกจุด P แล้ว").waitFor();
            await button("คืนค่า").click();
          }
          if (id === "zfault") {
            await input(1).fill("0.05");
            assert.match(
              await page.locator(".terminal").innerText(),
              /0.04533/,
            );
            await button("คืนค่า").click();
          }
          if (id === "scrating") {
            await input(0).fill("80");
            await page.getByRole("alert").waitFor();
            await button("คืนค่า").click();
          }
          if (id in flowTests) {
            const panel = page.locator(".terminal"),
              metrics = page.locator(".metrics");
            const inside = async (re) =>
              assert.match(await panel.innerText(), re);
            const change = async (label, option) =>
              page.getByLabel(label).selectOption({ value: String(option) });
            if (id === "pfbus") {
              await inside(/13 × 13/);
              await change("บัส 5", 0);
              await inside(/14 × 14/);
            }
            if (id === "gsflow") {
              await inside(/0.983564/);
              await button("ขั้นถัดไป").click();
              await inside(/ITERATION 1/);
              await button("การลู่เข้า").click();
              await page.locator(".plot").waitFor();
              await button("รอบสุดท้าย").click();
              await inside(/ITERATION 47/);
            }
            if (id === "pftwo") {
              await inside(/0.90306/);
              await input(0).fill("2");
              await page.getByRole("alert").waitFor();
              await inside(/ไม่มีรากแรงดันจริง/);
            }
            if (id === "nrflow") {
              await inside(/41.26871/);
              await change("กำหนดโหลด", 1);
              await button("ข้อมูลวงจร").click();
              await page
                .getByRole("spinbutton", { name: /P โหลดบัส 3/ })
                .fill("230");
              await inside(/ข้อมูลสาย/);
              assert.match(
                await panel.locator("table").first().innerText(),
                /2\.3/,
              );
              await change("กำหนดโหลด", 0);
              await change("ขีดจำกัด Q₄", 1);
              await button("จุดเปลี่ยน PV → PQ").click();
              await inside(/6 สมการ/);
              await button("รอบสุดท้าย").click();
              await inside(/0.9938/);
              await button("ค่าบัส").click();
              assert.match(await metrics.innerText(), /125/);
              await input(4).fill("145");
              await page.getByRole("alert").waitFor();
            }
            if (id === "pfstudy") {
              await button("การสูญเสีย").click();
              await inside(/295.56/);
              await change("ปลดสาย", 2);
              await inside(/แรงดันนอกช่วงที่บัส 3/);
              assert.match(await metrics.innerText(), /11.3364/);
            }
            if (id === "pftap") {
              await inside(/0.97607/);
              await button("Ybus").click();
              await inside(/j51.875/);
            }
            if (id === "pfshift") {
              await input(0).fill("1");
              await input(1).fill("3");
              await inside(/1.031047/);
            }
            if (id === "pffast") {
              await inside(/1.276841/);
              await panel.getByText("เทียบมุมและกำลังกับ DC").click();
              await inside(/36.68/);
            }
            if (id === "pfcompare") {
              await input(3).fill("4");
              assert.equal(await page.getByRole("alert").count(), 2);
              await inside(/NR/);
            }
            await fit(id + " interactive");
          }
          if (id in impedanceTests) {
            const panel = page.locator(".terminal"),
              metrics = page.locator(".metrics");
            const select = async (name, value) =>
              page.getByLabel(name).selectOption({ value: String(value) });
            if (id === "zbus") {
              await page.getByRole("button", { name: /^Z 1 4 =/ }).click();
              assert.match(await panel.innerText(), /Z14 = j0.63677/);
              await button("Ybus · ป้อนแรงดัน").click();
              assert.match(await panel.innerText(), /Y14 = j2.5/);
              await button("+ เพิ่มบัส").click();
              await page.getByRole("alert").waitFor();
              await button("+ เพิ่มสาขา").click();
              await metrics.waitFor();
            } else if (id === "thevenin") {
              assert.match(await metrics.innerText(), /0.220564/);
              await select("ถึงบัส j", 4);
              await page.getByRole("alert").waitFor();
              await select("ถึงบัส j", 3);
              await input(1).fill("0");
              assert.match(await panel.innerText(), /Vk − Vj = 0 pu/);
            } else if (id === "zmod") {
              await button("ขยาย").click();
              assert.match(await panel.innerText(), /−j4.3011/);
              for (const k of [0, 1, 3, 4]) {
                await select("วิธีแก้ไข", k);
                await metrics.waitFor();
              }
              assert.match(await panel.innerText(), /หักผลสาขา d/);
              await select("สาขาที่ปลด", 1);
              assert.match(await panel.innerText(), /หักผลสาขา a/);
              assert.equal(
                await page
                  .locator(".controlbox")
                  .getByRole("spinbutton")
                  .count(),
                0,
              );
              await select("วิธีแก้ไข", 3);
              await select("บัสเดิม k", 2);
              await page.getByRole("alert").waitFor();
              await select("บัสเดิม j", 0);
              await metrics.waitFor();
              assert.match(await panel.innerText(), /3 ↔ 1/);
            } else if (id === "zbuild") {
              await button("ขั้นก่อนหน้า").click();
              assert.match(await panel.innerText(), /ยังไม่ต่อสาขา/);
              for (let i = 0; i < 6; i++) await button("ขั้นถัดไป").click();
              assert.match(await panel.innerText(), /j0.67421/);
              assert.match(await panel.innerText(), /j0.7166/);
              await select("ลำดับสาขา", 1);
              assert.match(await panel.innerText(), /สาขา 4/);
            } else if (id === "zcolumn") {
              assert.match(await metrics.innerText(), /0.2625/);
              for (let i = 0; i < 7; i++) await button("ขั้นถัดไป").click();
              assert.match(await panel.innerText(), /z4 = j0.15/);
              await select("ดึงออก n", 0);
              assert.match(await metrics.innerText(), /5.15/);
            } else if (id === "zref") {
              await button("Z ใหม่").click();
              assert.match(await panel.innerText(), /CᵀZC/);
              await input(0).fill("0");
              assert.match(await panel.innerText(), /j0.15663/);
            } else if (id === "zmutual") {
              await button("ผูกขั้ว").click();
              assert.match(await panel.innerText(), /j0.2937/);
              await select("กรณีคู่ควบ", 3);
              assert.match(await panel.innerText(), /j0.7166/);
              await input(2).fill("0.25");
              await page.getByRole("alert").waitFor();
            } else if (id === "zcheck") {
              assert.match(await metrics.innerText(), /379.0803/);
              await input(4).fill("200");
              assert.match(await metrics.innerText(), /189.5402/);
            }
          }
          if (id in networkTests) {
            const panel = page.locator(".terminal"),
              metric = page.locator(".metrics");
            if (id === "ybus") {
              await page.getByRole("button", { name: /^Y 1 1 =/ }).click();
              assert.match(await panel.innerText(), /Y11 = −j14.5/);
              await button("ขั้นก่อนหน้า").click();
              await button("ขั้นถัดไป").click();
              await button("ปลดสาขา").click();
              assert.match(await panel.innerText(), /Y11 = −j6.5/);
              await button("คืนค่า").click();
              assert.match(await panel.innerText(), /Y12 = j8/);
              await button("ปลดสาขา").click();
              await button("ต่อสาขา").click();
              await button("+ เพิ่มบัส").click();
              await page
                .getByRole("alert")
                .filter({ hasText: "บัส 5" })
                .waitFor();
              await button("+ เพิ่มสาขา").click();
              await metric.waitFor();
              await button("ลบสาขา h").click();
              await button("ลบบัส 5").click();
              await metric.waitFor();
              await input(1).fill("0");
              await page.getByRole("alert").waitFor();
            } else if (id === "mutual") {
              await input(2).fill("0.25");
              await page.getByRole("alert").waitFor();
            } else if (id === "lattice") {
              await page.locator(".controlbox select").selectOption("1");
              assert.match(await panel.innerText(), /m–p/);
            } else if (id === "ymod") {
              await button("ใช้วงจรนี้เป็นฐาน").click();
              await button("ปลดสาขา").click();
              assert.match(await panel.innerText(), /เปลี่ยน 4 ช่อง/);
            } else if (id === "incidence") {
              await button("เลือกสาขา b").click();
              await button("กลับทิศอ้างอิง").click();
              await button("Ypr").click();
              assert.match(await panel.innerText(), /−j3.75/);
              await button("Ybus").click();
              assert.match(await panel.innerText(), /j11.75/);
            } else if (id === "gaussian") {
              for (let t = 0; t < 8; t++) await button("ขั้นถัดไป").click();
              assert.match(await panel.innerText(), /แทนกลับ · V1/);
            } else if (id === "kron") {
              assert.match(await panel.innerText(), /−j9.57792/);
              await panel.getByText(/ค่าแอดมิตแตนซ์สมมูล/).click();
              assert.match(await panel.innerText(), /3 ↔ 4/);
              assert.match(await panel.innerText(), /−j0.64935/);
              await panel.getByText(/ค่าแอดมิตแตนซ์สมมูล/).click();
              await button("บัส 1").click();
              assert.match(await panel.innerText(), /j2.98305/);
              await button("บัส 1").click();
              await button("บัส 2").click();
              await button("บัส 3").click();
              assert.match(await panel.innerText(), /กรณีทั่วไป/);
            } else if (id === "factors") {
              await button("V″ และ V′").click();
              assert.match(await panel.innerText(), /0.26434/);
              await input(0).fill("0.7");
              await metric.waitFor();
            } else if (id === "ordering") {
              await button("ขั้นก่อนหน้า").click();
              await button("ขั้นถัดไป").click();
              assert.match(await panel.innerText(), /สะสม 8 ช่อง/);
            } else if (id === "netcheck") {
              assert.match(await panel.innerText(), /0.000016/);
            }
          }
          if (id === "reflect") {
            await page.getByLabel("กำหนดเวลา (µs)").fill("425");
            assert.match(await page.locator(".terminal").innerText(), /90 V/);
            await page
              .getByLabel("ปลายรับ", { exact: false })
              .first()
              .selectOption("1");
            assert.match(await page.locator(".metrics").innerText(), /240/);
            await button("คืนค่า").click();
          }
          if (id === "longline")
            assert.match(
              await page.locator(".metrics").innerText(),
              /238.7584/,
            );
          if (id === "powercircle") {
            await button("มุมกำลังสูงสุด").click();
            assert.match(
              await page.locator(".metrics").innerText(),
              /229.5187/,
            );
            await button("คืนค่า").click();
          }
          if (id === "hvdc") {
            await input(2).fill("100");
            await input(3).fill("5");
            await page.getByRole("alert").waitFor();
            await button("คืนค่า").click();
          }
          if (id === "magnetic") {
            await page.getByLabel("กำหนดเวลา (ms)").fill("5");
            assert.match(
              await page.locator(".terminal").innerText(),
              /สนามเป็นศูนย์/,
            );
            await page.getByLabel("กำหนดเวลา (ms)").fill("10");
            assert.match(await page.locator(".terminal").innerText(), /ตามเข็ม/);
          }
          if (id === "electric") {
            await page.getByLabel("กำหนดเวลา (ms)").fill("10");
            assert.match(
              await page.locator(".terminal").innerText(),
              /สนามภายนอกชี้เข้า/,
            );
            await input(1).fill("5");
            assert.match(await page.locator(".terminal").innerText(), /ในโลหะ/);
          }
          if (id === "potential") {
            await input(2).fill("0.021");
            assert.match(await page.locator(".plot").textContent(), /x \(mm\)/);
            await input(1).fill("0.005");
            await page.getByRole("alert").waitFor();
          }
          if (id === "paircap") {
            assert.match(await page.locator(".metrics").innerText(), /5.0985/);
            await input(1).fill("12");
            assert.match(
              await page.locator(".terminal").innerText(),
              /รัศมีต่างกัน/,
            );
          }
          if (id === "eqcap") {
            assert.match(await page.locator(".metrics").innerText(), /14.9309/);
          }
          if (id === "caplayout") {
            assert.match(await page.locator(".metrics").innerText(), /45.4641/);
            await button("ช่วง 2").click();
            assert.match(
              await page.locator(".line-data").innerText(),
              /177.5544/,
            );
            await page.locator('.diagram rect[fill="transparent"]').click();
            assert(Math.abs(Number(await input(2).inputValue()) - 10) < 0.3);
            assert(Math.abs(Number(await input(3).inputValue()) - 6) < 0.3);
          }
          if (id === "earth") {
            await page.locator(".line-grid button").last().click();
            assert.match(
              await page.locator(".diagram").textContent(),
              /28.8444/,
            );
            assert.match(await page.locator(".metrics").innerText(), /1.4138/);
            const trace = page.locator(".diagram line").last();
            const from = Number(await trace.getAttribute("y1"));
            await input(4).fill("24");
            assert(Number(await trace.getAttribute("y1")) < from);
          }
          if (id === "capbundle") {
            assert.match(await page.locator(".metrics").innerText(), /11.7534/);
            await page.getByLabel("ตัวนำต่อเฟส").selectOption({ value: "3" });
            assert.match(
              await page.locator(".diagram").first().textContent(),
              /√2/,
            );
          }
          if (id === "duplex") {
            await button("c–a").click();
            assert.match(
              await page.locator(".line-data").innerText(),
              /18.9737/,
            );
            await page
              .getByLabel("ลำดับฝั่งขวาจากบนลงล่าง")
              .selectOption({ value: "1" });
            assert.doesNotMatch(
              await page.locator(".metrics").innerText(),
              /11.4042/,
            );
          }
          if (id === "charging") {
            await page.getByLabel("กำหนดเวลา (ms)").fill("5");
            assert.match(
              await page.locator(".terminal").innerText(),
              /iₐ = -58.997/,
            );
            assert.match(await page.locator(".metrics").innerText(), /-16.619/);
          }
          if (id === "outside" || id === "twowire") {
            await input(2).fill(id === "outside" ? "0.015" : "0.02");
            await page.getByRole("alert").waitFor();
          }
          if (id === "composite") {
            assert.equal(await page.locator(".line-grid button").count(), 6);
            await page.locator(".line-grid button").nth(4).click();
            assert.match(await page.locator(".diagram").textContent(), /15 m/);
            await page.getByLabel("จำนวนเส้น Y").selectOption({ value: "3" });
            assert.equal(await page.locator(".line-grid button").count(), 12);
          }
          if (id === "transpose") {
            await button("ช่วง 2").click();
            assert.match(
              await page.locator(".line-data").innerText(),
              /133.6922/,
            );
            await button("ช่วง 3").click();
            const capture = page.locator('.diagram rect[fill="transparent"]');
            await capture.click();
            assert(Math.abs(Number(await input(1).inputValue()) - 10) < 0.3);
            assert(Math.abs(Number(await input(2).inputValue()) - 6) < 0.3);
            await input(2).fill("0");
            await input(1).fill("0");
            await page.getByRole("alert").waitFor();
          }
          if (id === "lookup") {
            await input(0).fill("24.8");
            await page.getByLabel("ตัวนำ ACSR").selectOption("1");
            assert.match(await page.locator(".metrics").innerText(), /0.7886/);
          }
          if (id === "bundle") {
            for (const value of ["0", "1", "2", "3"])
              await page.getByLabel("ตัวนำต่อเฟส").selectOption(value);
            assert.match(
              await page.locator(".metrics").innerText(),
              /173.4498/,
            );
          }
          if (id === "series") {
            assert.match(
              await page.locator(".metrics").innerText(),
              /0.049024/,
            );
            await input(8).fill("200");
            assert.match(
              await page.locator(".metrics").innerText(),
              /0.098048/,
            );
          }
          if (id === "generation") {
            await page.getByLabel("กำหนดเวลา (ms)").fill("5");
            assert.match(
              await page.locator(".sm-data").innerText(),
              /λa = -0.2/,
            );
            assert.match(
              await page.locator(".sm-data").innerText(),
              /ea = 0 V/,
            );
          }
          if (id === "field") {
            await page.getByLabel("ลำดับเฟส").selectOption("1");
            assert.match(await page.locator(".metrics").innerText(), /-1500/);
            await input(1).fill("3");
            await page.getByRole("alert").waitFor();
          }
          if (id === "angle") {
            const result = await page.locator(".metrics").innerText();
            for (const v of ["0.75", "0.049038", "0.500962"])
              assert(result.includes(v));
          }
          if (id === "excitation" || id === "reactance") {
            if (id === "excitation") await input(3).fill("0.3");
            else await input(2).fill("30");
            await page.getByRole("alert").waitFor();
          }
          if (id === "capability") {
            await page.locator('.sm-cap rect[fill="transparent"]').click();
            // The pointer is placed at whole CSS pixels, then the plot snaps to 0.01 pu.
            const plot = await page
              .locator('.sm-cap rect[fill="transparent"]')
              .boundingBox();
            const tolerance = 1 / plot.width + 0.005;
            assert(
              Math.abs(Number(await input(0).inputValue()) - 0.5) <= tolerance,
            );
            assert(Math.abs(Number(await input(1).inputValue())) <= tolerance);
            await input(0).fill("0.8");
            await input(1).fill("0.55");
            assert.match(
              await page.locator(".sm-cap [role=status]").innerText(),
              /เกินขอบ · สนามโรเตอร์/,
            );
          }
          if (id === "decrement") {
            await page.getByLabel("กำหนดเวลา (s)").fill("0.04");
            assert.match(
              await page.locator(".terminal").innerText(),
              /2.67694 pu · i AC = 0 pu/,
            );
            await page.getByLabel("กำหนดเวลา (s)").fill("0.4");
            await page.getByRole("alert").waitFor();
            await page.getByLabel("ช่วงเวลา").selectOption("1");
            assert.equal(
              await page.getByLabel("เวลาแสดงผล").getAttribute("max"),
              "5",
            );
          }
          await button("คืนค่า").click();
        }
        if (["transformer", "vector", "flux", "tap", "equivalent"].includes(id))
          await snap(id);
        if (["transformer", "equivalent", "vector", "flux", "tap"].includes(id))
          await audit(id);
        if (id === "transformer") {
          await page.getByRole("spinbutton").nth(3).fill("0");
          assert.match(await page.locator(".terminal").innerText(), /เปิดวงจร/);
          await button("คืนค่า").click();
        }
        if (id === "flux") {
          await button("เลื่อนหนึ่งขั้น").click();
          await button("เล่น").click();
          await button("หยุด").click();
          await page.getByRole("spinbutton").nth(2).fill("2.5");
          await page.getByRole("alert").waitFor();
          await button("คืนค่า").click();
        }
        if (id === "ocsc") {
          await page.getByRole("spinbutton").nth(3).fill("160");
          await page.getByRole("alert").waitFor();
          await button("คืนค่า").click();
        }
        if (id === "vector") {
          await page.getByLabel("ลำดับเฟส").selectOption("1");
          assert.match(await page.locator(".metrics").innerText(), /-30/);
          await page.getByLabel("การต่อ H").selectOption("3");
          await button("คืนค่า").click();
        }
        const first = await page.locator(".metrics").innerText();
        await button("ปักผลเปรียบเทียบ").click();
        await button("ลองชุดที่ 2").click();
        await page.locator(".tx-compare table").waitFor();
        const other = await page.locator(".metrics").innerText();
        assert.notEqual(first, other);
        if (id === "tap") {
          assert.match(other, /0.13832/);
          await page.getByLabel("วิธีคำนวณ").selectOption("1");
          assert.notEqual(await page.locator(".metrics").innerText(), other);
        }
        if (width === 1440) {
          const download = page.waitForEvent("download");
          await button("CSV").click();
          const file = await download;
          assert.equal(file.suggestedFilename(), "gridlab-" + id + ".csv");
          const rows = (await readFile(await file.path(), "utf8"))
            .trim()
            .split(/\r?\n/)
            .map((row) => row.split(","));
          assert.equal(
            rows.length,
            {
              ufcompare: 102,
              ctmulti: 6,
              cttie: 10,
              ctout: 7,
              ctpair: 7,
              ctdc: 7,
              ctward: 8,
              strotor: 102,
              stbase: 3,
              stline: 182,
              stsync: 122,
              stzero: 182,
              stfault: 752,
              stnetwork: 10,
              stmulti: 502,
              ststep: 22,
              strk: 306,
              stmargin: 34,
              ststudy: 1002,
              sefit: 5,
              senoise: 1001,
              seuncert: 3001,
              sebad: 9,
              sedc: 6,
              seac: 6,
              sepolarity: 4,
              sejac: 197,
              segrid: 11,
              ctscan: 7,
              ctshift: 7,
              ctlimit: 26,
              edplant: 105,
              edcost: 107,
              edpenalty: 107,
              edlambda: 36,
              edagc: 22,
              edcommit: 7,
              edcompare: 4,
              seqbuild: 362,
              rlfault: 722,
              gsflow: 30,
              pftwo: 5,
              nrflow: 8,
              pffast: 19,
              pfcompare: 48,
              flux: 242,
              field: 362,
              park: 242,
              generation: 242,
              decrement: 482,
              magnetic: 242,
              electric: 242,
              charging: 242,
              surge: 242,
              travel: 242,
              reflect: 242,
              profile: 122,
              sil: 122,
            }[id] ?? 2,
          );
          if (id === "ufcompare") {
            const [r, s, l, g, p] = rows[1].slice(-5).map(Number);
            assert.equal(r, 0);
            assert(
              Math.abs(s - 3) < 1e-9 &&
                Math.abs(l - 2.5 * Math.sqrt(3)) < 1e-9 &&
                Math.abs(g - 4.460712856) < 1e-8 &&
                Math.abs(p - 5) < 1e-9,
            );
          }
          if (id === "seqbuild") {
            const [t, va, vb, vc] = rows[1].slice(-4).map(Number);
            assert.equal(t, 0);
            assert(Math.abs(va - 230 * Math.SQRT2) < 1e-9);
            assert(Math.abs(vb + 115 * Math.SQRT2) < 1e-9);
            assert(Math.abs(vc - vb) < 1e-9);
          }
          if (id === "electric") {
            const [t, E, D, q] = rows[121].slice(-4).map(Number);
            assert.equal(t, 10);
            assert(Math.abs(E * 8.85 - D) < 1e-10);
            assert(Math.abs(q + 100 * Math.SQRT2) < 1e-10);
          }
          if (id === "charging") {
            const [t, v, i, kV, A, p] = rows[61].slice(-6).map(Number);
            assert.equal(t, 5);
            assert(Math.abs(v) + Math.abs(kV) + Math.abs(p) < 1e-10);
            assert(Math.abs(i + 1) < 1e-10);
            assert(
              Math.abs(
                A +
                  ((Math.SQRT2 * 115000) / Math.sqrt(3)) * 100 * Math.PI * 1e-6,
              ) < 1e-10,
            );
          }
          if (id === "magnetic") {
            const [t, B, i, ix, H, link] = rows[121].slice(-6).map(Number);
            assert.equal(t, 10);
            assert(Math.abs(B + 2 * Math.SQRT2) < 1e-10);
            assert(Math.abs(i - ix) < 1e-10);
            assert(Math.abs(H * 2 * Math.PI * 0.01 - i) < 1e-10);
            assert(Math.abs(link - 0.05 * i) < 1e-10);
          }
          if (id === "decrement") {
            const at40 = rows[97].slice(-6).map(Number);
            assert(Math.abs(at40[0] - 0.04) < 1e-12);
            assert(
              Math.abs(
                at40[1] -
                  (0.5 + 1.5 * Math.exp(-0.04) + (1 / 0.15 - 2) * Math.exp(-2)),
              ) < 1e-10,
            );
            assert(Math.abs(at40[2]) < 1e-10);
          }
          for (const row of rows.slice(1)) {
            assert.equal(row.length, rows[0].length);
            assert(
              !row.some((value) =>
                ["", "Infinity", "NaN", "undefined"].includes(value),
              ),
            );
          }
          if (id === "flux") {
            const quarter = rows[61].slice(-4).map(Number);
            assert(Math.abs(quarter[0] - 10) < 1e-10);
            assert(Math.abs(quarter[1]) < 1e-10);
            assert(
              Math.abs(quarter[2] - (230 * Math.SQRT2) / (50 * Math.PI * 500)) <
                1e-10,
            );
            assert(Math.abs(quarter[3] - quarter[2] / 0.002) < 1e-10);
          }
        }
        await fit(id + " compare");
        await button("คืนค่า").click();
        assert.equal(await page.locator(".metrics").innerText(), first);
      } else if (["wave", "swing"].includes(id)) {
        await snap(id);
        await audit(id);
        await button("เลื่อนหนึ่งขั้น").click();
        await button("เล่น").click();
        await button("หยุด").click();
        if (id === "wave") {
          await page
            .getByLabel("ความถี่", { exact: false })
            .first()
            .selectOption("60");
          assert.match(await page.locator(".metrics").innerText(), /16.667/);
          const download = page.waitForEvent("download");
          await button("CSV").click();
          assert.match((await download).suggestedFilename(), /wave.csv/);
        } else {
          assert.match(await page.locator(".metrics").innerText(), /239.225/);
          await button("เริ่มฟอลต์ 0.5 s").click();
          await page.getByText("ฟอลต์สามเฟส", { exact: true }).waitFor();
          await button("ตัดฟอลต์ 0.65 s").click();
          await page.getByText("หลังตัดฟอลต์", { exact: true }).waitFor();
          await button("ปักรอบนี้เพื่อเปรียบเทียบ").click();
          await button("300 ms").click();
          await page.getByText("หลุดซิงโครไนซ์", { exact: true }).waitFor();
          await page.locator(".results .plot").last().scrollIntoViewIfNeeded();
          await snap("graphs");
          await button("คืนค่า").click();
          await page
            .getByText("เสถียรในการแกว่งครั้งแรก", { exact: true })
            .waitFor();
        }
      } else {
        if (id === "node") {
          await page.getByRole("spinbutton").nth(0).fill("0");
          await page.getByRole("spinbutton").nth(1).fill("0");
          await page.getByRole("alert").waitFor();
        }
        await button("ลองชุดที่ 2").click();
        await button("คืนค่า").click();
      }
    }
    if (width <= 760) {
      await button("เมนู").click();
      await page.locator("nav a").first().click();
      await page.locator(".heroart").waitFor();
    }
    console.log(width, "px flows complete");
    await ctx.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
