import { parseF64Catalog } from "./f64-catalog.js";
import test from "node:test";
import assert from "node:assert/strict";

test("F64 separates consignment, open box and cameras from compatible accessories", () => {
  const product = { link:"https://www.f64.ro/sony/p", productName:"Sony A7",categories:["/Aparate foto/"],
    items:[{sellers:[{sellerName:"F64",commertialOffer:{Price:2400,ListPrice:3000,IsAvailable:true,AvailableQuantity:1}}]}]};
  const rows = [product,{...product,categories:["/Consignatie/Aparate foto digitale (SH)/"]},
    {...product,productName:"Resigilat Sony A7"},{...product,categories:["/Accesorii foto/"]},
    {...product,items:[]},{...product,link:"https://www.f64.ro.example/sony/p"}];
  const result = parseF64Catalog(JSON.stringify(rows),12,"Sony A7");
  assert.deepEqual(result.items.map(i=>i.condition),["Nou","Folosit","Resigilat"]);
  assert.ok(result.items.every(i=>i.priceRon===2400));
});
