-- Shared by Cloudflare D1 and local SQLite. No private customer data.
CREATE TABLE IF NOT EXISTS feed_versions (
  feed TEXT PRIMARY KEY, version TEXT UNIQUE NOT NULL, observed TEXT NOT NULL, size INTEGER NOT NULL
);
CREATE VIRTUAL TABLE IF NOT EXISTS catalog USING fts5(
  keywords, version UNINDEXED, item UNINDEXED, tokenize='unicode61 remove_diacritics 2'
);
CREATE TABLE IF NOT EXISTS retail_history (
  productKey TEXT NOT NULL, date TEXT NOT NULL, retailRon REAL NOT NULL CHECK(retailRon > 0),
  PRIMARY KEY(productKey,date)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS history_date ON retail_history(date);
