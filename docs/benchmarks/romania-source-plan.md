# Romania sourcing plan | 28 December 2026

The original audit tried 125 of 126 domains. The registry now contains 129. 23 blocked that check. The initial page yielded candidates on 55 domains.

All 23 originally blocked sources now have a buyer-triggered link in the applicable market view on failure. Links do not supply automatic prices.

Direct search ran on 86 selected domains. 77 produced priced offers for both queries, 3 for one, and 6 for neither. The other 43 domains did not receive a direct search follow-up. Queries changed for some domains. These samples do not measure market share or guarantee availability.

## Order of work

1. P0, partnerships and engineering. Prioritize comparison data, major retailers and high-volume classifieds. Seek approved exports through merchants, 2Performant, Profitshare, Awin or Admitad. Confirm rights and coverage before enabling imports in D1. Keep Facebook Marketplace manual until approved inventory access exists. Treat Pricy as a prospective partner. Neither counts toward registry coverage.
2. P1, engineering. Resolve each access, routing or extraction failure below. For blocked pages use authorized feeds. Keep unresolved redirects and parked hosts out of automatic recovery.
3. P2, quality. Recheck successful sources weekly. Keep domains with unresolved ownership on hold.

## Acceptance for every row

Run the listed query and a second distinct in-stock product through the buyer route twice on separate days. Require a relevant HTTPS offer with a positive RON price each time. Verify the cheapest result on its seller page for the same variant, condition and stock. Record delivery separately when unknown. Reject accessories, deposits and unit quotes from whole-product comparisons. For feeds verify refresh, expiry and merchant deduplication before rollout.

The first check predates repairs. Parentheses show ranked first-page offers up to 30 per direct query or a failure state. Routing was evaluated separately after fixes. A bare query has no follow-up result. Offers may overlap across queries. Stock can be unknown. See [probe data](ro-offers.json) for explicit stock and timings.

## Second-hand and refurbished (15)

