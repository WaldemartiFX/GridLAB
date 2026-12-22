import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { preview } from "vite";
const server = await preview({
  build: { outDir: process.env.SANDBOX_DIST || "dist" },
  preview: { host: "127.0.0.1", port: 4183, open: false },
});
let browser;
const issues = [];
try {
  await mkdir("tmp/ui", { recursive: true });
  browser = await chromium.launch(
    process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: "msedge" },
  );
  for (const width of [1440, 375, 768, 320, 1101, 1024, 890, 761]) {
    const offline = width === 768 || width === 320;
    const ctx = await browser.newContext({
      offline,
      hasTouch: width === 375,
      viewport: { width, height: 1024 },
      reducedMotion: width === 375 ? "reduce" : "no-preference",
      colorScheme: width === 375 || width === 1024 ? "dark" : "light",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5500);
    page.on("pageerror", (e) => issues.push(e.message));
    page.on("request", (r) => {
      if (offline && /^https?:/.test(r.url())) issues.push(r.url());
    });
    const url = offline
      ? new URL("../GRIDLAB-Offline.html", import.meta.url).href
      : server.resolvedUrls.local[0];
    await page.goto(
      url + "#" + (width === 768 || width === 375 ? "book/16" : "sandbox"),
    );
    if (width === 768 || width === 375) {
      if (width === 375)
        await page.getByRole("button", { name: "เมนู", exact: true }).click();
      await page.getByRole("link", { name: "Sandbox", exact: true }).click();
      assert.equal(page.url(), url + "#sandbox");
    }
    const button = (name) => page.getByRole("button", { name, exact: true });
    const get = (name) => page.getByLabel(name, { exact: true });
    const totals = page.locator(".sg-stats");
    const grid = page.locator(".sg-grid");
    const preset = page.getByLabel("เริ่มโครงข่าย");
    const fit = async () =>
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " horizontal overflow",
      );
    await totals.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "tmp/ui/sandbox" + width + ".png" });
    await fit();
    assert.match(await totals.innerText(), /192\.57/);
    if (width === 1440 || width === 375) {
      const report = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of report.violations)
        issues.push([
          width,
          v.id,
          v.nodes.map((n) => n.target),
          v.nodes[0].failureSummary,
        ]);
    }
    if ([1440, 375, 768, 320].includes(width)) {
      const item = (kind, id) =>
        grid.locator('[data-kind="' + kind + '"][data-id="' + id + '"]');
      const inspect = get("เลือกอุปกรณ์");
      const mode = (t) =>
        page
          .locator(".sg-palette")
          .getByRole("button", { name: t, exact: true })
          .click();
      const bus = (i) => item("bus", i).locator("text").first();
      const state = page.locator(".sg-state");
      if (width === 375) {
        await bus(4).tap();
        assert.equal(await inspect.inputValue(), "B4");
        await item("load", 5).locator("circle").tap();
        assert.equal(await inspect.inputValue(), "D5");
      }
      assert.equal(await grid.locator(".sg-flow").count(), 7);
      const train = grid.locator(".sg-train").first();
      const paused = async () =>
        train.evaluate((el) => getComputedStyle(el).animationPlayState);
      if (width === 375) {
        assert.equal(await paused(), "paused");
        await button("เล่นภาพเคลื่อนไหว").click();
      }
      assert.equal(await paused(), "running");
      if (width === 1440) {
        await item("load", 5).locator("circle").dragTo(bus(2));
        assert.equal(await inspect.inputValue(), "D2");
        assert.equal(await item("load", 5).count(), 0);
        await button("ย้อนกลับ").click();
        await item("load", 5).locator("circle").click();
        assert.equal(await inspect.inputValue(), "D5");
      }
      await page.locator(".sg-location select").selectOption("2");
      assert.equal(await inspect.inputValue(), "D2");
      await page.locator(".sg-location select").selectOption("5");
      assert.equal(await inspect.inputValue(), "D5");
      assert.match(await totals.innerText(), /192\.57/);
      await button("หยุดภาพเคลื่อนไหว").click();
      assert.equal(await paused(), "paused");
      const oldSpeed = await train.evaluate((el) =>
        parseFloat(getComputedStyle(el).animationDuration),
      );
      await get("ความเร็วภาพเคลื่อนไหว").selectOption("2");
      await button("เล่นภาพเคลื่อนไหว").click();
      const newSpeed = await train.evaluate((el) =>
        parseFloat(getComputedStyle(el).animationDuration),
      );
      assert(Math.abs(2 * newSpeed - oldSpeed) < 0.00001);
      assert.match(await totals.innerText(), /192\.57/);
      await button("ขยายแผนภาพ").click();
      assert.equal(await grid.evaluate((el) => el.style.width), "125%");
      await button("แสดงทั้งระบบ").click();
      assert.equal(await grid.evaluate((el) => el.style.width), "100%");
      await button("โหลดสาย %").click();
      assert.match(await item("line", 2).textContent(), /%/);
      await button("MW").click();
      await get("กำลังไฟฟ้าจริง (MW)").fill("120");
      assert.match(await totals.innerText(), /230/);
      await inspect.selectOption("L4");
      await page.locator(".sg-check input").uncheck();
      await page.locator(".sg-alert").waitFor();
      assert.match(await page.locator(".sg-alert").innerText(), /T1/);
      assert.equal(await item("line", 4).locator(".sg-flow").count(), 0);
      await inspect.selectOption("T1");
      await page.locator(".sg-check input").uncheck();
      assert.match(await state.innerText(), /แยกจากบัส/);
      assert.equal(await totals.count(), 0);
      assert.equal(await grid.locator(".sg-flow").count(), 0);
      await button("ย้อนกลับ").click();
      await totals.waitFor();
      await button("ทำซ้ำ").click();
      assert.match(await state.innerText(), /แยกจากบัส/);
      await button("ย้อนกลับ").click();
      await page.reload();
      await totals.waitFor();
      assert.match(await totals.innerText(), /230/);
      const saved = page.waitForEvent("download");
      await button("บันทึก JSON").click();
      const data = await readFile(await (await saved).path());
      const project = JSON.parse(data.toString());
      assert.equal(project.branches[3].on, false);
      assert.equal(project.buses[4].load.mw, 120);
      await preset.selectOption("four");
      assert.match(await totals.innerText(), /504\.81/);
      await page
        .locator(".sg-panel")
        .screenshot({ path: "tmp/ui/sandboxFour" + width + ".png" });
      await page
        .locator(".sg-report")
        .getByRole("button", { name: "สาขา", exact: true })
        .click();
      const download = page.waitForEvent("download");
      await button("CSV").click();
      const rows = (await readFile(await (await download).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(rows.length, 5);
      assert(Math.abs(+rows[1].split(",")[3] - 38.691532) < 1e-5);
      const load = (buffer) =>
        page.locator("input[type=file]").setInputFiles({
          name: "sample.json",
          mimeType: "application/json",
          buffer,
        });
      await load(Buffer.from('{"version":2}'));
      await page.getByText(/ต้องใช้ไฟล์โครงข่าย/).waitFor();
      assert.match(await totals.innerText(), /504\.81/);
      await load(data);
      await page.locator(".sg-alert").waitFor();
      assert.match(await totals.innerText(), /230/);
      await preset.selectOption("blank");
      assert.equal(await totals.count(), 0);
      const auto = async () => button("วางอัตโนมัติ").click();
      await auto();
      await mode("บัส");
      await auto();
      await mode("เครื่องกำเนิด");
      await bus(1).click();
      await mode("โหลด");
      await bus(2).click();
      await mode("สายส่ง");
      await bus(1).click();
      await bus(2).click();
      await totals.waitFor();
      assert.match(await totals.innerText(), /50/);
      await fit();
      await get("พิกัด (MVA)").fill("20");
      assert.match(await page.locator(".sg-alert").innerText(), /เกินพิกัด/);
      await button("ลบสายส่ง L1").click();
      await mode("หม้อแปลง");
      await get("บัสต้นทาง").selectOption("2");
      await get("บัสปลายทาง").selectOption("1");
      await totals.waitFor();
      await get("แท็ปด้านต้นทาง (pu)").fill("0.98");
      const before = await totals.innerText();
      await bus(1).click();
      assert.equal(await inspect.inputValue(), "B1");
      await item("bus", 1).press("ArrowRight");
      assert.equal(await totals.innerText(), before);
      if (width === 1440) {
        const box = await grid.boundingBox();
        const bus1 = await bus(1).boundingBox();
        const pos = await item("bus", 1).evaluate((el) =>
          el.parentElement.getAttribute("transform"),
        );
        await page.mouse.move(bus1.x + 2, bus1.y + 4);
        await page.mouse.down();
        await page.mouse.move(bus1.x + 26, bus1.y + 102, { steps: 8 });
        await page.mouse.up();
        assert.notEqual(
          await item("bus", 1).evaluate((el) =>
            el.parentElement.getAttribute("transform"),
          ),
          pos,
        );
        assert.equal(await totals.innerText(), before);
        await page
          .locator(".sg-palette")
          .getByRole("button", { name: "บัส", exact: true })
          .dragTo(grid, {
            targetPosition: { x: box.width * 0.7, y: box.height * 0.55 },
          });
        await bus(3).waitFor();
        await mode("สายส่ง");
        await bus(3).click();
        await bus(2).click();
        await totals.waitFor();
        await inspect.selectOption("B3");
        await button("ลบบัส B3").click();
        assert.equal(await item("line", 2).count(), 0);
      }
      await preset.selectOption("six");
      await inspect.selectOption("G3");
      await page.locator(".sg-check input").check();
      await get("Q สูงสุด (Mvar)").fill("20");
      assert.match(await page.locator(".sg-alert").innerText(), /PV เป็น PQ/);
      await fit();
    }
    await ctx.close();
    console.log(width, offline ? "offline" : "web", "OK");
  }
  assert.deepEqual(issues, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
