import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { chromium } from "playwright-core";

// Use only the exported homepage and mocked APIs. Never contact real marketplaces.
const root = resolve("ui/out");
const origin = "https://libergent.test";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [360, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: "reduce", serviceWorkers: "block" });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      const path = resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
      if (!path.startsWith(root + sep)) return route.abort();
      try {
        await access(path);
        await route.fulfill({ path });
      } catch {
        await route.fulfill({ status: 404 });
      }
    });
    try {
      await page.goto(origin);
      const input = page.getByRole("searchbox", { name: "Ce produs cauți?" });
      const submit = page.getByRole("search").getByRole("button", { name: /caută gratuit/i });
      for (const control of [input, submit]) {
        const box = await control.boundingBox();
        assert(box && box.y + box.height <= 800 && box.x >= 0 && box.x + box.width <= width, "Search control out of viewport");
      }
      const chips = page.getByRole("navigation", { name: "Căutări sugerate" }).getByRole("link");
      assert.equal(await chips.count(), 4);
      for (const chip of await chips.all()) {
        const target = new URL(await chip.getAttribute("href"), origin);
        assert.equal(target.pathname, "/search/");
        assert.equal(target.searchParams.get("q"), (await chip.innerText()).trim());
      }
      await page.getByRole("button", { name: "Ceasuri" }).click();
      await page.getByRole("heading", { name: "Rolex Submariner 124060" }).waitFor();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Horizontal overflow");
      await page.getByRole("button", { name: "Caută după fotografie" }).click();
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await input.fill("  masă din lemn  ");
      await submit.click();
      await page.waitForURL(url => url.pathname.startsWith("/search") && url.searchParams.get("q") === "masă din lemn");
      assert.deepEqual(errors, []);
      console.log("PASS homepage", width);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
