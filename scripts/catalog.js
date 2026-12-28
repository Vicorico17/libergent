import { readFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openCatalog } from "../src/catalog-local.js";
import { catalogResults, downloadFeed, publishFeed } from "../src/catalog-store.js";
import { FEED_PROVIDERS, MAX_FEED_BYTES, normalizeMerchantDomain } from "../src/feeds.js";

const help = [
  "node scripts/catalog.js import <domain> <file> [provider] [id]",
  "node scripts/catalog.js sync   (reads LIBERGENT_FEEDS from the environment)",
  "node scripts/catalog.js status",
  "node scripts/catalog.js search <product name or code>",
  "Providers: " + FEED_PROVIDERS.join(", "),
  "Database: LIBERGENT_CATALOG_PATH or data/retail.sqlite",
].join("\n");

function configFor(input) {
  const merchant = normalizeMerchantDomain(input?.merchant);
  const provider = String(input?.provider ?? "generic").toLowerCase();
  const id = input?.id ?? "main";
  if (!merchant || !FEED_PROVIDERS.includes(provider) || !/^[a-z0-9._-]{1,80}$/i.test(id)) {
    throw new Error("Invalid feed configuration");
  }
  return { ...input, merchant, provider, id };
}

export async function runCatalog(db, args, env = process.env) {
  const [command, ...params] = args;
  if (command === "import") {
    const [merchant, filename, provider, id] = params;
    const config = configFor({ merchant, provider, id });
    const file = statSync(filename);
    if (!file.isFile() || file.size > MAX_FEED_BYTES) throw new Error("Expected a feed file within the size limit");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(filename));
    return publishFeed(db, text, config);
  }
  if (command === "sync") {
    const feeds = JSON.parse(env.LIBERGENT_FEEDS || "[]");
    if (!Array.isArray(feeds) || !feeds.length) throw new Error("LIBERGENT_FEEDS must contain a nonempty array");
    const results = [];
    for (const [index, raw] of feeds.entries()) {
      try {
        const config = configFor(raw);
        const stats = await publishFeed(db, await downloadFeed(config), config);
        results.push({ index, ok: true, ...stats });
      } catch {
        // Never expose signed URLs, raw provider errors, or feed contents.
        results.push({ index, ok: false, error: "Feed sync failed. Previous version retained." });
      }
    }
    return { ok: results.every(row => row.ok), results };
  }
  if (command === "status") {
    const { results } = await db.prepare("SELECT feed,observed,size FROM feed_versions ORDER BY feed").all();
    const now = Date.now();
    const feeds = results.map(({ feed, observed, size }) => {
      const [provider, merchant] = feed.split(":");
      const age = now - Date.parse(observed);
      return { provider, merchant, observed, size, fresh: age >= 0 && age <= 86_400_000 };
    });
    const historyRows = await db.prepare("SELECT count(*) AS n FROM retail_history").first("n");
    return { feeds, historyRows };
  }
  if (command === "search") {
    const rows = await catalogResults(db, params.join(" "));
    if (rows.some(row => !row.ok)) throw new Error("Catalog unavailable");
    return rows.map(({ site, fetchedAt, items }) => ({
      site, fetchedAt, items: items.map(({ title, priceRon, availability, condition }) =>
        ({ title, priceRon, availability, condition })),
    }));
  }
  throw new Error("Unknown catalog command");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const [command] = args;
  if (command === "--help" || command === "help") {
    console.log(help);
  } else if (!(command === "import" && args.length >= 3 && args.length <= 5 ||
    command === "search" && args.length > 1 || ["status", "sync"].includes(command) && args.length === 1)) {
    console.error(help);
    process.exitCode = 1;
  } else {
    let db;
    try {
      db = openCatalog();
      const result = await runCatalog(db, args);
      console.log(JSON.stringify(result, null, 2));
      if (result.ok === false) process.exitCode = 1;
    } catch {
      console.error("Catalog " + command + " failed. Check the database path, feed configuration and input format.");
      process.exitCode = 1;
    } finally {
      db?.close();
    }
  }
}
