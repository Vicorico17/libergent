import test from "node:test";
import assert from "node:assert/strict";
import { istoricSearchUrl, parseIstoricHtml } from "./istoric.js";

const row = "<tr><td><img data-screenshot='https://img.example.ro/card.jpg'></td>" +
  "<td><a id='product_X' href='/pd/123/SKU/mobile?utm_source=istoric-preturi'>Apple <u><font>iPhone</font></u> 16</a></td>" +
  "<td><font class='productPrice'>4293.99 RON</font><br><font class='font_gray_dark'>(acum 1 zi)</font>" +
  "<div data-mdl-for='tooltip_shop'>Flanco</div></td></tr>";

test("Istoric uses public product paths and canonical encoded queries", () => {
  assert.equal(istoricSearchUrl("  iphone  16 128gb"), "https://www.istoric-preturi.info/search/iphone%2B16%2B128gb");
  assert.equal(istoricSearchUrl("A/B #1"), "https://www.istoric-preturi.info/search/A%2FB%2B%231");
  const { items } = parseIstoricHtml(row + row);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://www.istoric-preturi.info/pd/123/SKU/mobile");
  assert.equal(items[0].price, "4293,99 RON");
  assert.equal(items[0].title, "Apple iPhone 16");
  assert.equal(items[0].sourceAgeLabel, "acum 1 zi");
  assert.equal(items[0].merchant, "Flanco");
  assert.equal(items[0].availability, "unknown");
});

test("Istoric never treats stale or missing records as current retail offers", () => {
  for (const age of ["2 zile", "1 an", "3 luni", "25 ore", ""]) {
    assert.equal(parseIstoricHtml(row.replace("1 zi", age)).items.length, 0);
  }
  for (const path of ["https://example.org", "/out/xyz", "/pd/123/../../x"]) {
    assert.equal(parseIstoricHtml(row.replace("/pd/123/SKU/mobile", path)).items.length, 0);
  }
  assert.equal(parseIstoricHtml(row.replace("4293.99", "?")).items.length, 0);
  const multi = row.replace("</td></tr>", "<div data-mdl-for='tooltip_other'>Altex</div></td></tr>");
  assert.equal(parseIstoricHtml(multi.replace("1 zi", "3 ore")).items[0].merchant, "");
});
