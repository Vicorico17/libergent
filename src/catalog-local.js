// Node-only adapter for the subset of D1 used in catalog-store.js.
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

const schema = readFileSync(new URL("../scripts/catalog-schema.sql", import.meta.url), "utf8");

export function openCatalog(filename = process.env.LIBERGENT_CATALOG_PATH || "data/retail.sqlite") {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    db.exec(schema);
    if (filename !== ":memory:") db.exec("DELETE FROM retail_history WHERE date < date('now','-90 days')");
  } catch (error) {
    db.close();
    throw error;
  }
  const commands = new WeakMap();
  function statement(sql, values = []) {
    const execute = () => ({ results: sql.all(...values).map(row => ({ ...row })), success: true });
    const prepared = {
      bind: (...args) => statement(sql, args),
      async first(column) {
        const row = sql.get(...values);
        if (!row) return null;
        if (column === undefined) return { ...row };
        if (!Object.hasOwn(row, column)) throw new Error("Unknown column");
        return row[column];
      },
      async all() { return execute(); },
      async run() { return execute(); },
    };
    commands.set(prepared, execute);
    return prepared;
  }

  return {
    prepare: sql => statement(db.prepare(sql)),
    async batch(statements) {
      const operations = statements.map(stmt => {
        if (!commands.has(stmt)) throw new Error("Statement belongs to a different catalog");
        return commands.get(stmt);
      });
      // Do not yield between writes. Competing imports must see either the
      // old feed or the complete replacement, including its history rows.
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = operations.map(execute => execute());
        db.exec("COMMIT");
        return result;
      } catch (error) {
        if (db.isTransaction !== false) db.exec("ROLLBACK");
        throw error;
      }
    },
    close: () => db.close(),
  };
}
