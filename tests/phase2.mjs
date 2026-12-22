import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const app = await preview({
  preview: { host: "127.0.0.1", port: 4185, open: false },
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
        viewport: { width, height: width === 1440 ? 970 : 850 },
        reducedMotion: "reduce",
        colorScheme: width === 375 ? "dark" : "light",
        hasTouch: width < 800,
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(7500);
      page.on("pageerror", (e) => issues.push(e.message));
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
        panel = page.locator(".sg-solver");
      const file = async (name) => {
        const down = page.waitForEvent("download");
        await button(name).click();
        return readFile(await (await down).path(), "utf8");
      };
      await page.goto(url + "#sandbox");
      await preset.selectOption("14");
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: "tmp/ui/ieee" + width + ".png" });
      const compare = page.locator(".sg-compare");
      assert.match(await compare.innerText(), /ตรงกับค่าอ้างอิง/);
      await compare.locator("summary").click();
      assert.equal(await compare.locator("tbody tr").count(), 14);
      await fit();
      await compare.locator("summary").click();
      await page.locator('.sg-grid [data-kind="bus"][data-id="9"]').click();
      assert.equal(await get("เลือกอุปกรณ์").inputValue(), "B9");
      assert.equal(await get("ชันต์ที่ 1 pu (Mvar)").inputValue(), "19");
      await button("คำนวณทีละขั้น").click();
      await panel.waitFor();
      assert.equal(
        (await file("บันทึก Ybus ทั้งเมทริกซ์")).trim().split("\n").length,
        197,
      );
      assert.match(await panel.innerText(), /0\.19 pu|\(0\.19\)/);
      await fit();
      await button("ขั้นถัดไป").click();
      assert.match(await panel.innerText(), /ผลต่าง =/);
      await button("รอบถัดไป").click();
      assert.equal(await get("เลือกรอบคำนวณ").inputValue(), "1");
      await button("ขั้นถัดไป").click();
      await get("แถว J").selectOption({ label: "Q9" });
      await get("คอลัมน์ J").selectOption({ label: "ΔV9/V9" });
      await panel.locator(".sg-full-j summary").click();
      assert.equal(await panel.locator(".sg-full-j tbody tr").count(), 22);
      await panel.locator(".sg-full-j summary").click();
      assert.match(await panel.innerText(), /Q9, ΔV9\/V9/);
      await page
        .locator(".sg-anchor")
        .evaluate((e) => e.scrollIntoView({ block: "start" }));
      await page.screenshot({ path: "tmp/ui/solver" + width + ".png" });
      await fit();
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
      const jac = await file("บันทึก J ทั้งเมทริกซ์");
      assert.equal(jac.trim().split("\n").length, 23);
      assert.equal((await file("CSV ทุกรอบ")).trim().split("\n").length, 71);
      await button("ขั้นถัดไป").click();
      assert.equal(await panel.locator("tbody tr").count(), 14);
      await button("ดูรอบสุดท้าย").click();
      assert.match(await panel.innerText(), /ผ่านเกณฑ์/);
      await fit();
      await get("ชันต์ที่ 1 pu (Mvar)").fill("0");
      assert.match(await compare.innerText(), /ปรับระบบแล้ว/);
      assert.equal(await get("เลือกรอบคำนวณ").inputValue(), "0");
      await button("ย้อนกลับ").click();
      assert.match(await compare.innerText(), /ตรงกับค่าอ้างอิง/);
      for (const [id, n, l] of [
        ["three", 3, 3],
        ["five", 5, 5],
        ["30", 30, 41],
        ["57", 57, 80],
        ["118", 118, 186],
      ]) {
        await preset.selectOption(id);
        if (id === "five" || id === "30")
          await page
            .locator(".sg-grid")
            .screenshot({ path: "tmp/ui/grid" + id + width + ".png" });
        assert.match(await compare.innerText(), /ตรงกับค่าอ้างอิง/);
        assert.equal(
          await page.locator('.sg-grid [data-kind="bus"]').count(),
          n,
        );
        assert.equal(
          await page
            .locator(
              '.sg-grid [data-kind="line"],.sg-grid [data-kind="transformer"]',
            )
            .count(),
          l,
        );
        await fit();
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: "tmp/ui/large" + width + ".png" });
      await button("3 · จาโคเบียน").click();
      assert.match(await panel.innerText(), /181 × 181/);
      assert.equal(
        await get("แถว J").locator('option:text-is("P69")').count(),
        0,
      );
      await get("แถว J").selectOption({ label: "P118" });
      await fit();
      const large = await file("บันทึก JSON");
      assert.equal(JSON.parse(large).slack, 69);
      await preset.selectOption("blank");
      assert.equal(await panel.count(), 0);
      await get("ไฟล์โครงข่าย").setInputFiles({
        name: "case.json",
        mimeType: "application/json",
        buffer: Buffer.from(large),
      });
      await compare.waitFor();
      await page.reload();
      await compare.waitFor();
      assert.match(await compare.innerText(), /ตรงกับค่าอ้างอิง/);
      await preset.selectOption("six");
      await button("คำนวณทีละขั้น").click();
      await get("กำลังไฟฟ้าจริง (MW)").fill("3000");
      assert.match(await panel.innerText(), /แสดงเฉพาะลำดับ/);
      assert.equal(await page.locator(".sg-stats").count(), 0);
      await get("เลือกอุปกรณ์").selectOption("T7");
      await page.getByRole("checkbox", { name: "ต่อใช้งาน", exact: true }).uncheck();
      assert.equal(await panel.count(), 0);
      assert.equal(await button("คำนวณทีละขั้น").isDisabled(), true);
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
