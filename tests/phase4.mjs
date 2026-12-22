import { chromium } from "playwright-core";
import { AxeBuilder } from "@axe-core/playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const app = await preview({
  preview: { host: "127.0.0.1", port: 4188, open: false },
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
      const offline = width === 768 || width === 320;
      const ctx = await browser.newContext({
        offline,
        viewport: { width, height: width === 1440 ? 980 : 850 },
        reducedMotion: "reduce",
        colorScheme: width === 375 ? "dark" : "light",
        hasTouch: width < 800,
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(6500);
      page.on("pageerror", (e) => {
        issues.push(e.message);
        console.log(e.message);
      });
      ctx.on("request", (r) => {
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
        panel = page.locator(".wb-compare");
      const file = async (name) => {
        const down = page.waitForEvent("download");
        await button(name).click();
        return readFile(await (await down).path(), "utf8");
      };
      const upload = async (data) =>
        get("ไฟล์โครงข่าย").setInputFiles({
          name: "book.json",
          mimeType: "application/json",
          buffer: Buffer.from(data),
        });
      const projects = async () => button("โครงงานและรายงาน").click();
      const fold = (text) =>
        page.locator(".wb-fold>summary").filter({ hasText: text }).click();
      const shot = async (key) =>
        page.screenshot({ path: "tmp/ui/" + key + width + ".png" });
      await page.goto(url + "#sandbox");
      await page.locator(".sg-stats").waitFor();
      await projects();
      await get("ชื่อโครงงาน").fill("ทดสอบระบบ 6 บัส");
      await get("ชื่อกรณีตั้งต้น").fill("โหลดปกติ");
      await get("บันทึกกรณีตั้งต้น").fill("ระบบเดิม 190 MW");
      await button("สร้างและบันทึกกรณีฐาน").click();
      await panel.waitFor();
      await page.evaluate(() => document.fonts.ready);
      await shot("book");
      await fit();
      await fold("ชื่อโครงงาน");
      await get("ผู้ทดลอง").fill("ผู้ทดสอบ GRIDLAB");
      await get("วัตถุประสงค์").fill("ทดลองเพิ่มโหลดและตรวจผลต่าง");
      await get("อภิปรายและสรุปผล").fill("เปรียบเทียบ 190 กับ 230 MW");
      await fold("ชื่อโครงงาน");
      await button("กลับไปทดลองบนผัง").click();
      await get("กำลังไฟฟ้าจริง (MW)").fill("120");
      await button("เทียบผังปัจจุบันกับ A").click();
      await get("ชื่อสถานการณ์ใหม่").fill("เพิ่มโหลด D5");
      await get("บันทึกสถานการณ์").fill("เพิ่มโหลด 40 MW");
      await button("เก็บผังปัจจุบันเป็น B").click();
      assert.equal(await get("กรณี B").inputValue(), "2");
      assert.match(await panel.innerText(), /230/);
      assert.match(await panel.innerText(), /0\.99/);
      await fit();
      await panel.evaluate((e) =>
        e.scrollIntoView({ block: "start", behavior: "instant" }),
      );
      await shot("compare");
      await button("สลับ A กับ B").click();
      assert.equal(await get("กรณี A").inputValue(), "2");
      await button("สลับ A กับ B").click();
      await button("ค่าที่เปลี่ยน (1)").click();
      assert.match(await panel.innerText(), /B5 · โหลด/);
      await button("สายและหม้อแปลง").click();
      await fit();
      await button("ภาพรวม").click();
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
      const archive = await file("ส่งออกโครงงาน JSON");
      assert.equal(JSON.parse(archive).cases.length, 2);
      const csv = await file("CSV เปรียบเทียบ");
      assert.match(csv, /เพิ่มโหลด D5/);
      assert.match(csv, /190,230,40/);
      await button("ตัวอย่างก่อนพิมพ์").click();
      await page
        .frameLocator("iframe")
        .getByText("เปรียบเทียบ 190 กับ 230 MW", { exact: true })
        .waitFor();
      await page.locator("iframe").evaluate((el) => {
        el.contentWindow.print = () => el.setAttribute("data-printed", "yes");
      });
      await button("พิมพ์ / บันทึก PDF").click();
      assert.equal(
        await page.locator("iframe").getAttribute("data-printed"),
        "yes",
      );
      const html = await file("รายงาน HTML");
      assert.match(html, /data:font\/woff2;base64,/);
      assert.doesNotMatch(html, /<script/i);
      const path = "tmp/ui/experiment-" + width + ".html";
      await writeFile(path, html);
      const doc = await ctx.newPage();
      await doc.goto(new URL("../" + path, import.meta.url).href);
      await doc.evaluate(() => document.fonts.ready);
      assert.equal(await doc.locator(".case").count(), 2);
      assert.match(await doc.locator("main").innerText(), /เพิ่มโหลด 40 MW/);
      await doc.screenshot({ path: "tmp/ui/paper" + width + ".png" });
      if (width === 1440 || width === 768) {
        const pdf = await doc.pdf({
          preferCSSPageSize: true,
          printBackground: true,
          path: "tmp/ui/experiment-" + width + ".pdf",
        });
        assert(pdf.length > 15000);
      }
      await doc.close();
      await button("ปิดตัวอย่าง").click();
      await fold("ทดลองจาก A");
      await button("ตรวจ N−1 ทุกสาขา").click();
      await button("T7 → B").waitFor();
      assert.equal((await file("CSV ผล N−1")).trim().split("\n").length, 8);
      await button("L4 → B").click();
      assert.equal(await get("กรณี B").inputValue(), "3");
      await get("โหลดเทียบกับ A (%)").fill("100");
      await get("สาขาที่ปลด").selectOption("T7");
      await button("ทดลองและบันทึกเป็น B").click();
      assert.match(await panel.innerText(), /แยกจากบัสอ้างอิง/);
      await fit();
      await get("กรณี B").selectOption("2");
      await button("ดูวิธีคำนวณ B").click();
      await page.locator(".sg-solver").waitFor();
      await page
        .locator(".sg-full-j summary")
        .filter({ hasText: "คำนวณ Zbus" })
        .click();
      await get("บัสฉีดกระแส Zbus").selectOption({ label: "B5" });
      assert.equal(
        (await file("บันทึก Zbus ทั้งเมทริกซ์")).trim().split("\n").length,
        26,
      );
      await page.reload();
      await projects();
      assert.equal(await get("กรณี B").inputValue(), "2");
      await upload(archive);
      await get("เลือกโครงงาน")
        .locator("option")
        .nth(1)
        .waitFor({ state: "attached" });
      assert.equal(await get("เลือกโครงงาน").inputValue(), "1");
      await upload('{"format":"GRIDLAB-workbook","version":7}');
      await page.locator(".sg-alert").first().waitFor();
      assert.equal(await get("เลือกโครงงาน").inputValue(), "1");
      await button("ปิดคำเตือนไฟล์").click();
      await fold("ชื่อโครงงาน");
      await button("ลบโครงงาน").click();
      await button("ยืนยันลบ").click();
      assert.equal(await get("เลือกโครงงาน").inputValue(), "0");
      await preset.selectOption("feeder");
      await projects();
      await button("โครงงานใหม่").click();
      await get("ชื่อโครงงาน").fill("การป้องกัน");
      await button("สร้างและบันทึกกรณีฐาน").click();
      await button("กลับไปทดลองบนผัง").click();
      await get("จำลองเบรกเกอร์ R1 ขัดข้อง").check();
      await projects();
      await button("เก็บผังปัจจุบันเป็น B").click();
      await button("ระบบป้องกัน").click();
      assert.match(await panel.innerText(), /0\.981894/);
      assert.match(await panel.innerText(), /B2, B3/);
      await fit();
      if (width === 768) {
        const demo = JSON.parse(archive);
        demo.name = "ผลของการเพิ่มโหลดและปลดสายส่งในระบบ 6 บัส";
        demo.author = "GRIDLAB";
        demo.objective =
          "ศึกษาว่าการเพิ่มโหลดที่บัส B5 และการปลดสายส่ง L4 ส่งผลต่อแรงดัน กำลังสูญเสีย และภาระของหม้อแปลง T1 อย่างไร";
        demo.conclusion =
          "เมื่อเพิ่มกำลังไฟฟ้าจริงที่ D5 จาก 80 เป็น 120 MW โดยคงกำลังรีแอกทีฟไว้ ภาระของ T1 เพิ่มจาก 75.27% เป็น 102.21% ของพิกัด เมื่อปลด L4 เพิ่มเติม แรงดันที่ B5 ลดจาก 0.98645 เป็น 0.97203 pu และกำลังสูญเสียรวมเพิ่มจาก 3.568 เป็น 4.821 MW จึงควรตรวจภาระของ T1 ตั้งแต่กรณีเพิ่มโหลด แม้ยังต่อสายส่งครบทุกเส้น";
        const third = structuredClone(demo.cases[1]);
        third.id = 3;
        third.name = "เพิ่มโหลดและปลด L4";
        third.note = "คงกำลังไฟฟ้าจริงของ D5 ไว้ที่ 120 MW แล้วปลด L4";
        third.grid.branches.find((e) => e.id === 4).on = false;
        demo.cases.push(third);
        demo.b = 3;
        await upload(JSON.stringify(demo));
        await page
          .getByRole("heading", { name: demo.name, exact: true })
          .waitFor();
        await get("รวมกรณีอื่นที่บันทึกไว้ด้วย").check();
        const out = await file("รายงาน HTML");
        await writeFile("tmp/ui/demo.html", out);
        await writeFile(
          "tmp/ui/demo.gridlab.json",
          await file("ส่งออกโครงงาน JSON"),
        );
        const paper = await ctx.newPage();
        await paper.goto(new URL("../tmp/ui/demo.html", import.meta.url).href);
        await paper.evaluate(() => document.fonts.ready);
        assert.equal(await paper.locator(".case").count(), 3);
        await paper.pdf({
          path: "tmp/ui/demo.pdf",
          preferCSSPageSize: true,
          printBackground: true,
        });
        await paper.close();
      }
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
