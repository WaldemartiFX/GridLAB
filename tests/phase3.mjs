import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const app = await preview({
  preview: { host: "127.0.0.1", port: 4186, open: false },
});
const issues = [];
try {
  const browser = await chromium.launch(
    process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: "msedge" },
  );
  try {
    await mkdir("tmp/ui", { recursive: true });
    for (const width of [1440, 375, 768, 320]) {
      const offline = [768, 320].includes(width);
      const ctx = await browser.newContext({
        offline,
        viewport: { width, height: width === 1440 ? 980 : 850 },
        reducedMotion: "reduce",
        colorScheme: width === 375 ? "dark" : "light",
        hasTouch: width < 800,
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(8500);
      page.on("pageerror", (e) => {
        issues.push(e.message);
        console.log(e.message);
      });
      page.on("request", (r) => {
        if (offline && /^https?:/.test(r.url())) issues.push(r.url());
      });
      const url = offline
        ? new URL("../GRIDLAB-Offline.html", import.meta.url).href
        : app.resolvedUrls.local[0];
      const get = (label) => page.getByLabel(label, { exact: true }),
        button = (name) => page.getByRole("button", { name, exact: true });
      const fit = async () =>
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          width + " overflow",
        );
      const preset = get("เริ่มโครงข่าย"),
        panel = page.locator(".fp-lab");
      const file = async (name) => {
        const down = page.waitForEvent("download");
        await button(name).click();
        return readFile(await (await down).path(), "utf8");
      };
      const pick = (kind, id) =>
        panel
          .locator('[data-kind="' + kind + '"][data-id="' + id + '"]')
          .locator("text")
          .first()
          .click();
      await page.goto(url + "#sandbox");
      await button("ฟอลต์และรีเลย์").click();
      await panel.waitFor();
      const totals = page.locator(".fp-totals");
      await totals.waitFor();
      await button("ระบบฝึกรีเลย์ 3 บัส").click();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: "tmp/ui/fault" + width + ".png" });
      await page
        .locator(".fp-curves")
        .screenshot({ path: "tmp/ui/tcc" + width + ".png" });
      await fit();
      assert.match(await totals.innerText(), /0\.5296/);
      if (width === 1440 || width === 375) {
        const report = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        for (const v of report.violations)
          issues.push([
            width,
            v.id,
            v.nodes[0].target,
            v.nodes[0].failureSummary,
          ]);
      }
      await button("เหตุการณ์ก่อนหน้า").click();
      assert.match(await page.locator(".fp-event").innerText(), /ก่อนเริ่ม/);
      await button("เหตุการณ์ถัดไป").click();
      await button("ดูผลสุดท้าย").click();
      assert.match(await page.locator(".fp-status").innerText(), /เปิดแล้ว/);
      await page
        .locator(".fp-grid")
        .screenshot({ path: "tmp/ui/isolated" + width + ".png" });
      await get("จำลองเบรกเกอร์ R1 ขัดข้อง").check();
      assert.match(await totals.innerText(), /1\.5115/);
      assert.equal(await page.locator(".fp-events button").count(), 6);
      const rows = await file("CSV เหตุการณ์");
      assert.equal(rows.trim().split("\n").length, 7);
      assert.match(rows, /fail,/);
      await get("จำลองเบรกเกอร์ R1 ขัดข้อง").uncheck();
      const main = page
        .locator(".fp-pair")
        .first()
        .locator(".fp-config")
        .first();
      await main.getByLabel("ตัดทันที (pu)", { exact: true }).fill("2");
      assert.match(await totals.innerText(), /0\.06 s/);
      await button("ย้อนกลับ").click();
      assert.match(await totals.innerText(), /0\.5296/);
      await pick("bus", 2);
      assert.equal(await get("ตำแหน่งฟอลต์").inputValue(), "B2");
      await pick("line", 2);
      assert.equal(await get("ตำแหน่งฟอลต์").inputValue(), "L2");
      await get("ระยะจากต้นสาย (%)").fill("35");
      await get("ความต้านทาน Rf (pu)").fill("0.1");
      for (const kind of ["SLG", "LL", "LLG", "3Φ"]) {
        await get("ชนิดฟอลต์").selectOption(kind);
        await totals.waitFor();
        await fit();
      }
      await panel.locator(".fp-phase summary").click();
      await get("ดูแรงดันที่บัส").selectOption("2");
      await fit();
      await get("กราฟ R2").selectOption("EI");
      await get("กระแสที่วัด R2").selectOption("ground");
      assert.match(await page.locator(".fp-grade").innerText(), /ประเมินไม่ได้/);
      await get("กระแสทดสอบ (pu)").fill("4");
      await button("จุดวัด R2").click();
      await pick("gen", 1);
      assert.equal(await get("จุดวัด R2").inputValue(), "G1");
      const config = await file("บันทึก JSON");
      assert.equal(JSON.parse(config).protection.percent, 35);
      await preset.selectOption("blank");
      await get("ไฟล์โครงข่าย").setInputFiles({
        name: "case.json",
        mimeType: "application/json",
        buffer: Buffer.from(config),
      });
      await panel.waitFor();
      assert.equal(await get("ตำแหน่งฟอลต์").inputValue(), "L2");
      await page.reload();
      await panel.waitFor();
      assert.equal(await get("กราฟ R2").inputValue(), "EI");
      await button("เล่นลำดับ").click();
      if (width === 1440)
        await page
          .locator(".fp-event")
          .getByText(/เกิดฟอลต์/)
          .waitFor();
      await button("หยุดลำดับ").click();
      await button("คำนวณทีละขั้น").click();
      await page.locator(".sg-solver").waitFor();
      await button("ฟอลต์และรีเลย์").click();
      await preset.selectOption("four");
      assert.match(await totals.innerText(), /ยังไม่แยก/);
      await preset.selectOption("14");
      await totals.waitFor();
      assert.doesNotMatch(await panel.locator(".fp-live").innerText(), /kA/);
      await get("ชนิดฟอลต์").selectOption("SLG");
      await fit();
      await preset.selectOption("118");
      await totals.waitFor();
      await button("ดูผลสุดท้าย").click();
      await fit();
      await button("ผังและกำลังไฟฟ้า").click();
      await page.locator(".sg-stats").waitFor();
      await ctx.close();
      console.log(width, offline ? "offline" : "web", "passed");
    }
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
} finally {
  app.httpServer.close();
}
