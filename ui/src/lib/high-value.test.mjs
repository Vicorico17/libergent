import test from "node:test"
import assert from "node:assert/strict"
import { highValueGuide } from "./high-value.ts"

test("buyer guidance follows the listing category and avoids obvious accessories", () => {
  for (const [title, category] of [
    ["Rolex Submariner 126610LN", "Ceasuri"], ["MacBook Pro M3", "Laptopuri"],
    ["iPhone 16 Pro", "Telefoane și tablete"], ["Sony A7 IV", "Foto"],
    ["Geantă Chanel", "Genți și accesorii"], ["Bicicletă Trek", "Biciclete"], ["Căști Sennheiser", "Audio"],
  ]) {
    const guide = highValueGuide(title)
    assert.equal(guide.category, category)
    assert.equal(guide.checks.length, 3)
    assert.match(guide.question, /\?$/)
  }
  for (const item of ["Husă iPhone 15", "Curea Rolex", "Cablu MacBook", "masă de stejar"]) assert.equal(highValueGuide(item), null)
})