| Priority | Domain | First check | Query and follow-up | Next step |
|---|---|---|---|---|
| P0 | publi24.ro | eligible 200 | iphone 15 pro (unavailable), samsung galaxy s24 (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P0 | vinted.ro | eligible 200 | iphone 15 pro (unavailable), samsung galaxy s24 (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P0 | flip.ro | eligible 200 | iphone 15 pro (13), samsung galaxy s24 (11) | Match storage and grade separately. Check warranty on the cheapest variant. |
| P0 | olx.ro | eligible 200 | iphone 15 pro (6), samsung galaxy s24 (6) | Check city, duplicates and deposits. Compare against new stock of the same variant. |
| P1 | bestauto.ro | blocked 403 | bmw x5 | Seek approved vehicle inventory with mileage, year and currency. |
| P1 | okazii.ro | blocked 403 | iphone 15 pro | Request a seller export with condition and fixed prices. Exclude bids. |
| P2 | anuntul.ro | no_eligible 200 | iphone 15 pro max (2), iphone 15 pro max 256gb (1) | Reject exchanges and verify storage on single-model ads. |
| P2 | autovit.ro | eligible 200 | bmw x5 (28), dacia duster (30) | Verify condition, location and duplicate ads. |
| P2 | hopeamanet.ro | eligible 200 | iphone 15 pro max (1), iphone 14 (1) | Verify condition, location and duplicate ads. |
| P2 | interlink.ro | eligible 200 | thinkpad (14), latitude (30) | Verify condition, location and duplicate ads. |
| P2 | it-sh.ro | eligible 200 | thinkpad (11), latitude (6) | Check CPU generation and RAM on laptops marked used by category. |
| P2 | klap.ro | eligible 200 | iphone 15 pro 128gb (2), iphone 15 pro 256gb (1) | Confirm grade, colour and capacity on the linked variant. |
| P2 | lajumate.ro | eligible 200 | iphone 13 (3), playstation 5 (4) | Retest S24 when inventory returns. Reject mixed-model ads. |
| P2 | pchouse.ro | eligible 200 | thinkpad (15), latitude (18) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | totalconvert.ro | eligible 200 | iphone 15 pro max (6), iphone 14 (2) | Verify condition, location and duplicate ads. |

## Retail comparison (8)

| Priority | Domain | First check | Query and follow-up | Next step |
|---|---|---|---|---|
| P0 | compari.ro | blocked 403 | iphone 15 pro | Request offer-level access. Resolve merchant links and deduplicate against direct shops. |
| P0 | price.ro | blocked 403 | iphone 15 pro | Request licensed merchant prices with merchant URL, EAN and observation time. |
| P0 | epretz.ro | added after audit | iphone 15 (13), samsung galaxy s24 (9) | Match in-stock seller price to the current new minimum, excluding used and historical lows. |
| P0 | istoric-preturi.info | eligible 200 | iphone 16 128gb (2), samsung galaxy s24 128gb (1) | Confirm current seller, stock and timestamp before using a history page. |
| P0 | pretzi.ro | added after audit | iphone 15 128gb (4), samsung galaxy s24 128gb (9) | Verify the current price on a third model, including FE and Ultra exclusions. |
| P0 | pricehunter.ro | eligible 200 | televizor samsung (17), bosch (17) | Compare the current seller price with the price chart and exclude historical lows. |
| P0 | shopmania.ro | no_eligible 200 | iphone 15 pro (1), samsung galaxy s24 (2) | Validate the cheapest merchant link against its checkout price. |
| P0 | vreaupret.ro | added after audit | iphone 15 pro max (4), samsung galaxy s24 (1) | Confirm stock on the merchant page before upgrading a starting price to an in-stock offer. |

## Retail and mixed sellers (106)

| Priority | Domain | First check | Query and follow-up | Next step |
|---|---|---|---|---|
| P0 | dedeman.ro | redirect_declined 302 unapproved_parameters | bormasina bosch | Seek approved store-specific prices after access denial. |
| P0 | flanco.ro | blocked 403 | iphone 15 pro | Request an approved export with EAN, model and stock. |
| P0 | pcgarage.ro | blocked 403 | iphone 15 pro | Request an approved export with EAN, model and stock. |
| P0 | altex.ro | timeout | iphone 16 (1), samsung galaxy s26 (2) | Check S26 variant, stock and price. S24 previously returned accessories only. |
| P0 | emag.ro | eligible 200 | iphone 15 pro (2), samsung galaxy s24 (3) | Check the cheapest matching SKU against seller stock and delivery. |
| P0 | evomag.ro | empty 200 | iphone 15 pro (1), samsung galaxy s26 (2) | Verify product availability against the search page and distinguish a JS shell from zero results. |
| P1 | 4fstore.ro | timeout | tricou | Obtain rendered product cards or a permitted sportswear export. |
| P1 | aboutyou.ro | parser_failure 200 | adidas samba | Capture a permitted product card fixture and test price and stock. |
| P1 | ambient.ro | eligible 200 | gresie (quote), faianta (quote) | Keep unit prices separate. Verify pack coverage and quantity before computing totals. |
| P1 | answear.ro | blocked 403 | adidas samba | Request an approved export with size and colour stock. |
| P1 | arabesque.ro | blocked 403 | bormasina bosch | Request an approved export with pack units and delivery region. |
| P1 | autodoc.ro | redirect_declined 301 external_host | anvelope 205 55 r16 | Confirm the auto-doc.ro migration and Romanian part compatibility. |
| P1 | autohut.ro | empty 200 | anvelope 205 55 r16 (unavailable), anvelope 195 65 r15 (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P1 | autokarma.ro | http_error 404 | anvelope 205 55 r16 | Confirm the Romanian search form action and replace the missing path. |
| P1 | avstore.ro | blocked 403 | casti sony | Request an approved export with EAN, model and stock. |
| P1 | bike24.ro | http_error 404 | bicicleta mtb | Hold until the storefront reopens and actual product pages are available. |
| P1 | carturesti.ro | blocked 403 | harry potter | Request an approved export with ISBN and edition. |
| P1 | decathlon.ro | blocked 403 | bicicleta mtb | Request an approved export with size and colour stock. |
| P1 | douglas.ro | blocked 403 | parfum dama | Request an approved export with volume and concentration. |
| P1 | drmax.ro | blocked 403 | sampon | Request an approved export with non-prescription personal care and pack size. |
| P1 | egradini.ro | timeout | masina de tuns iarba | Measure first byte and body size on one permitted request. Seek a feed if slow. |
| P1 | elefant.ro | http_error 503 | harry potter (unavailable), dune (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P1 | epiesa.ro | eligible 200 | filtru ulei (unavailable), placute frana (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P1 | farmec.ro | http_error 404 | parfum dama | Request a catalog export or verify rendered cards on the JS storefront. |
| P1 | fashionhouse.ro | http_error 404 | pantofi | Verify whether the outlet directory offers saleable products before adding prices. |
| P1 | ferex.ro | http_error 404 | bormasina bosch | Confirm a Romanian shop exists before sourcing from article pages. |
| P1 | helpnet.ro | blocked 403 | sampon | Request an approved export with non-prescription personal care and pack size. |
| P1 | hervis.ro | redirect_declined 301 external_host | bicicleta mtb | Confirm ownership and listing host before adding a replacement retailer. |
| P1 | intersport.ro | blocked 403 | adidas | Request an approved export with size and colour stock. |
| P1 | leroymerlin.ro | blocked 403 | bormasina bosch | Request an approved export with pack units and delivery region. |
| P1 | mathaus.ro | blocked 403 | bormasina bosch | Request an approved export with pack units and delivery region. |
| P1 | noriel.ro | blocked 403 | lego | Request an approved export with set number and edition. |
| P1 | notino.ro | blocked 403 | parfum dama | Request an approved export with volume and concentration. |
| P1 | okian.ro | transport_error | harry potter | Check TLS chain and connection from the deployment region. |
| P1 | pieseauto.ro | redirect_declined 302 unapproved_path | anvelope 205 55 r16 | Keep the sorry page excluded and request a parts inventory export. |
| P1 | sephora.ro | blocked 403 | parfum dama | Request an approved export with volume and concentration. |
| P1 | somproduct.ro | timeout | canapea extensibila | Measure first byte and body size on one permitted request. Seek a feed if slow. |
| P1 | sportisimo.ro | blocked 403 | bicicleta mtb | Request an approved export with size and colour stock. |
| P1 | unixauto.ro | http_error 404 | anvelope 205 55 r16 | Locate a parts catalog with OEM numbers. Ignore promotional tiles. |
| P1 | vexio.ro | blocked 403 | iphone 15 pro | Request an approved export with EAN, model and stock. |
| P1 | xxxlutz.ro | blocked 403 | canapea extensibila | Request an approved export with pack units and delivery region. |
| P1 | itgalaxy.ro | eligible 200 | lenovo v15 (12), iphone 15 512gb (unmatched) | Verify the 512 GB variant against current stock. |
| P1 | playbike.ro | eligible 200 | bicicleta mtb (5), bicicleta cross (unmatched) | Check cross bikes by frame size and model. |
| P1 | springfarma.com | eligible 200 | sampon (3), parfum barbati (unmatched) | Use another personal care query and verify pack volume. |
| P2 | badabum.ro | dns_error | iphone 15 pro | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | bricksdepot.ro | dns_error | lego | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | musicshop.ro | skipped previous validation found a domain for sale | held | Keep parked domain excluded until ownership and catalog are verified. |
| P2 | roata.ro | dns_error | anvelope | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | tenis-shop.ro | dns_error | racheta tenis | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | a2t.ro | redirect_declined 302 unapproved_path | camera hikvision (9), camera supraveghere (27) | Verify camera model, resolution and kit size. |
| P2 | animax.ro | eligible 200 | hrana caine (30), hrana pisici (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | automag.ro | redirect_declined 301 unapproved_path | aditiv ulei motor (6), antigel (4) | Verify OEM fitment and reject products priced on request. |
| P2 | bebetei.ro | redirect_declined 301 external_host | carucior sport (30), scaun auto (6) | Verify child seat group and stroller variant on the Romanian store. |
| P2 | bonami.ro | eligible 200 | canapea extensibila (4), masa dining (8) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | bookzone.ro | parser_failure 200 | harry potter (2), dune (5) | Map further title and author pages. Verify edition by ISBN. |
| P2 | bricodepot.ro | timeout | bosch gsb (4), bormasina bosch (9) | Verify regional stock and pack prices on Bricostore. |
| P2 | buzzsneakers.ro | eligible 200 | adidas samba (4), nike air force (9) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | ccc.eu | redirect_declined 302 unapproved_path | adidas (23), puma (25) | Validate specific shoe models and available sizes on the Romanian storefront. |
| P2 | cel.ro | eligible 200 | ssd samsung 1tb (13), laptop lenovo (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | deichmann.com | http_error 404 | adidas (15), nike (21) | Check brand pages for size availability and expand mapped categories. |
| P2 | dormeo.ro | http_error 404 | saltea (16), perna (18) | Extend category mappings and verify mattress dimensions. |
| P2 | electronic-star.ro | eligible 200 | boxe active (4), microfon (11) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | epantofi.ro | eligible 200 | adidas samba (29), nike air force (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | epetshop.ro | eligible 200 | hrana caine (24), hrana pisici (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | esteto.ro | http_error 404 | parfum dama (30), sampon (30) | Verify bottle volume and exclude testers. |
| P2 | f64.ro | invalid_response 200 | sony a7 (10), canon eos r6 (4) | Check camera generation and kit options. Separate consignment from new stock. |
| P2 | fashiondays.ro | eligible 200 | adidas samba (29), nike air force (20) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | footshop.ro | redirect_declined 302 unapproved_path | adidas samba (24), nike air force (24) | Check the new search path with a specific shoe size. |
| P2 | forit.ro | eligible 200 | ssd samsung 1tb (13), ssd kingston 1tb (8) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | gymbeam.ro | eligible 200 | whey (16), creatina (16) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | hornbach.ro | eligible 200 | bormasina bosch (7), surubelnita bosch (1) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | ikea.com | parser_failure 200 | canapea extensibila (18), noptiera (16) | Expand mapped categories and verify dimensions and local stock. |
| P2 | jdsports.ro | http_error 404 | adidas samba (23), nike air force (23) | Verify shoe size and colour before ranking the cheapest variant. |
| P2 | jysk.ro | no_eligible 200 | canapea extensibila (15), perna (30) | Check Romanian category links and match dimensions on visible product cards. |
| P2 | kondela.ro | eligible 200 | canapea extensibila (30), masa dining (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | librarie.net | eligible 200 | harry potter (28), dune (28) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | libris.ro | eligible 200 | harry potter (12), dune (12) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | makeup.ro | eligible 200 | parfum dama (4), parfum barbati (5) | Check fragrance gender categories and volume-specific stock. |
| P2 | mcmusic.ro | eligible 200 | chitara electrica (19), pian digital (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | mediagalaxy.ro | timeout | iphone 16 (1), samsung galaxy s26 (2) | Verify the public HTML catalog against a second stock cycle. |
| P2 | mezoni.ro | no_eligible 200 | canapea extensibila (8), noptiera (24) | Check mapped dimensions against the product page and expand categories. |
| P2 | miculmester.ro | eligible 200 | agrotextil (11), folie antiburuieni (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | mobexpert.ro | eligible 200 | canapea extensibila (13), masa dining (21) | Verify dining tags against dimensions and exclude chairs sold separately. |
| P2 | modivo.ro | eligible 200 | adidas samba (29), nike air force (16) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | modlet.ro | eligible 200 | pantofi sport dama (30), sandale dama (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | nemira.ro | eligible 200 | dune (12), jocurile foamei (6) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | nichiduta.ro | price_requires_second_request 200 | carucior sport (30), scaun auto (30) | Measure detail request costs and cache verified SKU prices. |
| P2 | petguru.ro | eligible 200 | hrana caine (13), hrana pisici (11) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | petmart.ro | eligible 200 | hrana caine (3), hrana pisici (22) | Check cat food category, pack weight and species. |
| P2 | petmax.ro | eligible 200 | hrana caine (24), hrana pisici (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | photosetup.ro | eligible 200 | sony a7 (9), canon eos (15) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | pravaliacucarti.ro | eligible 200 | harry potter (18), dune (3) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | redgoblin.ro | eligible 200 | joc de societate (15), lego (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | regatuljocurilor.ro | parser_failure 200 | catan (2), puzzle (7) | Check language and edition. Exclude sidebar recommendations. |
| P2 | scule.ro | eligible 200 | bormasina bosch (21), bosch gsb (8) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | senia.ro | eligible 200 | chitara electrica (2), pian digital (11) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | sizeer.ro | http_error 500 | adidas samba (6), nike air force (23) | Verify exact size on the Nike and Adidas category pages. |
| P2 | sneakerindustry.ro | eligible 200 | adidas samba (1), nike air force (4) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | soundcreation.ro | no_eligible 200 | chitara electrica (30), pian digital (30) | Compare displayed price with cart price and stock on another instrument family. |
| P2 | sportano.ro | eligible 200 | bicicleta mtb (1), minge fotbal (30) | Test stock by size and reject unrelated sports on broad brand searches. |
| P2 | sportvision.ro | no_eligible 200 | adidas (10), adidas running (2) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | thehome.ro | eligible 200 | canapea extensibila (24), masa dining (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | thomann.de | eligible 200 | yamaha p-45 (5), fender stratocaster (3) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | zalando.ro | eligible 200 | adidas samba (24), nike air force (23) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | zeedo.ro | http_error 404 | chitara electrica (30), microfon (26) | Verify instrument model links on the mapped Zeedo Shop categories. |
| P2 | zooplus.ro | eligible 200 | royal canin (30), purina pro plan (30) | Check the cheapest matching SKU against seller stock and delivery. |
