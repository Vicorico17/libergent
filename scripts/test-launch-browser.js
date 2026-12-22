import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { resolve, sep } from "node:path";
import { existsSync } from "node:fs";

const root = resolve("ui/out");
const origin = "http://127.0.0.1:39117";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 750 }, serviceWorkers: "block" });
    page.setDefaultTimeout(4500);
    let fail = false, searches = 0;
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => {
      const { origin: host, pathname: p } = new URL(route.request().url());
      if (host !== origin) return route.abort();
      const outage = () => route.fulfill({ status: 503, contentType: "text/html", body: "<h1>1102</h1>" });
      if (p === "/api/selling/config") return fail ? outage() : route.fulfill({ json: { available: false, olx: false, okazii: false } });
      if (p === "/api/sources") return route.fulfill({ json: { sources: [{ domain: "example.test", tier: "free", categories: [],
        productionValidation: [{ checkedAt: "2020-09-28", accepted: 1, ok: true }] }] } });
      if (p === "/api/search/free") {
        if (++searches !== 2) return outage();
        return route.fulfill({ json: { results: [
          { site: "olx.ro", ok: true, items: [{ title: "iPhone 13 1300", price: 1300, priceRon: 1300, currency: "RON", condition: "used", url: "https://example.test/offer" }] },
          { site: "publi24.ro", ok: false, error: "timeout" }
        ], summary: { searchedAt: new Date().toISOString() } } });
      }
      if (p.startsWith("/api/")) {
        if (/checkout|portal|publish|contact/.test(p)) errors.push(p);
        return route.fulfill({ json: {} });
      }
      const file = resolve(root, "." + p + (p.endsWith("/") ? "index.html" : ""));
      return file.startsWith(root + sep) && existsSync(file) ? route.fulfill({ path: file }) : route.abort();
    });
    const button = name => page.getByRole("button", { name }).first();
    const seen = pattern => page.getByText(pattern).first().waitFor();
    try {
      await page.goto(origin + "/vinde/");
      await seen(/Continui manual pe fiecare platformă/);
      fail = true;
      await page.reload();
      await seen(/Nu am putut verifica publicarea directă/);
      console.log(width, "seller OK");
      await page.goto(origin + "/discovery/");
      await seen(/Verificare veche/);
      console.log(width, "historical OK");
      await page.goto(origin + "/search/?q=iphone%2013");
      await page.getByRole("alert").filter({ hasText: /Serviciul de căutare/ }).waitFor();
      await button(/Reîncearcă această căutare/).click();
      await seen(/Rezultate parțiale/);
      await seen(/Verifică separat starea și autenticitatea/);
      await button(/Verifică oferte noi/).click();
      await seen(/Actualizarea nu a reușit/);
      await seen(/Rezultate parțiale/);
      await seen(/iPhone 13 1300/);
      assert.equal(searches, 3);
      assert.deepEqual(errors, []);
      console.log(width, "recovery OK");
    } catch (e) {
      console.error(errors, (await page.locator("body").innerText()).slice(0, 650));
      throw e;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
