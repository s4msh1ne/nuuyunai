# People's Party website — extracted embedded data

Source: user-provided HTML file `Pasted text(2).txt`, titled “อนุกรรมาธิการมลพิษทางน้ำข้ามแดน”.
Extraction method: parsed JSON-compatible JavaScript constants embedded in the HTML. No external website/API was queried.

## Files
- `geo.json` — map geometry and geographic context: country outlines, rivers, mines, feeders, camera positions, provinces, labels and annotations.
- `monitor.json` — water/sediment monitoring categories, rounds/dates, monitoring points, measurements and mine legend.
- `monitor_measurements.csv` — one row per monitoring point/round/parameter.
- `agri.json` / `agricultural_produce_tests.csv` — agricultural produce heavy-metal test records.
- `agrisoil.json` / `soil_rice_tests.csv` — soil and rice test stations, values, units, standards and exceedance flags.
- `mineral.json` / `mineral_trade_records.csv` — mineral-trade map nodes and trade records.
- `arsp.json` — provincial summary values for the seven listed provinces.

## Record counts
- Monitoring points: 3460
- Monitoring categories: 6
- Expanded monitoring parameter rows: 2064
- Agricultural produce records: 88
- Soil/rice stations: 40
- Mineral trade records: 2007
- Mineral map nodes: 24
- Province summaries: 7

## Interpretation notes
- These are the values embedded in the supplied HTML, not independently verified factual claims.
- Preserve original Thai strings, values, units, dates and flags. Verify the website's source labels and standards before using values in research or publication.
- `ND` / `nd` is retained as text; it must not be treated as zero.
- Some fields describe map geometry or presentation metadata rather than measured environmental data.
- The HTML also contains CSS, UI labels, interactions and chart calculations; these are not duplicated as datasets in this package.
