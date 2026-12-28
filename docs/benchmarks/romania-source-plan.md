# Romania sourcing plan | 28 December 2026

Of 126 registered domains, 125 received a public check. 23 blocked that check. The initial page yielded candidates on 55 domains.

Direct search ran on 72 selected domains. 54 produced priced offers for both queries, 9 for one, and 9 for neither. The other 54 domains did not receive a direct search follow-up. These samples do not measure market share or guarantee availability.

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
| P1 | it-sh.ro | eligible 200 | thinkpad (5), latitude (parser_failure) | Capture a Latitude fixture and check CPU generation and RAM. |
| P1 | lajumate.ro | eligible 200 | iphone 15 pro (2), samsung galaxy s24 (empty) | Review S24 ads for mixed models and accessory-only listings. |
| P2 | anuntul.ro | no_eligible 200 | iphone 15 pro max (2), iphone 15 pro max 256gb (1) | Reject exchanges and verify storage on single-model ads. |
| P2 | autovit.ro | eligible 200 | bmw x5 (28), dacia duster (30) | Verify condition, location and duplicate ads. |
| P2 | hopeamanet.ro | eligible 200 | iphone 15 pro max (1), iphone 14 (1) | Verify condition, location and duplicate ads. |
| P2 | interlink.ro | eligible 200 | thinkpad (14), latitude (30) | Verify condition, location and duplicate ads. |
| P2 | klap.ro | eligible 200 | iphone 15 pro 128gb (2), iphone 15 pro 256gb (1) | Confirm grade, colour and capacity on the linked variant. |
| P2 | pchouse.ro | eligible 200 | thinkpad (15), latitude (18) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | totalconvert.ro | eligible 200 | iphone 15 pro max (6), iphone 14 (2) | Verify condition, location and duplicate ads. |

## Retail comparison (5)

| Priority | Domain | First check | Query and follow-up | Next step |
|---|---|---|---|---|
| P0 | compari.ro | blocked 403 | iphone 15 pro | Request offer-level access. Resolve merchant links and deduplicate against direct shops. |
| P0 | price.ro | blocked 403 | iphone 15 pro | Request licensed merchant prices with merchant URL, EAN and observation time. |
| P0 | istoric-preturi.info | eligible 200 | iphone 16 128gb (2), samsung galaxy s24 128gb (1) | Confirm current seller, stock and timestamp before using a history page. |
| P0 | pricehunter.ro | eligible 200 | televizor samsung (17), bosch (17) | Compare the current seller price with the price chart and exclude historical lows. |
| P0 | shopmania.ro | no_eligible 200 | iphone 15 pro (1), samsung galaxy s24 (2) | Validate the cheapest merchant link against its checkout price. |

## Retail and mixed sellers (106)

