import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { resolve, sep } from "node:path";
import { existsSync } from "node:fs";

// Serve the static export entirely through Playwright, including mocked APIs.
// No account credentials, network requests or real listing URLs are needed.
const root = resolve("ui/out");
assert(existsSync(resolve(root, "search/index.html")), "Build the UI before testing");
const origin = "https://libergent.test";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [360, 390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, serviceWorkers: "block" });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    let searches = 0;
    const pending = Promise.withResolvers();
    let contacts = 0;
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (/whatsapp|marketplace\/contact/.test(url.pathname)) contacts++;
      if (url.pathname === "/api/search/free") {
        searches++;
        if (searches === 1) await pending.promise;
        const items = [1800, 1300].map(price => ({
          title: "iPhone 13 " + price, price, priceRon: price, currency: "RON",
          condition: price === 1300 ? "used" : "", url: "https://example.test/offer/" + price
        }));
        const results = [{ site: "olx.ro", ok: searches !== 2 || width === 360, items: searches === 2 ? [] : items }];
        if (searches < 3) results.push({ site: "price.ro", ok: false, error: "timeout" });
        return route.fulfill({ json: { results, summary: { searchedAt: new Date().toISOString() } } });
      }
      if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
      const file = resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
      if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404 });
      return route.fulfill({ path: file });
    });
    try {
      await page.goto(origin + "/search/?q=iphone%2013", { waitUntil: "domcontentloaded" });
      await page.getByText("Progres estimat").waitFor();
      await page.getByText("Surse posibile", { exact: true }).last().click();
      await page.getByText(/Raportul căutării arată/).waitFor();
      pending.resolve();
      await page.getByText(/Rezultate parțiale · 1\/2/).waitFor();
      await page.getByText("Stare: folosit", { exact: true }).first().waitFor();
      await page.getByText("Stare nespecificată", { exact: true }).first().waitFor();
      const manual = page.getByRole("link", { name: /Caută direct pe PRICE.RO/i });
      assert.equal(new URL(await manual.getAttribute("href")).searchParams.get("text"), "iphone 13");
      await page.reload();
      await page.getByText(/Rezultate redeschise/).waitFor();
      assert.equal(searches, 1, "Reload should restore the saved search");
      const sort = page.getByRole("combobox", { name: /Sortare/ });
      await sort.selectOption({ label: "preț crescător" });
      const listing = page.getByText("iPhone 13 1300", { exact: true }).first();
      await listing.waitFor();
      await page.getByRole("button", { name: /Verifică oferte noi/ }).click();
      await page.getByText(/Actualizarea nu a reușit/).waitFor();
      assert(await listing.isVisible());
      await page.getByRole("button", { name: /Reîncearcă această căutare/ }).click();
      await page.getByText(/Actualizarea nu a reușit/).waitFor({ state: "hidden" });
      await page.getByRole("button", { name: /Verifică oferte noi/ }).waitFor();
      await listing.waitFor();
      assert.equal(searches, 3);
      assert.equal(await sort.inputValue(), "preț crescător");
      assert.equal(await page.getByText(/Rezultate parțiale ·/).count(), 0);
      await page.getByRole("button", { name: /Analiză Libergent/i }).first().click();
      const drawer = page.getByRole("dialog");
      await drawer.getByText(/Ce să verifici înainte de plată/).click();
      await drawer.getByText(/Starea bateriei/).waitFor();
      await drawer.getByRole("button", { name: /Pregătește mesajul/i }).click();
      const draft = drawer.getByRole("textbox", { name: /Mesaj pentru vânzător/i });
      assert.match(await draft.inputValue(), /stare a bateriei/);
      await draft.fill("Test local");
      await drawer.getByRole("button", { name: "Anulează" }).click();
      assert.equal(await draft.count(), 0);
      assert.equal(contacts, 0);
      assert.deepEqual(errors, []);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Horizontal overflow");
      console.log("PASS", width, "partial, outage, recovery, sorting and page width");
    } catch (error) {
      console.error(width, searches, errors, (await page.locator("body").innerText()).slice(0, 700));
      throw error;
    } finally {
      pending.resolve();
      await page.close();
    }
  }
} finally {
  await browser.close();
}
