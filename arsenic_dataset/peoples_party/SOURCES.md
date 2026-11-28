# Data sources

- `river-stations.json`: transboundary river water (mg/L; source-provided standards, including 0.01 mg/L for arsenic) and sediment (mg/kg; source-provided standards), from the subcommittee website; source-provided exceedance flags are retained.
- `mines.json`: mine locations and methods, from the subcommittee website; mine source attribution is retained from Stimson Center/Planet Labs metadata.
- `context.json` uses Natural Earth 1:10m land and international boundaries (public domain). River centerlines are derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the Open Database License (ODbL 1.0). The OSM relation and way IDs are listed in `scripts/build-site-data.py`.
- `people.json`: residents' urine arsenic (µg/L), reference 100 µg/L (ATSDR); source credit กรมควบคุมโรค.
- `produce.json`: heavy-metal tests in farm produce (mg/kg), Thai Ministry of Public Health and EU standards; extracted from the subcommittee website.
- `soil-rice.json`: soil and rice tests (mg/kg), soil As/Pb 25/400 and rice As/Pb 0.2/0.2; source credit กรมชลประทาน.
- `mineral-trade.json`: mineral imports and exports (million baht and kg; 2569 covers January–August); source credit กรมศุลกากร.
- `districts.json`, `lib/thailand-provinces.json`, and `lib/thailand-province-borders.json` use [GeoThai boundaries v2026.10.23](https://github.com/GeoThai/boundaries/releases/tag/v2026.10.23), derived from OCHA COD-AB and Royal Thai Survey Department data under CC BY 3.0 IGO. The SVG geometry is projected and simplified as one district coverage, then dissolved along province boundaries.
- `arsenic-stations.json`: station coordinates from the repository station registry, matched to the existing arsenic measurements.
