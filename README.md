# AI starts in a mine, not in the cloud: cobalt at Kolwezi

A small story webmap for **WG 2: AI Supply Chains**. It looks at one place in the chain, the first one: the copper and cobalt mines of Kolwezi, Lualaba, DR Congo. It uses **symbolic realism**: a realistic raster base, with symbols placed on it to show the costs the image alone can't.

![Cover](screenshots/0-cover.png)

![Where the pit meets the houses](screenshots/2-homes-to-pit.png)

**Layout:** an ArcGIS StoryMap-style scroll. The map is fixed and full screen, and story cards float over it as you scroll. Each card sets the camera and the emphasis. There is no side panel and no legend box. Each symbol's meaning sits in the sentence that introduces it, with a small inline key.

## Run it

It's plain HTML, CSS and JS with no build step and no API key.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

GitHub Pages is set up in `.github/workflows/pages.yml`. Turn it on under **Settings → Pages → Source: GitHub Actions**. On a free account, Pages needs the repository to be public.

## The idea: symbolic realism

| Layer | Role | How it's done |
|---|---|---|
| **Realistic** | The evidence: the ground as it looks | Sentinel-2 true colour (10 m) from 2017 and 2025, draped on terrain. Toned down with `raster-saturation -0.45` and `raster-brightness-max 0.78` so the symbols lead. |
| **Symbolic** | The argument: what the image hides or can't resolve | A few outlines and fills. Each colour has one meaning. |
| **Isotype** | The people | Artisanal miners are too small to see at 10 m, so a figure symbol stands in for them (1 figure = 100 people). |

### Principles applied

Each principle is written as the principle, then the decision compared with an alternative, then how it's done.

1. **Hierarchy: the base recedes and the message leads.** The imagery stays recognisable but loses saturation and brightness, unlike a full-colour satellite basemap that competes with everything. The 40 m context outside the study frame is darker still, so the 10 m frame reads as the subject.
2. **One colour, one meaning.** Orange means extraction, red hatching means homes lost, cyan means water, and white dashes mean tailings. This avoids a rainbow of categories. Red appears in only one place, so it reads as the alarm.
3. **Emphasis by stop, not by removal.** At each scroll section, the active symbol group is at full strength and the others fade to 25%. The reader keeps the context but knows where to look.
4. **Show change with the same pixels.** A 2017 and 2025 swipe uses two synced MapLibre maps instead of an interpreted change layer, so the reader can check the claim.
5. **Make the limit of realism visible.** Stop 4 zooms into the 10 m pixels, using `raster-resampling: nearest` and a 10 m grid. This shows why people need a symbol: a shaft is about 1 m wide.
6. **Honesty.** Outlines are approximate and labelled that way. The ponds are judged by colour. The red area is a reading of the imagery, not a concession boundary. The terrain model is older than the pits.

## Story sections (scroll)

Every card title is a blunt "X, not Y" statement that leads with the fact.

0. **Cover and overview.** The title over the map, then the frame, the city and the mine belt.
1. **The mine belt.** 2017 vs 2025 swipe. Developers: disclosure down to the mine.
2. **Where the pit meets the houses.** Built-up land that became pit, and Amnesty's findings on Cité Gécamines. Deployers: supplier audits that include evictions.
3. **Water that changes colour.** Process and tailings ponds. Environmental reporting that reaches the mine.
4. **Labour you cannot see from orbit.** The pixel limit, an isotype of about 2,000 Kasulo miners, and the share of cobalt mined by hand. Consumers: ask for traceability.
5. **Out of frame.** Routes to the ports, the supply-chain strip, and one lever for each of the three WG2 actor groups.

## Data and method

| File | What | How |
|---|---|---|
| `img/s2-2025.jpg` | Sentinel-2 L2A TCI, 13 Jul 2025, tile 35LLJ (`S2B_35LLJ_20250713_0_L2A`, cloud 0.006%) | Read from the Sentinel-2 COGs on AWS, reprojected to EPSG:3857, 10 m, bounds 25.33–25.56 E, 10.65–10.80 S |
| `img/s2-2017.jpg` | Same, 15 Jul 2017 (`S2B_35LLJ_20170715_0_L2A`) | Same |
| `img/context-2025.jpg` | Same scene at 40 m, wider bounds | Same |
| `data/disturbed-2025.geojson` | Bare, mined ground in 2025 | Brightness threshold on the 2025 image, smoothed, airport removed, merged with hand outlines |
| `data/features.geojson` | Pits, ponds, tailings, and land taken 2017→2025 | Hand-digitised on the 10 m images. "Taken" = pit in 2025 minus pit in 2017 |
| Terrain | AWS Terrain Tiles (Terrarium) | Loaded at runtime. Its source elevation is older than today's pits. |

`scripts/` holds the processing scripts as a record (Python with rasterio, shapely and OpenCV). Paths inside them point to a scratch folder.

Contains modified Copernicus Sentinel data 2017, 2025.

## Sources for the text

- WG 2 brief, *AI Supply Chains: Uncovering and Addressing the Hidden Costs of AI Development*.
- Amnesty International and IBGDH (2023), *Powering Change or Business as Usual? Forced evictions at industrial cobalt and copper mines in the DRC*. <https://www.amnesty.org/en/latest/news/2023/09/drc-cobalt-and-copper-mining-for-batteries-leading-to-human-rights-abuses/>
- Pole Institute for EGC / Pact (2021), *Socio-economic baseline study, Kasulo, Kolwezi*. It cites Carter & Sturmes (2020) for about 2,000 miners. <https://www.securityhumanrightshub.org/media/pdf/resources/Baseline+Study+Cobalt+ASM+Mining+-+7.28.2021.pdf>
- ABC News (8 Feb 2023), *Cobalt mining transforms a city in the Democratic Republic of Congo*. It reports the 70% DRC share, the OECD 2020 estimate of 18–30% artisanal, and the US DoL 2022 listing. <https://www.goodmorningamerica.com/news/story/cobalt-mining-transforms-city-democratic-republic-congo-satellite-96795773>
- Wikipedia, *Kamoto mine*, for KCC ownership and the KOV and Mashamba East operations; *Kolwezi* for the population (about 573,000 in 2015).

## Limits

- All outlines are approximate (about 10 m, not field-checked). Pit names are not assigned to individual outlines.
- The exact Kasulo site is not mapped. The pixel-grid block in stop 4 is an ordinary part of the city.
- The export routes show direction only.

Built with MapLibre GL JS 4.7.1, which is vendored in `lib/` under its BSD-3 licence.
