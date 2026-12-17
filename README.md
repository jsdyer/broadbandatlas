# Broadband Atlas

<!-- coolcode:guide -->
Open the mobile road map below the search form. Try Langley or Halifax, tap a road and filter by provider. The ISP Roads file identifies reported mobile availability. It leaves the mobile speed field empty and groups mobile generations together.
Try Halifax, NS or Langley, BC. For coordinates, check the province. If a search returns no cells we offer nearby regions based on the public community list. Build a location report to compare coverage, nearby projects, spectrum records and provincial pricing. Grid-centre distances and area coverage estimates do not confirm service or speeds at a particular address.
Open a grid cell to follow its reported 50/10 coverage band across saved map editions. The first edition is a baseline.
On the U.S. map, compare the percentage of residential units with reported fixed broadband. Choose a speed, technology and state. Switch between rural and urban areas, or inspect the original provider filing counts. Follow the FCC map for availability at an address.
<!-- /coolcode:guide -->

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

Public GitHub repositories can have scheduled workflows disabled after 60 days of inactivity. A separate weekly [schedule guard](.github/workflows/schedule-guard.yml) calls GitHub's enable-workflow API for an explicit list of refresh workflows and itself. It can restore workflows disabled for inactivity, preserves manually disabled workflows, and runs independently of collection failures.

This is an interim mitigation, not a scheduling guarantee: GitHub does not document active-workflow renewal as a permanent exemption, and scheduled runs can be delayed or dropped. A scheduler on our own Linux server is the planned independent trigger. The guard does not collect data, create dummy commits, or change source/check timestamps; successful collection and published data freshness still need monitoring.
<!-- /schedule-reliability -->

## Expand or customize

The monthly Pages build also downloads [ISED ISP Roads](https://open.canada.ca/data/en/dataset/00a331db-121b-445d-b119-35dbbe3eedd9/resource/49dbc541-227e-4462-9bf9-b50f60053e44). Allow several GB of temporary space. Supply --roads with the ZIP for a repeat build. The build reads one province at a time, checks provider geometry agreement, converts the source projection with pyproj, rounds coordinates to five decimals and groups only Mobile Wireless records by regional road ID. New technologies, populated mobile speed fields or unsupported geometry stop publication for review. File modification dates are export dates. The current road layer is replaced on a successful build. The historical grid comparison is separate.

The index stores source dates, counts and SHA-256. Nearby tiles are requested on demand. Search points and links can identify a location. Tile requests reveal a general area to the host and, when backgrounds are on, OpenStreetMap. Distances use a local planar approximation to the nearest line edge within 1.5 km. The list shows the nearest 20 matches and the map draws all matches. Roads without mobile entries are absent. Several brands on one road can share infrastructure. No speed, generation, signal quality or individual household service is inferred.

Edit scripts/roads.py and web/mobile.mjs together if the schema, coordinate precision, tile dimensions or search radius changes. Keep the search neighbourhood wide enough for segments crossing tile edges. Run the Python and Node tests, build, preview dist and push main. Workflow dispatch also refreshes the data. A failed build keeps the prior deployment.
