# Direct marketplace checks

Checked 117 sources with 210 category-specific searches at 2026-12-24T22:42:43.327Z UTC (local Node runtime).

Each check covers one page. Counts include matches with a positive RON price and an HTTP(S) link after filtering. The same offer may appear in multiple searches. Prices, stock and link destinations still need manual verification. Production and browser results can differ.

## Source counts

For sources without usable offers the first check determines the group. The table below includes both outcomes. Access refusals and rate limits stop further checks for that source.

- Both queries — 27
- Blocked — 24
- Search URL — 22
- One query — 13
- Parser — 11
- Request failed — 11
- Filtered — 6
- Unexpected page — 2
- Size limit — 1

## Review order

1. Recheck live customer searches with zero offers against the deployed service. Prioritize high-demand products that have no working alternative.
2. Check missing or redirected search URLs, then inspect extraction failures against saved public examples. Keep a test for each repaired layout.
3. For filtered inventory, review a sample of rejected listings before changing relevance criteria. Verify price, model, condition and destination for successful queries.
4. For access refusals, verify partner permissions and supported data feeds. Keep the manual link available. Only count recovery after a fresh query returns relevant offers.

## Checks by category

Each result shows usable offers / parsed cards and elapsed milliseconds. A dash means the second check was skipped.

| Category | Source | First query | Result | Second query | Result |
| --- | --- | --- | --- | --- | --- |
| auto | autovit.ro | bmw x5 | Offers · 5/64 · 1350 ms | dacia duster | Offers · 12/64 · 1420 ms |
| auto | bestauto.ro | bmw x5 | Blocked · 0/0 · 153 ms | — | — |
| marketplaces | olx.ro | iphone 15 pro | Offers · 5/52 · 8268 ms | samsung galaxy s24 | Offers · 2/50 · 1918 ms |
| marketplaces | vinted.ro | iphone 15 pro | Blocked · 0/0 · 88 ms | — | — |
| marketplaces | lajumate.ro | iphone 15 pro | Offers · 2/8 · 810 ms | samsung galaxy s24 | Filtered · 0/1 · 685 ms |
| marketplaces | okazii.ro | iphone 15 pro | Blocked · 0/0 · 97 ms | — | — |
| marketplaces | publi24.ro | iphone 15 pro | Offers · 2/24 · 223 ms | samsung galaxy s24 | Offers · 3/20 · 170 ms |
| marketplaces | anuntul.ro | iphone 15 pro | Filtered · 0/50 · 829 ms | samsung galaxy s24 | Offers · 1/50 · 508 ms |
| marketplaces | price.ro | iphone 15 pro | Blocked · 0/0 · 73 ms | — | — |
| marketplaces | shopmania.ro | iphone 15 pro | Filtered · 0/40 · 284 ms | samsung galaxy s24 | Filtered · 0/40 · 137 ms |
| tech | flip.ro | iphone 15 pro | Filtered · 0/32 · 1037 ms | samsung galaxy s24 | Filtered · 0/32 · 439 ms |
| tech | klap.ro | iphone 15 pro | Offers · 4/15 · 1462 ms | samsung galaxy s24 | Offers · 8/13 · 2860 ms |
| tech | compari.ro | iphone 15 pro | Blocked · 0/0 · 85 ms | — | — |
| tech | emag.ro | iphone 15 pro | Offers · 2/60 · 1013 ms | samsung galaxy s24 | Offers · 5/60 · 822 ms |
| tech | evomag.ro | iphone 15 pro | Parser · 0/0 · 1422 ms | samsung galaxy s24 | Parser · 0/0 · 1279 ms |
| tech | pcgarage.ro | iphone 15 pro | Blocked · 0/0 · 75 ms | — | — |
| tech | altex.ro | iphone 15 pro | Offers · 1/12 · 821 ms | samsung galaxy s24 | Filtered · 0/15 · 538 ms |
| tech | mediagalaxy.ro | iphone 15 pro | Request failed · 0/0 · 265 ms | samsung galaxy s24 | Request failed · 0/0 · 213 ms |
| tech | flanco.ro | iphone 15 pro | Blocked · 0/0 · 89 ms | — | — |
| tech | cel.ro | ssd samsung 1tb | Offers · 13/60 · 845 ms | laptop lenovo | Offers · 20/60 · 616 ms |
| tech | forit.ro | ssd samsung 1tb | Offers · 13/13 · 611 ms | ssd kingston 1tb | Offers · 9/9 · 341 ms |
| tech | vexio.ro | iphone 15 pro | Blocked · 0/0 · 82 ms | — | — |
| tech | itgalaxy.ro | lenovo v15 | Parser · 0/0 · 823 ms | iphone 15 512gb | Parser · 0/0 · 1069 ms |
| tech | badabum.ro | iphone 15 pro | Request failed · 0/0 · 298 ms | samsung galaxy s24 | Request failed · 0/0 · 8 ms |
| tech | avstore.ro | casti sony | Blocked · 0/0 · 90 ms | — | — |
| tech | a2t.ro | camera hikvision | Search URL · 0/0 · 703 ms | camera dahua | Search URL · 0/0 · 1316 ms |
| diy | bricodepot.ro | bormasina bosch | Request failed · 0/0 · 166 ms | surubelnita bosch | Request failed · 0/0 · 113 ms |
| diy | dedeman.ro | bormasina bosch | Filtered · 0/40 · 2848 ms | surubelnita bosch | Offers · 3/4 · 1542 ms |
| diy | leroymerlin.ro | bormasina bosch | Blocked · 0/0 · 148 ms | — | — |
| diy | hornbach.ro | bormasina bosch | Parser · 0/0 · 201 ms | surubelnita bosch | Search URL · 0/0 · 187 ms |
| diy | mathaus.ro | bormasina bosch | Blocked · 0/0 · 161 ms | — | — |
| diy | ambient.ro | bormasina bosch | Search URL · 0/0 · 150 ms | surubelnita bosch | Search URL · 0/0 · 150 ms |
| diy | arabesque.ro | bormasina bosch | Blocked · 0/0 · 179 ms | — | — |
| diy | ferex.ro | bormasina bosch | Search URL · 0/0 · 2558 ms | surubelnita bosch | Search URL · 0/0 · 2227 ms |
| diy | miculmester.ro | bormasina bosch | Search URL · 0/0 · 439 ms | surubelnita bosch | Search URL · 0/0 · 264 ms |
| diy | scule.ro | bormasina bosch | Offers · 20/22 · 1611 ms | surubelnita bosch | Offers · 1/15 · 1305 ms |
| diy | egradini.ro | bormasina bosch | Request failed · 0/0 · 11045 ms | surubelnita bosch | Request failed · 0/0 · 12081 ms |
| fashion | sizeer.ro | adidas samba | Request failed · 0/0 · 875 ms | nike air force | Request failed · 0/0 · 693 ms |
| fashion | epantofi.ro | adidas samba | Offers · 20/72 · 1518 ms | nike air force | Offers · 20/72 · 1473 ms |
| fashion | fashiondays.ro | adidas samba | Offers · 20/90 · 503 ms | nike air force | Offers · 14/90 · 298 ms |
| fashion | zalando.ro | adidas samba | Offers · 5/23 · 585 ms | nike air force | Offers · 9/24 · 435 ms |
| fashion | aboutyou.ro | adidas samba | Parser · 0/0 · 258 ms | nike air force | Parser · 0/0 · 95 ms |
| fashion | answear.ro | adidas samba | Search URL · 0/0 · 462 ms | nike air force | Search URL · 0/0 · 253 ms |
| fashion | modivo.ro | adidas samba | Offers · 19/72 · 1717 ms | nike air force | Offers · 11/48 · 1026 ms |
| fashion | ccc.eu | adidas samba | Unexpected page · 0/0 · 336 ms | nike air force | Unexpected page · 0/0 · 119 ms |
| fashion | deichmann.com | adidas samba | Search URL · 0/0 · 1529 ms | nike air force | Search URL · 0/0 · 1746 ms |
| fashion | jdsports.ro | adidas samba | Search URL · 0/0 · 778 ms | nike air force | Search URL · 0/0 · 506 ms |
| fashion | footshop.ro | adidas samba | Offers · 20/24 · 850 ms | nike air force | Offers · 20/24 · 852 ms |
| fashion | buzzsneakers.ro | adidas samba | Offers · 4/17 · 668 ms | nike air force | Offers · 10/20 · 821 ms |
| fashion | sneakerindustry.ro | adidas samba | Offers · 1/12 · 410 ms | nike air force | Offers · 4/19 · 406 ms |
| fashion | fashionhouse.ro | adidas samba | Search URL · 0/0 · 564 ms | nike air force | Search URL · 0/0 · 214 ms |
| fashion | modlet.ro | pantofi sport dama | Offers · 20/68 · 527 ms | sandale dama | Offers · 20/99 · 524 ms |
| home | ikea.com | canapea extensibila | Parser · 0/0 · 193 ms | masa dining | Parser · 0/0 · 264 ms |
| home | jysk.ro | canapea extensibila | Filtered · 0/1 · 577 ms | masa dining | Filtered · 0/1 · 185 ms |
| home | mobexpert.ro | canapea extensibila | Offers · 17/24 · 450 ms | masa dining | Filtered · 0/24 · 333 ms |
| home | thehome.ro | canapea extensibila | Offers · 20/24 · 413 ms | masa dining | Offers · 20/24 · 335 ms |
| home | somproduct.ro | canapea extensibila | Request failed · 0/0 · 12022 ms | masa dining | Request failed · 0/0 · 12 ms |
| home | bonami.ro | canapea extensibila | Offers · 20/48 · 900 ms | masa dining | Offers · 19/48 · 706 ms |
| home | xxxlutz.ro | canapea extensibila | Blocked · 0/0 · 194 ms | — | — |
| home | mezoni.ro | canapea extensibila | Parser · 0/0 · 263 ms | masa dining | Parser · 0/0 · 94 ms |
| home | kondela.ro | canapea extensibila | Offers · 20/61 · 2383 ms | masa dining | Offers · 20/61 · 2064 ms |
| home | dormeo.ro | canapea extensibila | Search URL · 0/0 · 962 ms | masa dining | Search URL · 0/0 · 830 ms |
| sport | decathlon.ro | bicicleta mtb | Blocked · 0/0 · 101 ms | — | — |
| sport | sportvision.ro | bicicleta mtb | Filtered · 0/1 · 371 ms | adidas running | Offers · 2/7 · 1575 ms |
| sport | intersport.ro | bicicleta mtb | Filtered · 0/33 · 817 ms | adidas running | Filtered · 0/33 · 559 ms |
| sport | hervis.ro | bicicleta mtb | Search URL · 0/0 · 881 ms | adidas running | Search URL · 0/0 · 438 ms |
| sport | sportisimo.ro | bicicleta mtb | Blocked · 0/0 · 82 ms | — | — |
| sport | 4fstore.ro | bicicleta mtb | Request failed · 0/0 · 530 ms | adidas running | Request failed · 0/0 · 409 ms |
| sport | sportano.ro | bicicleta mtb | Parser · 0/0 · 863 ms | adidas running | Parser · 0/0 · 774 ms |
| sport | tenis-shop.ro | bicicleta mtb | Request failed · 0/0 · 62 ms | adidas running | Request failed · 0/0 · 4 ms |
| sport | bike24.ro | bicicleta mtb | Search URL · 0/0 · 140 ms | adidas running | Search URL · 0/0 · 69 ms |
| sport | playbike.ro | bicicleta mtb | Offers · 5/48 · 337 ms | bicicleta cross | Filtered · 0/48 · 244 ms |
| photo | f64.ro | camera foto sony | Size limit · 0/0 · 5568 ms | canon eos | Size limit · 0/0 · 3625 ms |
| photo | photosetup.ro | sony a7 | Offers · 9/16 · 781 ms | canon eos | Offers · 15/16 · 693 ms |
| music | soundcreation.ro | chitara electrica | Filtered · 0/1 · 1051 ms | pian digital | Filtered · 0/1 · 701 ms |
| music | mcmusic.ro | chitara electrica | Offers · 19/30 · 1771 ms | pian digital | Offers · 20/30 · 741 ms |
| music | zeedo.ro | chitara electrica | Search URL · 0/0 · 200 ms | pian digital | Search URL · 0/0 · 81 ms |
| music | senia.ro | chitara electrica | Offers · 2/13 · 1092 ms | pian digital | Offers · 11/13 · 1014 ms |
| music | thomann.de | chitara electrica | Filtered · 0/50 · 467 ms | pian digital | Filtered · 0/50 · 423 ms |
| music | musicshop.ro | chitara electrica | Search URL · 0/0 · 351 ms | pian digital | Search URL · 0/0 · 98 ms |
| books | carturesti.ro | harry potter | Blocked · 0/0 · 86 ms | — | — |
| books | libris.ro | harry potter | Offers · 12/16 · 339 ms | dune | Offers · 12/12 · 179 ms |
| books | bookzone.ro | harry potter | Parser · 0/0 · 421 ms | dune | Parser · 0/0 · 33 ms |
| books | nemira.ro | harry potter | Filtered · 0/6 · 845 ms | dune | Offers · 12/12 · 118 ms |
| books | librarie.net | harry potter | Search URL · 0/0 · 540 ms | dune | Search URL · 0/0 · 222 ms |
| books | pravaliacucarti.ro | harry potter | Search URL · 0/0 · 201 ms | dune | Search URL · 0/0 · 54 ms |
| books | okian.ro | harry potter | Request failed · 0/0 · 87 ms | dune | Request failed · 0/0 · 80 ms |
| pet | zooplus.ro | royal canin | Offers · 20/48 · 605 ms | purina pro plan | Offers · 20/48 · 545 ms |
| pet | petmax.ro | hrana caine | Offers · 1/34 · 1685 ms | hrana pisici | Offers · 17/34 · 1524 ms |
| pet | animax.ro | hrana caine | Parser · 0/0 · 561 ms | hrana pisici | Parser · 0/0 · 547 ms |
| pet | petmart.ro | hrana caine | Offers · 3/13 · 686 ms | hrana pisici | Filtered · 0/1 · 92 ms |
| pet | epetshop.ro | hrana caine | Filtered · 0/33 · 1452 ms | hrana pisici | Offers · 20/33 · 1176 ms |
| pet | petguru.ro | hrana caine | Filtered · 0/23 · 620 ms | hrana pisici | Offers · 6/22 · 542 ms |
| automotive | epiesa.ro | filtru ulei | Blocked · 0/0 · 81 ms | — | — |
| automotive | autokarma.ro | anvelope 205 55 r16 | Search URL · 0/0 · 292 ms | anvelope 195 65 r15 | Search URL · 0/0 · 102 ms |
| automotive | autodoc.ro | anvelope 205 55 r16 | Search URL · 0/0 · 784 ms | anvelope 195 65 r15 | Search URL · 0/0 · 288 ms |
| automotive | unixauto.ro | anvelope 205 55 r16 | Search URL · 0/0 · 671 ms | anvelope 195 65 r15 | Search URL · 0/0 · 544 ms |
| automotive | autohut.ro | anvelope 205 55 r16 | Blocked · 0/0 · 104 ms | — | — |
| automotive | pieseauto.ro | anvelope 205 55 r16 | Unexpected page · 0/0 · 430 ms | anvelope 195 65 r15 | Unexpected page · 0/0 · 269 ms |
| automotive | automag.ro | anvelope 205 55 r16 | Parser · 0/0 · 383 ms | anvelope 195 65 r15 | Parser · 0/0 · 254 ms |
| automotive | roata.ro | anvelope 205 55 r16 | Request failed · 0/0 · 40 ms | anvelope 195 65 r15 | Request failed · 0/0 · 3 ms |
| hobby | regatuljocurilor.ro | joc de societate | Parser · 0/0 · 1345 ms | lego | Offers · 19/20 · 2458 ms |
| hobby | redgoblin.ro | joc de societate | Offers · 16/24 · 436 ms | lego | Offers · 20/24 · 655 ms |
| hobby | bricksdepot.ro | joc de societate | Request failed · 0/0 · 81 ms | lego | Request failed · 0/0 · 6 ms |
| baby | noriel.ro | carucior copii | Blocked · 0/0 · 74 ms | — | — |
| baby | nichiduta.ro | carucior copii | Offers · 7/60 · 4170 ms | scaun auto copii | Offers · 7/60 · 4067 ms |
| baby | bebetei.ro | carucior copii | Search URL · 0/0 · 655 ms | scaun auto copii | Search URL · 0/0 · 495 ms |
| beauty | notino.ro | parfum dama | Blocked · 0/0 · 71 ms | — | — |
| beauty | douglas.ro | parfum dama | Search URL · 0/0 · 591 ms | parfum barbati | Search URL · 0/0 · 469 ms |
| beauty | sephora.ro | parfum dama | Blocked · 0/0 · 140 ms | — | — |
| beauty | esteto.ro | parfum dama | Search URL · 0/0 · 183 ms | parfum barbati | Search URL · 0/0 · 84 ms |
| beauty | makeup.ro | parfum dama | Offers · 1/51 · 1683 ms | parfum barbati | Filtered · 0/51 · 2096 ms |
| beauty | farmec.ro | parfum dama | Search URL · 0/0 · 346 ms | parfum barbati | Search URL · 0/0 · 217 ms |
| beauty | drmax.ro | parfum dama | Blocked · 0/0 · 85 ms | — | — |
| beauty | helpnet.ro | parfum dama | Blocked · 0/0 · 173 ms | — | — |
| beauty | springfarma.com | parfum dama | Parser · 0/0 · 2470 ms | parfum barbati | Filtered · 0/1 · 2311 ms |
| beauty | elefant.ro | parfum dama | Blocked · 0/0 · 97 ms | — | — |
