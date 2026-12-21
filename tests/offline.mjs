import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch(
  process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : { channel: "msedge" },
);
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1024, height: 800 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(7000);
  const issues = [];
  page.on("pageerror", (err) => issues.push(err.message));
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) issues.push(req.url());
  });
  const url = new URL("../GRIDLAB-Offline.html", import.meta.url).href;
  await page.goto(url);
  await page.getByText("เริ่มหัวข้อ 16.1").waitFor();
  const stLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(stLinks.length, 13);
  for (const [i, hash] of stLinks.entries()) {
    await page.goto(url + "#lesson/" + (138 + (i === 12 ? 7 : i)));
    const link = page.locator('.reader a[href="' + hash + '"]');
    await link.waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await link.click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + hash);
    assert.doesNotMatch(
      await page.locator(".metrics").innerText(),
      /Infinity|NaN/,
    );
    if (hash === "#lab/ststep") {
      const ready = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const csv = (await readFile(await (await ready).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(csv.length, 22);
      assert(Math.abs(+csv[2].split(",").at(-1) - 16.57996) < 1e-5);
    }
  }
  await page.goto(url + "#book/15");
  await page.getByText("เริ่มหัวข้อ 15.1").waitFor();
  const seLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(seLinks.length, 9);
  for (const [i, hash] of seLinks.entries()) {
    await page.goto(url + "#lesson/" + (132 + [0, 1, 2, 3, 4, 5, 1, 2, 3][i]));
    const link = page.locator('.reader a[href="' + hash + '"]');
    await link.waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await link.click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + hash);
    assert.doesNotMatch(
      await page.locator(".metrics").innerText(),
      /Infinity|NaN/,
    );
    if (hash === "#lab/seac") {
      const ready = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const csv = (await readFile(await (await ready).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(csv.length, 13);
      assert(Math.abs(+csv[2].split(",").at(-12) + 0.1495) < 1e-10);
    }
  }
  await page.goto(url + "#book/14");
  await page.getByText("เริ่มหัวข้อ 14.1").waitFor();
  const ctLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(ctLinks.length, 9);
  for (const [i, hash] of ctLinks.entries()) {
    await page.goto(url + "#lesson/" + (125 + [0, 1, 2, 3, 4, 5, 6, 2, 4][i]));
    const link = page.locator('.reader a[href="' + hash + '"]');
    await link.waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await link.click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + hash);
    assert.doesNotMatch(
      await page.locator(".metrics").innerText(),
      /Infinity|NaN/,
    );
    if (hash === "#lab/ctscan") {
      const ready = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const csv = (await readFile(await (await ready).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(csv.length, 7);
      assert.deepEqual(
        csv[1].split(",").slice(-11, -6).map(Number),
        [1, 4, 1, 2, 1],
      );
    }
  }
  await page.goto(url + "#book/13");
  await page.getByText("เริ่มหัวข้อ 13.1").waitFor();
  const economicLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(economicLinks.length, 11);
  for (const [i, hash] of economicLinks.entries()) {
    await page.goto(
      url + "#lesson/" + (116 + (i === 9 ? 0 : i === 10 ? 5 : i)),
    );
    const link = page.locator('.reader a[href="' + hash + '"]');
    await link.waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await link.click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + hash);
    assert.doesNotMatch(
      await page.locator(".metrics").innerText(),
      /Infinity|NaN/,
    );
    if (hash === "#lab/edcommit") {
      const ready = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const csv = (await readFile(await (await ready).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(csv.length, 7);
      assert.deepEqual(
        csv.slice(1).map((row) => Number(row.split(",").at(-8))),
        [9, 3, 1, 1, 3, 9],
      );
    }
  }
  await page.goto(url + "#book/12");
  await page.getByText("เริ่มหัวข้อ 12.1").waitFor();
  const unbalancedLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(unbalancedLinks.length, 8);
  for (let i = 0; i < 8; i++) {
    await page.goto(url + "#lesson/" + (109 + (i === 7 ? 4 : i)));
    const link = page.locator('.reader a[href="' + unbalancedLinks[i] + '"]');
    await link.waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await link.click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + unbalancedLinks[i]);
    assert.doesNotMatch(
      await page.locator(".lab .metrics").innerText(),
      /Infinity|NaN/,
    );
    if (i === 6) {
      const ready = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const rows = (await readFile(await (await ready).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(rows.length, 102);
      assert(
        Math.abs(+rows[51].split(",").at(-4) - 3 / Math.hypot(1.5, 0.5)) < 1e-9,
      );
    }
  }
  await page.goto(url + "#book/11");
  await page.getByText("เริ่มหัวข้อ 11.1").waitFor();
  const seqLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(seqLinks.length, 12);
  for (let i = 0; i < 12; i++) {
    await page.goto(url + "#lesson/" + (98 + (i === 11 ? 7 : i)));
    const link = page.locator('.reader a[href="' + seqLinks[i] + '"]');
    await link.waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await link.click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + seqLinks[i]);
    assert.doesNotMatch(
      await page.locator(".lab .metrics").innerText(),
      /Infinity|NaN/,
    );
    if (!i) {
      const ready = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const lines = (await readFile(await (await ready).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(lines.length, 362);
      const [ms, va] = lines[91].split(",").slice(-4).map(Number);
      assert(Math.abs(ms - 5) < 1e-10);
      const expected =
        -Math.SQRT2 *
        (25 * Math.sin(Math.PI / 3) - 55 * Math.sin((35 * Math.PI) / 180));
      assert(Math.abs(va - expected) < 1e-8);
    }
  }
  await page.goto(url + "#book/10");
  await page.getByText("เริ่มหัวข้อ 10.1").waitFor();
  const experiments = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(experiments.length, 8);
  for (let i = 0; i < 8; i++) {
    await page.goto(url + "#lesson/" + (92 + [0, 1, 2, 3, 4, 5, 3, 4][i]));
    await page.locator('.reader a[href="' + experiments[i] + '"]').waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await page.locator('.reader a[href="' + experiments[i] + '"]').click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + experiments[i]);
    assert.doesNotMatch(
      await page.locator(".lab .metrics").innerText(),
      /Infinity|NaN/,
    );
    if (i === 0) {
      const req = page.waitForEvent("download");
      await page.getByRole("button", { name: "CSV", exact: true }).click();
      const wave = (await readFile(await (await req).path(), "utf8"))
        .trim()
        .split(/\r?\n/);
      assert.equal(wave.length, 722);
      assert(
        Math.abs(Number(wave[121].split(",").at(-3)) - 81.11257595635) < 1e-8,
      );
    }
  }
  await page.goto(url + "#book/9");
  await page.getByText("เริ่มหัวข้อ 9.1").waitFor();
  const flowLinks = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(flowLinks.length, 9);
  for (let i = 0; i < 8; i++) {
    await page.goto(url + "#lesson/" + (84 + i));
    await page
      .locator(".reader .kicker")
      .filter({ hasText: "9." + (i + 1) + " ·" })
      .waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await page.locator('.reader a[href="' + flowLinks[i] + '"]').click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + flowLinks[i]);
    assert.doesNotMatch(
      await page.locator(".lab .metrics").innerText(),
      /Infinity|NaN/,
    );
  }
  await page.goto(url + "#lab/pfshift");
  await page.getByRole("button", { name: "ลองชุดที่ 2" }).click();
  assert.match(await page.locator(".terminal").innerText(), /1.031047/);
  await page.goto(url + "#lab/nrflow");
  await page.getByRole("button", { name: "ลองชุดที่ 2" }).click();
  await page.getByRole("button", { name: "จุดเปลี่ยน PV → PQ" }).click();
  assert.match(await page.locator(".terminal").innerText(), /6 สมการ/);
  const flowDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  const records = (await readFile(await (await flowDownload).path(), "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((x) => x.split(","));
  assert.equal(records.length, 8);
  assert(
    Math.abs(+records.at(-1)[records[0].indexOf("V4_pu")] - 0.9938358485) <
      1e-8,
  );
  await page.goto(url + "#book/8");
  await page.getByText("เริ่มหัวข้อ 8.1").waitFor();
  const links = await page
    .locator(".chapter-labs a")
    .evaluateAll((xs) => xs.map((x) => x.hash));
  assert.equal(links.length, 8);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 920 });
    assert.equal(
      await page
        .locator(".progress .row span")
        .first()
        .evaluate(
          (el) =>
            el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1,
        ),
      true,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page.setViewportSize({ width: 1024, height: 800 });
  for (let i = 0; i < 8; i++) {
    await page.goto(url + "#lesson/" + (76 + i));
    await page
      .locator(".reader .kicker")
      .filter({ hasText: "8." + (i + 1) + " ·" })
      .waitFor();
    await page.locator(".reader .metrics").first().waitFor();
    assert.equal(await page.locator(".katex-error").count(), 0);
    await page.locator('.reader a[href="' + links[i] + '"]').click();
    await page.locator(".lab .metrics").waitFor();
    assert.equal(page.url(), url + links[i]);
    const results = page.locator(".lab .metrics");
    assert.doesNotMatch(await results.innerText(), /Infinity|NaN/);
  }
  await page.goto(url + links[2]);
  await page.getByLabel("วิธีแก้ไข").selectOption("4");
  await page.getByLabel("สาขาที่ปลด").selectOption("1");
  await page
    .locator(".terminal")
    .getByText(/หักผลสาขา a/)
    .waitFor();
  await page.getByRole("button", { name: "ปักผลเปรียบเทียบ" }).click();
  await page.getByLabel("สาขาที่ปลด").selectOption("4");
  await page
    .locator(".terminal")
    .getByText(/หักผลสาขา g/)
    .waitFor();
  const pinned = await page.locator(".tx-compare small").innerText();
  assert.match(pinned, /สาขาที่ปลด a · 3–0/);
  assert.doesNotMatch(pinned, /สาขาใหม่|บัสเดิม/);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  const [head, row] = (await readFile(await (await download).path(), "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(","));
  assert.equal(head.length, row.length);
  assert.deepEqual(head.slice(0, 2), ["วิธีแก้ไข", "สาขาที่ปลด"]);
  assert.equal(row[1], "g · 4–0");
  assert.doesNotMatch(head.join(","), /สาขาใหม่|บัสเดิม/);
  assert(
    Math.abs(Number(row[head.indexOf("Z_4_4_im")]) - 1.58522727272727) < 1e-11,
  );
  await page.getByLabel("วิธีแก้ไข").selectOption({ value: "3" });
  await page.getByLabel("บัสเดิม k").selectOption({ label: "3" });
  assert.equal(await page.getByLabel("บัสเดิม j").inputValue(), "2");
  await page
    .getByRole("alert")
    .filter({ hasText: /เลือกบัสคนละหมายเลข/ })
    .waitFor();
  await page.getByLabel("บัสเดิม j").selectOption({ label: "1" });
  await page.locator(".terminal").getByText("3 ↔ 1", { exact: true }).waitFor();
  await page.goto(url + links[3]);
  await page.getByRole("heading", { name: "Zbus Builder" }).waitFor();
  for (let i = 1; i < 6; i++)
    await page.getByRole("button", { name: "ขั้นถัดไป" }).click();
  await page
    .locator(".terminal")
    .getByText("j0.7166", { exact: true })
    .first()
    .waitFor();
  await page.goto(url + links[6]);
  await page.getByLabel("กรณีคู่ควบ").selectOption("3");
  await page
    .locator(".terminal")
    .getByText("j0.7166", { exact: true })
    .first()
    .waitFor();
  await page.goto(url + "#lab/kron");
  await page.getByRole("button", { name: "บัส 1", exact: true }).click();
  await page
    .locator(".terminal")
    .getByText("j2.98305", { exact: true })
    .first()
    .waitFor();
  await page.goto(url + "#lab/swing");
  await page
    .locator(".metrics")
    .getByText(/239\.225/)
    .first()
    .waitFor();
  assert.deepEqual(issues, []);
  console.log(
    "Offline OK. Chapters 8–16, 74 readings and 87 labs, Kron and SMIB worker, no HTTP requests.",
  );
} finally {
  await browser.close();
}
