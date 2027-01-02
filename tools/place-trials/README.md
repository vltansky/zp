# Космос and Бабурка reconstruction trials

The [recorded results](results/) come from revision `c3608f8d`. This is a local experiment. It leaves the scene, production workflow and historical observations unchanged.

## Reproduce

Start at the project root with Node 24 and the usual project dependencies installed. Install the two optional analysis libraries only in this tool's directory.

```sh
npm install --prefix tools/place-trials --ignore-scripts --no-package-lock --no-audit --no-fund
node tools/place-trials/run.mjs
```

Each run prints a new temporary folder. Keep it private because full inspection reports may reference local photographs. Run a second time to check timing variability. Compare records and poses before comparing times. The runner fails on mismatched data or sample locations. The checked-in files contain aggregates only. Current map data, reference archives, temporary paths and machine load can affect results.

## Recorded results

| Experiment | Космос | Бабурка |
| --- | ---: | ---: |
| Raw buildings in the survey window | 2,590 | 1,657 |
| Four separate inspections → one list, seconds | 24.46 → 6.20 | 24.31 → 6.11 |
| Median distance in metres within groups, source order → hybrid | 120 → 48 | 285 → 111 |
| Correct floor counts on hidden residential map labels | 158 → 173 of 222 | 114 → 150 of 223 |
| Mean gzip bytes per cold view, district → 512 m tiles | 102,561 → 21,155 | 85,044 → 5,427 |

The [Космос window](../../docs/places/kosmos.md) uses the first vertex. [Бабурка](../../qa/cityInspect.mjs) uses the mean of footprint vertices. These are survey windows, not official district borders.

### Inspect and count tokens

The [first run](results/batch.json) had some overlapping processes across districts. The [serial repeat](results/repeat.json) took 48.78 seconds for eight individual commands and 6.24 seconds for one list. The same eight records, 17 observations and 14 candidate camera poses survived. Three buildings had no automatic camera in either mode. These are handpicked examples. Times exclude rendering, editing and review.

[Token counts](results/tokens.json) use o200k_base, with individual outputs first and combined outputs second. The shorter terminal summary omitted details. Reading all formatted JSON increased input from 12,888 to 13,278 tokens. Minifying the eight records kept all their fields in 9,901 tokens. The 3,263-token projection kept observations but omitted fields such as outlines. These are input estimates, not billing measurements.

### Group work

[Grouping results](results/geo.json) compare groups of up to eight, including H3 resolution 10, 130 m squares and nearest neighbours. Greedy grouping starts with the westernmost remaining building and takes up to seven closest neighbours. Hybrid grouping first sorts buildings with observations by first evidence filename and x, then runs greedy grouping on the rest. Distances are between centres within each group. Each distinct evidence file counts once per group. Only 36 and 43 buildings had matching files, so this approximates repeated reading.

### Transfer floor estimates

[Family results](results/family.json) hide the target height and level count and exclude the same 250 m square. The baseline uses floorGuesses and falls back to five floors for apartments and two otherwise. The alternative prioritizes three unanimous examples of compatible type with area, long side and effective depth each within a factor of 1.15. See `mapped.flats.priority`. Several variants used the same sample. Historical labels showed no accuracy gain. One 14-storey building was estimated at two floors. Use matches only as review candidates.

### Estimate streaming payloads

[Tile results](results/tiles.json) simulate four headings at each sampled road point using the game's mobile page selection. The reference set includes all building bounding boxes touching selected pages. Storing each building in every intersected 512 m tile avoided misses but increased total compressed bytes by 15% and 29%. Centre-only placement lost boundary records. This measures gzip payloads only. It excludes PMTiles runtime, network overhead, FPS and warm caches.
