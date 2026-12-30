# Broadband Atlas

<!-- coolcode:guide -->
Follow Highway 101 between Lower Sackville and Yarmouth. Swap carriers to see what a second plan would add. Unmatched intervals break every gap.
Try Margaretsville, NS to compare Eastlink and Rogers within 1.5 km. Choose roads listing both providers or just one of the pair. The ISP Roads file groups mobile generations together and leaves speed blank. Regional totals compare dated exports.
Try Halifax, NS or Langley, BC. For coordinates, check the province. If a search returns no cells we offer nearby regions based on the public community list. Build a location report to compare coverage, nearby projects, spectrum records and provincial pricing. Grid-centre distances and area coverage estimates do not confirm service or speeds at a particular address.
Open a grid cell to follow its reported 50/10 coverage band across saved map editions. The first edition is a baseline.
On the U.S. map, compare the percentage of residential units with reported fixed broadband. Choose a speed, technology and state. Switch between rural and urban areas, or inspect the original provider filing counts. Follow the FCC map for availability at an address.
<!-- /coolcode:guide -->

## Follow Highway 101

[Compare two carriers along Highway 101](https://coolcode.ca/broadbandatlas/highway-101/). Select a direction and primary provider. The second-only group gives the added listed length. Filter and print or export the table, or visit an individual road. A local Signal Walk JSON report can be attached to the selected stretch for a manual comparison only. Its relative times provide no location. It stays in memory and is excluded from links, CSV and print.

The 3 December 2026 ISED snapshot matched 300,764 of 308,789 m westbound. Eastlink lacked a listing for 2,200 m of matched road, with a longest stretch of 550 m. Rogers listed those stretches. The remaining 8,025 m have no unambiguous match. Eastbound the comparable totals are 301,930 of 308,755 m, with 2,175 m added by Rogers. These are approximations of provider listings, not measured coverage.

The fixed provincial line comes from [Nova Scotia Road Network](https://data.novascotia.ca/Roads-Driving-and-Transport/Nova-Scotia-Road-Network-NSRN-/484g-adjn), dated 5 December 2026, under the [Nova Scotia Open Government Licence](https://novascotia.ca/opendata/licence.asp). To rebuild it, download JSON from /resource/484g-adjn.json with the SoQL filter `street like 'Highway 101%'` and limit 50000. Call `scripts.highway101.reference(path, 'YYYY-MM-DD')` after reviewing the mainline, direction and exit connections. Endpoint joins are rounded to five decimals. Both directions use the provincial one-way attributes. At Exit 5 the off-ramp joins about 44.27 km westbound and 263.40 km eastbound from the respective origins. Ramps are excluded.

Every build samples the reference line every 25 m against the current ISED tiles. Candidates must align within about 20 degrees and 12 m. Conflicting providers within 2 m of the best distance are unresolved. Short stretches, junctions and close parallel roads carry extra uncertainty. Each record stores the first sampled position. The dated fallback and comparison baseline is in web/highway-101/baseline.json. Changes use only overlapping matched lengths on the same reference line.

## Compare two mobile providers

Open the [Margaretsville, Nova Scotia comparison](https://coolcode.ca/broadbandatlas/#region=NS&lat=45.04708&lon=-65.06342&mobile=606760&first=Eastlink&second=Rogers). In the December 3, 2026 export, 50 segments with at least one mobile listing came within 1.5 km of 45.04708, −65.06342. Of those, five listed both Eastlink and Rogers, 12 listed Eastlink without Rogers, 17 listed Rogers without Eastlink and 16 listed neither. Eastlink appeared on 17 of 50 segments (34%) and Rogers on 22 of 50 (44%). Other providers may appear in any of these groups.

Choose another community, coordinate pair or grid centre and open **Which mobile providers list the same roads?** The provider choices cover the regional file. Comparing two providers retains the denominator across filters. Each road counts once regardless of length. Shares describe nearby segments with at least one mobile listing. The source does not quantify road distance covered, residents served, subscriber share, reception at a home or measured performance.

Tap a comparison group and export the shown roads. The CSV includes every matching regional road ID, including those beyond the 20 visible list entries. It gives the provider names, approximate distance, comparison, local denominator, regional export date, archive hash, licence credit and catalogue URL. A segment link includes the search coordinates, both selected names, group and a short edition fingerprint. A later refresh can change the results. The app flags a saved link from another export.

## Check the official mobile source

- [ISED ISP Roads](https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9/resource/49dbc541-227e-4462-9bf9-b50f60053e44) is a bilingual GeoPackage resource published on May 28, 2026 under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Contains information licensed under the Open Government Licence – Canada. The [ZIP download](https://ised-isde.canada.ca/app/scr/sittibc/web/api/openData/ISProads_routesFSI.zip) can change at the same address.
- Open `NS.gpkg` from that ZIP. In `ISProads_routesFSI`, filter `road_id_route = 606760` and `technology = 'Mobile Wireless'`. The December export lists Bell, Eastlink, Rogers and Telus in `name_nom`. All 15,117,061 Mobile Wireless rows across the 13 files have an empty `speed_vitesse`. They represent 5,072,664 distinct regional road IDs. No per-provider LTE, 5G or speed split is available in this layer.
- The [ISED map guide](https://ised-isde.canada.ca/site/high-speed-internet-canada/en/high-speed-internet-all-canadians/universal-broadband-fund/national-broadband-data-information) explains the mobile display. The [national catalogue](https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9) did not list a separate ISP Roads dictionary or downloadable prior editions when checked on December 18, 2026. The [NBD Roads dictionary](https://ised-isde.canada.ca/app/scr/sittibc/web/api/openData/NBD-Roads-Data_dictionary_e.txt) describes another product with `NGD_UID` and `NGD_SUBID`. Its thresholds cannot establish a particular mobile operator’s speeds.

The [road index](https://coolcode.ca/broadbandatlas/data/mobile/index.json) contains the current providers, tile names, raw ZIP fingerprint and regional history. The initial regional counts come from the December 17, 2026 CoolCode index, whose regional source files dated from May 13 (May 29 for Nova Scotia). Only source rows and unique segment totals survive for that snapshot. Per-provider segment totals start with the December 3 export processed on December 18. No intervening editions are assumed. The dates refer to exports and processing. Changes in counts can reflect revised filings, identifiers or road geography. The historical tables do not establish network changes at particular addresses.

## Checking Canadian location searches

Names can include province codes or province names. Accents and curly apostrophes are accepted. An unqualified name favours the chosen province. If that province contains more than one exact match, choose the intended coordinates. No province is inferred from coordinates. An empty search can suggest other regions with named communities inside the same radius. These suggestions use the existing community index, never a separate geocoder. Neither an empty grid search nor a missing name establishes a lack of internet service. Invalid searches hide the previous results and disable their export.

Run `node --test tests/*.test.mjs` for search regressions. On the built site, check at narrow and wide widths. Search `44.65, -63.58` with British Columbia selected and a radius of 35 km, then follow the Nova Scotia suggestion. Compare `Halifax, NS` with `Langley, BC`, open a grid cell and verify that providers are listed under their specific technology. Submit an unknown community and verify that the old province’s cells, report and CSV action are unavailable. Search `Richmond, ON` and choose between the published coordinates. Reopen the resulting URL to check the selection.

## U.S. broadband reporting editions

Open [U.S. map](https://coolcode.ca/broadbandatlas/us-editions/) in the navigation above the main tool.

The [FCC Broadband Data Collection public map API](https://help.bdc.fcc.gov/hc/en-us/articles/6789299021723-Key-Reference-Documents) is checked during the Pages build. `scripts/fcc_editions.py` calls `GET /api/public/map/listAsOfDates` on broadbandmap.fcc.gov. GitHub supplies the BDC account username in the `username` header from `FCC_BDC_USERNAME` and the public download token in `hash_value` from `FCC_BDC_API_TOKEN`.

The public subset at `sources/fcc-editions.json` contains FCC data types and as-of dates. Join by both fields when selecting FCC editions for a U.S. coverage tool. The Canadian map, speed tiers and coverage history continue to use ISED definitions. The default U.S. view uses the FCC fixed broadband summary by geography. The collector reads the Summary / Other Geographies file via GET /api/public/map/downloads/downloadFile/availability/{file_id}. It keeps state residential fractions by area, technology and speed. Each denominator is the FCC residential unit count for that state and area. The separate filing view reads the latest fixed State / Location Coverage manifest from GET /api/public/map/downloads/listAvailabilityData/{as_of_date}. It groups record_count by state FIPS and technology, with unique file IDs. One location may appear for multiple providers. The shareable view selects both state and technology. State outlines use U.S. Census Bureau geography via U.S. Atlas.

Broadband Atlas joins reported household coverage, provider technologies, and mapped project layers in one browser. Search by community, coordinates or hexagon ID, inspect individual cells, combine filters, and export matching records. Langley and Halifax shortcuts start a 35 km browse. All provinces and territories are available. Radius searches are scoped to the selected province or territory.

## Build and run

```sh
python3 -m pip install -r requirements.txt
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. For a repeat build, pass `--coverage`, `--grid` and `--leaflet` with saved upstream archives. The GitHub Pages workflow tests, builds, and deploys on pushes, manual dispatch, and monthly refreshes. It preserves the last live snapshot if an upstream download or schema check fails.

## Sources

- [ISED National Broadband Data](https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9) provides the 50/10 Mbps coverage bands, community points, provider/technology entries, and project layers. Projects without a published household coverage estimate can still be inspected. The atlas presents programme flags and links to the funding agencies' project lists.
- [Canadian hex grid](https://open.canada.ca/data/en/dataset/4129e42c-bfa6-40f1-9b2a-19dc04136bb4) provides centre coordinates joined by the official cell identifier. Community region assignments use the nearest grid centre. Map dots and distances use cell centres. The grid and coverage archives have separate dates.
- [OpenStreetMap](https://www.openstreetmap.org/copyright) supplies optional background tiles. Leaflet is checked against a pinned npm package checksum and served locally.
- Broadband and geographic data contain information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada).

Coverage bands are area estimates. Availability at an address, measured speeds, and project completion require separate checks. A single cell may have several overlapping programme flags.

## Location evidence report

Search for a community, coordinates, or grid ID and choose **Build location report**. A grid result also offers **Report from this grid centre**. The report compares the nearest or selected ISED broadband cell and nearby project layers with fixed-service and terrestrial records from Spectrum Atlas and CRTC 50/10 Mbps pricing from Telecom Pulse. Use **Print or save PDF** for a copy, or share the browser URL to reopen the report.

The report labels the source dates and geographic scope of each layer. Project counts refer to grid cells. Spectrum Atlas supplies BC and NS extracts only. CRTC prices describe sampled rural and urban markets and use the latest year with both provincial and national data for a market when available. The two companion snapshots are requested from the same CoolCode site, with independent fallbacks if either source is unavailable.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [pages.yml](.github/workflows/pages.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/broadbandatlas/actions) with the published timestamps in the [target list](https://github.com/jsdyer/jsdyer.github.io/blob/main/services/refresh-watchdog/targets.json).
<!-- /schedule-reliability -->

## Expand or customize

The monthly Pages build also downloads [ISED ISP Roads](https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9/resource/49dbc541-227e-4462-9bf9-b50f60053e44). Allow several GB of temporary space. Supply --roads with the ZIP for a repeat build. The build reads one province at a time, checks provider geometry agreement, converts the source projection with pyproj, rounds coordinates to five decimals and groups only Mobile Wireless records by regional road ID. New technologies, populated mobile speed fields or unsupported geometry stop publication for review. File modification dates are export dates. A successful build replaces the detailed road layer. Use `python3 scripts/build.py --retain` to append observed regional totals in `history/mobile.json` and household grid changes in the separate compressed grid history. A repeated ZIP checksum keeps the first processing date. A changed checksum can retain a revision with the same export date. Regressing dates, incomplete regions or large count losses stop publication for review. Review both histories after source changes. Never remove a baseline solely to force a build to pass.

The index stores source dates, counts and SHA-256. Nearby tiles are requested on demand. Search points and links can identify a location. Tile requests reveal a general area to the host and, when backgrounds are on, OpenStreetMap. Distances use a local planar approximation to the nearest line edge within 1.5 km. The list shows the nearest 20 matches and the map draws all matches. Roads without mobile entries are absent. Several brands on one road can share infrastructure. No speed, generation, signal quality or individual household service is inferred.

Edit scripts/roads.py and web/mobile.mjs together if the schema, coordinate precision, tile dimensions or search radius changes. Keep the search neighbourhood wide enough for segments crossing tile edges. Run `python3 -m unittest discover -s tests` and `node --test tests/*.test.mjs`, build, preview dist and push main. Verify the comparison example, grouped totals, CSV, saved link and regional history on desktop and phone before and after publishing. Workflow dispatch also refreshes the data. A failed build keeps the prior deployment.

### First coverage result

A community or coordinate search shows the nearest matching grid centre, its distance, estimated 50/10 household coverage and number of distinct listed providers. Active filters can change which cell is nearest. The grid details button returns to that result even after exploring another point. Grid links open the selected cell directly. The map and its table still show all matches. Confirm service for a particular address with a provider.