| Priority | Domain | First check | Query and follow-up | Next step |
|---|---|---|---|---|
| P0 | dedeman.ro | redirect_declined 302 unapproved_parameters | bormasina bosch | Review store selection and allowed search parameters before accepting redirects. |
| P0 | evomag.ro | empty 200 | iphone 15 pro (empty), samsung galaxy s24 (empty) | Verify product availability against the search page and distinguish a JS shell from zero results. |
| P0 | flanco.ro | blocked 403 | iphone 15 pro | Request an approved export with EAN, model and stock. |
| P0 | pcgarage.ro | blocked 403 | iphone 15 pro | Request an approved export with EAN, model and stock. |
| P0 | altex.ro | timeout | iphone 15 (2), samsung galaxy s24 (unmatched) | Check S24 model availability and isolate slow detail lookups from the search deadline. |
| P0 | emag.ro | eligible 200 | iphone 15 pro (2), samsung galaxy s24 (3) | Check the cheapest matching SKU against seller stock and delivery. |
| P1 | 4fstore.ro | timeout | tricou | Measure first byte and body size on one permitted request. Seek a feed if slow. |
| P1 | a2t.ro | redirect_declined 302 unapproved_path | camera hikvision | Verify the canonical Romanian host and search path before allowing it. |
| P1 | aboutyou.ro | parser_failure 200 | adidas samba | Capture a permitted product card fixture and test price and stock. |
| P1 | ambient.ro | eligible 200 | gresie (quote), faianta (quote) | Keep unit prices separate. Verify pack coverage and quantity before computing totals. |
| P1 | answear.ro | blocked 403 | adidas samba | Request an approved export with size and colour stock. |
| P1 | arabesque.ro | blocked 403 | bormasina bosch | Request an approved export with pack units and delivery region. |
| P1 | autodoc.ro | redirect_declined 301 external_host | anvelope 205 55 r16 | Verify the canonical Romanian host and search path before allowing it. |
| P1 | autohut.ro | empty 200 | anvelope 205 55 r16 (unavailable), anvelope 195 65 r15 (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P1 | autokarma.ro | http_error 404 | anvelope 205 55 r16 | Confirm the Romanian search form action and replace the missing path. |
| P1 | automag.ro | redirect_declined 301 unapproved_path | anvelope 205 55 r16 | Verify the canonical Romanian host and search path before allowing it. |
| P1 | avstore.ro | blocked 403 | casti sony | Request an approved export with EAN, model and stock. |
| P1 | bebetei.ro | redirect_declined 301 external_host | carucior copii | Verify the canonical Romanian host and search path before allowing it. |
| P1 | bike24.ro | http_error 404 | bicicleta mtb | Confirm the Romanian search form action and replace the missing path. |
| P1 | bricodepot.ro | timeout | bormasina bosch | Verify the current shop and obtain a store-specific catalog with stock. |
| P1 | carturesti.ro | blocked 403 | harry potter | Request an approved export with ISBN and edition. |
| P1 | ccc.eu | redirect_declined 302 unapproved_path | adidas samba | Verify the canonical Romanian host and search path before allowing it. |
| P1 | decathlon.ro | blocked 403 | bicicleta mtb | Request an approved export with size and colour stock. |
| P1 | deichmann.com | http_error 404 | pantofi sport | Confirm the Romanian search form action and replace the missing path. |
| P1 | douglas.ro | blocked 403 | parfum dama | Request an approved export with volume and concentration. |
| P1 | drmax.ro | blocked 403 | sampon | Request an approved export with non-prescription personal care and pack size. |
| P1 | egradini.ro | timeout | masina de tuns iarba | Measure first byte and body size on one permitted request. Seek a feed if slow. |
| P1 | elefant.ro | http_error 503 | harry potter | Check service recovery before retesting the search route. |
| P1 | epiesa.ro | eligible 200 | filtru ulei (unavailable), placute frana (rate_limited) | Respect cooldown, cache repeated queries and seek approved access if limits persist. |
| P1 | f64.ro | invalid_response 200 | camera foto sony | Inspect content type and body limits before updating the parser. |
| P1 | farmec.ro | http_error 404 | parfum dama | Request a catalog export or verify rendered cards on the JS storefront. |
| P1 | fashionhouse.ro | http_error 404 | pantofi | Confirm the Romanian search form action and replace the missing path. |
| P1 | ferex.ro | http_error 404 | bormasina bosch | Confirm a Romanian shop exists before sourcing from article pages. |
| P1 | helpnet.ro | blocked 403 | sampon | Request an approved export with non-prescription personal care and pack size. |
| P1 | hervis.ro | redirect_declined 301 external_host | bicicleta mtb | Verify the canonical Romanian host and search path before allowing it. |
| P1 | intersport.ro | blocked 403 | adidas | Request an approved export with size and colour stock. |
| P1 | jdsports.ro | http_error 404 | adidas samba | Confirm the Romanian search form action and replace the missing path. |
| P1 | jysk.ro | no_eligible 200 | canapea extensibila (unmatched), masa dining (unmatched) | Check Romanian category links and match dimensions on visible product cards. |
| P1 | leroymerlin.ro | blocked 403 | bormasina bosch | Request an approved export with pack units and delivery region. |
| P1 | mathaus.ro | blocked 403 | bormasina bosch | Request an approved export with pack units and delivery region. |
| P1 | mediagalaxy.ro | timeout | iphone 16 | Confirm the catalog endpoint with the retailer or request a priced export. |
| P1 | mezoni.ro | no_eligible 200 | canapea extensibila (parser_failure), masa dining (parser_failure) | Obtain rendered product cards or a catalog export. Ignore empty Vue templates. |
| P1 | noriel.ro | blocked 403 | lego | Request an approved export with set number and edition. |
| P1 | notino.ro | blocked 403 | parfum dama | Request an approved export with volume and concentration. |
| P1 | okian.ro | transport_error | harry potter | Check TLS chain and connection from the deployment region. |
| P1 | pieseauto.ro | redirect_declined 302 unapproved_path | anvelope 205 55 r16 | Verify the canonical Romanian host and search path before allowing it. |
| P1 | sephora.ro | blocked 403 | parfum dama | Request an approved export with volume and concentration. |
| P1 | sizeer.ro | http_error 500 | adidas samba | Check service recovery before retesting the search route. |
| P1 | somproduct.ro | timeout | canapea extensibila | Measure first byte and body size on one permitted request. Seek a feed if slow. |
| P1 | sportano.ro | eligible 200 | bicicleta mtb (parser_failure), adidas running (parser_failure) | Compare card markup against the audit fixture and test stock by size. |
| P1 | sportisimo.ro | blocked 403 | bicicleta mtb | Request an approved export with size and colour stock. |
| P1 | unixauto.ro | http_error 404 | anvelope 205 55 r16 | Locate a parts catalog with OEM numbers. Ignore promotional tiles. |
| P1 | vexio.ro | blocked 403 | iphone 15 pro | Request an approved export with EAN, model and stock. |
| P1 | xxxlutz.ro | blocked 403 | canapea extensibila | Request an approved export with pack units and delivery region. |
| P1 | itgalaxy.ro | eligible 200 | lenovo v15 (12), iphone 15 512gb (unmatched) | Verify the 512 GB variant against current stock. |
| P1 | makeup.ro | eligible 200 | parfum dama (1), parfum barbati (unmatched) | Check fragrance gender categories and volume-specific stock. |
| P1 | mobexpert.ro | eligible 200 | canapea extensibila (13), masa dining (unmatched) | Try Romanian dining table synonyms and check dimensions. |
| P1 | petmart.ro | eligible 200 | hrana caine (3), hrana pisici (unmatched) | Check cat food category, pack weight and species. |
| P1 | playbike.ro | eligible 200 | bicicleta mtb (5), bicicleta cross (unmatched) | Check cross bikes by frame size and model. |
| P1 | springfarma.com | eligible 200 | sampon (3), parfum barbati (unmatched) | Use another personal care query and verify pack volume. |
| P2 | badabum.ro | dns_error | iphone 15 pro | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | bricksdepot.ro | dns_error | lego | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | musicshop.ro | skipped previous validation found a domain for sale | held | Keep parked domain excluded until ownership and catalog are verified. |
| P2 | roata.ro | dns_error | anvelope | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | tenis-shop.ro | dns_error | racheta tenis | Hold requests until DNS, TLS and merchant identity are verified. |
| P2 | animax.ro | eligible 200 | hrana caine (30), hrana pisici (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | bonami.ro | eligible 200 | canapea extensibila (4), masa dining (8) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | bookzone.ro | parser_failure 200 | harry potter (2), dune (5) | Map further title and author pages. Verify edition by ISBN. |
| P2 | buzzsneakers.ro | eligible 200 | adidas samba (4), nike air force (9) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | cel.ro | eligible 200 | ssd samsung 1tb (13), laptop lenovo (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | dormeo.ro | http_error 404 | saltea (16), perna (18) | Extend category mappings and verify mattress dimensions. |
| P2 | electronic-star.ro | eligible 200 | boxe active (4), microfon (11) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | epantofi.ro | eligible 200 | adidas samba (29), nike air force (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | epetshop.ro | eligible 200 | hrana caine (24), hrana pisici (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | esteto.ro | http_error 404 | parfum dama (30), sampon (30) | Verify bottle volume and exclude testers. |
| P2 | fashiondays.ro | eligible 200 | adidas samba (29), nike air force (20) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | footshop.ro | redirect_declined 302 unapproved_path | adidas samba (24), nike air force (24) | Check the new search path with a specific shoe size. |
| P2 | forit.ro | eligible 200 | ssd samsung 1tb (13), ssd kingston 1tb (8) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | gymbeam.ro | eligible 200 | whey (16), creatina (16) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | hornbach.ro | eligible 200 | bormasina bosch (7), surubelnita bosch (1) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | ikea.com | parser_failure 200 | canapea extensibila (18), noptiera (16) | Expand mapped categories and verify dimensions and local stock. |
| P2 | kondela.ro | eligible 200 | canapea extensibila (30), masa dining (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | librarie.net | eligible 200 | harry potter (28), dune (28) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | libris.ro | eligible 200 | harry potter (12), dune (12) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | mcmusic.ro | eligible 200 | chitara electrica (19), pian digital (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | miculmester.ro | eligible 200 | agrotextil (11), folie antiburuieni (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | modivo.ro | eligible 200 | adidas samba (29), nike air force (16) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | modlet.ro | eligible 200 | pantofi sport dama (30), sandale dama (30) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | nemira.ro | eligible 200 | dune (12), jocurile foamei (6) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | nichiduta.ro | price_requires_second_request 200 | carucior sport (30), scaun auto (30) | Measure detail request costs and cache verified SKU prices. |
| P2 | petguru.ro | eligible 200 | hrana caine (13), hrana pisici (11) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | petmax.ro | eligible 200 | hrana caine (24), hrana pisici (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | photosetup.ro | eligible 200 | sony a7 (9), canon eos (15) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | pravaliacucarti.ro | eligible 200 | harry potter (18), dune (3) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | redgoblin.ro | eligible 200 | joc de societate (15), lego (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | regatuljocurilor.ro | parser_failure 200 | catan (2), puzzle (7) | Check language and edition. Exclude sidebar recommendations. |
| P2 | scule.ro | eligible 200 | bormasina bosch (21), bosch gsb (9) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | senia.ro | eligible 200 | chitara electrica (2), pian digital (11) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | sneakerindustry.ro | eligible 200 | adidas samba (1), nike air force (4) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | soundcreation.ro | no_eligible 200 | chitara electrica (30), pian digital (30) | Compare displayed price with cart price and stock on another instrument family. |
| P2 | sportvision.ro | no_eligible 200 | adidas (10), adidas running (2) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | thehome.ro | eligible 200 | canapea extensibila (24), masa dining (24) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | thomann.de | eligible 200 | yamaha p-45 (5), fender stratocaster (3) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | zalando.ro | eligible 200 | adidas samba (24), nike air force (23) | Check the cheapest matching SKU against seller stock and delivery. |
| P2 | zeedo.ro | http_error 404 | chitara electrica (30), microfon (26) | Verify instrument model links on the mapped Zeedo Shop categories. |
| P2 | zooplus.ro | eligible 200 | royal canin (30), purina pro plan (30) | Check the cheapest matching SKU against seller stock and delivery. |
