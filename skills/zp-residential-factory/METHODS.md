# Evidence and reproducibility

## Scope
Run in a stable checkout. Before writing the report, audit.py checks that HEAD and the clean or dirty status still match the start of the run. An already dirty checkout can change while remaining dirty. Use a clean checkout for reproducibility.


The frozen residential inventory at 209f568914fec0bf4f7226c23cd0bd7d7303a88b uses ZP's OSM-derived way IDs and address labels. [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Numeric labels without a street are unresolved. Never join on the number alone.

[Groups](baseline/groups.csv) contains 393 distinct candidates from the first 20 footprint families in the earlier city audit. It is a selection, not a new census. Group 1 is 47 similar five-storey slabs around 68 × 14 m. Family membership alone proves neither a construction series nor a common stair layout. Do not propagate a landmark to neighboring buildings.

[The probe](scripts/probe.mjs) loads the game city and details, applies floor guesses, builds one World and measures near-detail geometry with wall and water checks. Instrumentation exists only inside the in-memory esbuild bundle. Entry data are wall tangent and door center in game coordinates. Counts cover standard entry calls. Check custom hooks, shops, passages, mapped points and physical walkability separately. Balcony calls do not establish open versus enclosed stacks. The fallback can select both long edges of a rectangle because opposite edges have the same parity.

The minimum-area envelope orients the long axis eastward, southward if exactly vertical. A is its clockwise normal in the east/south frame. Requested cameras lie 36 m from the center, or between 18 and 50 m when another outline is in the way. The audit gets the surrounding rings from the same World as the measured doors. Test outline bounds against the full 50 m envelope so distant corners cannot hide a long crossing wall. Both `--yards` and `--slabs` use the packed city, including additional surveyed buildings. The separate sightline check follows that choice from the output files. These are planar checks only. Recheck orientation before reusing old labels after footprint edits. The key is a short hash for blinding only. Duplicate keys, end walls and irregular geometries need separate review.

## Full inventory

Run all groups in one World with a new external output directory.

```sh
python3 -B "$S/scripts/audit.py" "$W/city" --all
```

The group column preserves family membership. Duplicate IDs or blind keys across groups stop the run. For manual geometry, retain the raw standard entry call total in entries but leave entries_A and entries_B blank. An inventory with no safe cameras gets a header-only street.csv.

In model.json each balcony_sites row contains the wall tangent (u, v), horizontal game position (x, z), base elevation and the renderer’s enclosed flag. In review.csv enclosed counts those flags. These are standard apartment balcony calls only. They do not measure actual glazing or historical condition. Archive counts include raw records marked deleted by providers. The report shows their number separately. A nearby record, even if accessible, requires identity and camera checks.

For an offline sensitivity check compare entries with larger_row (keep the larger long-wall count) and module_estimate (longest ring edge divided by the game’s sectionModule for the rendered floor count, rounded to the nearest integer with a minimum of one). These alternatives skip manual footprints, mapped doors, specific profiles and shopfront flags. They are count hypotheses only. Neither chooses a side, models the complete typeDoors eligibility and clearance rules, nor proves an address has a single footprint. Exclude shared addresses from per-way documentary scoring.

### Compare window spacing

Add `--openings` to the audit command for a fresh run. openings.csv records ordinary facade opening calls at near detail, with a zero-based footprint edge, one-based floor, horizontal centre (x, z), sill elevation, width and height in game metres. CSV edge indices refer to the p array in model.json. Match the nearest segment within 15 cm and leave ties or off-wall points blank. The raw opening_sites tuples in model.json start with the renderer’s local shell edge instead. That index can change when the renderer reverses the ring or splits a stepped facade. The remaining fields follow the CSV order starting with floor. Count balcony sites separately because a balcony can own its opening. Specialized shops and bespoke window generators can bypass this hook. Compare only the span visible at the observed camera and detail level. An empty row set cannot establish a blank wall.

The same run writes spacing.csv. Read left and right while facing the wall from outside at the reported compass heading. For each zero-based entrance call, find the closest balcony centre on each side before the next stair or end of the footprint edge. Ignore offsets within 10 cm of the entrance axis. Count ordinary second-floor opening centres strictly between the axes, allowing 20 cm at either boundary. A zero means no intervening calls. Blank values mean no comparable stack or an unresolved edge. A repeated layout identifies a generator pattern. It cannot verify historical windows, balcony glazing or door function.

For a photograph with a clear stair axis, record one CSV row per observed stair with columns `way,reference,left_windows,right_windows`. Use a unique reference within the building, for example a source URL with a frame or stair suffix. Read from the original unmirrored view. Enter zero only when a stack is visible beside the stair. When the nearest stack is identified but an obstruction hides possible intervening windows, use an inclusive range like `1-2` or a positive lower bound like `1+`. Record the reason for the bounds. For a continuous visible run from the stair with no stack yet in frame, only a positive lower bound is supported. Use a blank or `?` for an unreadable side. Each observation is scored once across all allowed counts. A compatible range does not confirm an exact count. Preserve capture date, publication date, attribution and uncertainty in the source ledger.

```sh
python3 skills/zp-residential-factory/scripts/compare_spacing.py /tmp/run /tmp/observed.csv /tmp/comparison.csv
```

Use an audit run with `--openings`. The comparison tests every standard entry on the building against the known sides. A conflicting known side eliminates that call. A missing model value on a required side leaves the call unresolved unless another side excludes it. Compatible calls may include more than one wall. A row is different only if every call is excluded. Observations without a readable side or buildings with no standard entries are unscored. A compatible call cannot establish the wall or prove a historical match. Repeated auction lots often reuse the same photographs. Check the image paths and file hashes before counting independent references.

### Trace balcony selection

Add `--bays` to audit.py to write bays.csv independently of `--openings`.
Each row records one slot that reached the balcony decision. Porch skips
can leave gaps. Read the zero-based slot along the generated shell edge
(`shell_edge`) and use `edge` for the nearest original footprint edge.
The slot centre x,z and span are in metres. A door may be offset from that
centre. Use entry_x and entry_z to join to a unique standard entrance
call at the exact position (call_index, blank if missing or ambiguous).
The door and stair flags describe planning before drawing. Multiple
shell edges can share a footprint edge and restart slot numbering.
Group by (way, wall_run) before comparing consecutive slots. wall_run
is the zero-based invocation of the slot loop within this building and
can skip numbers when no slots are recorded. Require consecutive slot
indices as well as positive apartment_calls for an adjacent pair.
Never combine rows by shell_edge or edge alone. Distinct runs can use
the same values for both, and porch skips can hide intervening slots.

For ordinary walls the third and fourth rules target index 1 modulo 3 or 4.
Street and archive rules have separate layouts. The dovzhenko wall uses a
separate per-floor decision after hasBalcony. The rule identifies the
pattern available even when a guard excludes a slot. Use `selected` for
the actual hasBalcony decision and `apartment_calls` for the number of
apartment balconies drawn at that exact x,z within the building, across
floors. Check for repeated centres before summing. This excludes generic
fittings. Compare with spacing.csv to distinguish a repeated slot pattern
from measured window counts. A pattern alone cannot establish the real
stair layout.

### Compare repeated layouts

The same flag writes patterns.csv, one row per building. For a complete
four-sided trace, the pattern gives storeys and four shell walls in order.
D is a stair door, B a slot with at least one apartment balcony call and
a dot any other recorded slot. A dot does not establish a window. The
starting corner is canonical, so rotating the wall list leaves the string
unchanged. Reflections are not normalized. The pattern ignores dimensions,
materials, glazing, generic fittings and the floor of each balcony.
Members counts equal strings in this run, including the building itself.

A blank pattern with zero members carries a reason in skipped. Keep these
buildings separate. Missing slots, split runs, repeated centres and failed
joins can all make distinct layouts appear equal. Compare each group with
independent address totals before considering a shared change. The same
generated pattern can represent buildings with different stair counts.

The same run also writes end-walls.csv. This compares the two shortest
edges when they are opposite and both remaining sides are at least twice
as long as the wider end. Shorter and longer refer to those two ends,
breaking ties by footprint edge index. Use the edge indices to locate
them. Keep skipped rows out of the comparison.

Stacks count traced bay centres with apartment balcony calls. Calls count
all traced levels. Compare different_stacks with length_delta_m at full
precision. In particular, dense walls straddling a multiple of 3 m can
have different bay counts despite tiny differences in width. Look for
independent end-wall photographs before recommending any change. Opposite
ends can genuinely differ. Zero stacks does not establish a blank wall.

### Check the first and last balcony stacks

With `--bays`, stack-margins.csv keeps each wall run separate, including
runs without apartment balconies. A missing or inconsistent trace carries
a skip reason. A blank footprint edge means the measured centres could
not all be assigned to one footprint edge. Use shell_edge and wall_run
to find the slots in bays.csv.

Read first_gap and last_gap as whole slots before and after the outer
stacks in the renderer's traversal order. They are blank for zero stacks.
The first_calls and last_calls counts cover only the two terminal slots.
When the last slot contains a stack, adjacent_open checks the preceding
slot for a stair, door or apartment stack. It does not check windows,
pipes, tree cover, shops or other obstructions.

For a run with apartment stacks, test whether every third or fourth slot
starting at index one reproduces the observed stack set after excluding
doors and stairs. Only exact matches get a period. Reindex that arithmetic
from the opposite end, keeping the original bays and stair locations
fixed. Compare indexed and reindexed counts and check removed and added
locations even when the totals agree. These are counts of stack positions.
This isolates sensitivity to the starting end. It does not simulate a
reversed footprint or establish which end is correct. Before recommending
a different margin, check a photograph of the specific corner, including
balcony depth and the width of any unbroken strip of wall.

### Trace yard furniture to walks

Include `--yards` on an audit run, with or without `--openings`. This option loads the full production cityPayload for tree, garden and hardscape clearance. Compare the resulting entry calls with the smaller default probe before mixing outputs. The probe records the original Door object while evaluating yardPlan in memory. It joins the walk to its owning building before reporting clotheslines (line), bin sites (bins) and carpet racks (rack). A site may be on another streaming page. Never assign it to the nearest address.

In yards.csv, walk is a zero-based index within the building's connected walks. Coordinates are game metres. An empty walk field means no connected walk, an empty kind means no site observed on this walk. Preserve both when aggregating. The optional entry_call is the zero-based standard entry call within 25 cm of the walk start, blank for missing or ambiguous matches. Changing a stair layout can affect the position and kind of nearby furniture. Recheck the whole shared court, including neighbouring walks. A blank does not rule out custom scenery, another building's sites or real-world furnishings.

A yard run also writes `walk-seats.csv`, one row per connected walk.
The six-metre search is centred on the path or road end. `beyond_start`
counts sites within that circle but more than six metres from the walk
origin. The nearest site may belong to another entrance. Link by way
and walk to `walk-links.csv` with `--openings` before comparing to a
door-centred result. A walk can start away from the door. Site totals
overlap across walks. Do not sum them as unique seats or infer historical
absence from an empty game search.

The same run writes `benches.csv` with one row per standard entry call, or a blank call for a building without any. Count planned entrance, street and mapped bench centres within six metres across cell boundaries. Distance is horizontal. The nearest site's owner and originating door coordinates apply only to entrance seating. Compare both before attributing it. Connected walk starts within one centimetre are counted independently, with the source shown only for a unique match. This tighter threshold tests coordinate reuse, while yards.csv allows an offset. A walk need not result in a seat. Custom benches and draw-time exclusions are outside this planning pass. Avoid inferring actual access, historical furniture or an empty courtyard from these columns.

With both `--yards` and `--openings`, inspect `walk-links.csv` for one row
per connected walk, even when several furniture sites use it. Join on
`way,walk`. The nearest call, traced metal leaf centre and ground-floor
ordinary window centre are independent horizontal distances on this
building. Use the corresponding plan and wall view to confirm a mismatch.
A nearer window can be around a corner. Custom doors can lack a standard
call or a measured leaf.

A unique standard entry within 1 cm with exactly one matching leaf
(same wall direction and within 1 mm of the call) is `aligned`. Otherwise
a call within 1 cm can have an `unresolved leaf`. A single call from 1 cm
to under 25 cm is `near`. Multiple calls under 25 cm are `ambiguous`.
A nearest-distance tie within one micrometre takes precedence and leaves
the call blank. Inspect `offset` at 25 cm or more and `no standard call`
separately. Decisions use unrounded distances. For a split hillside
building, check the walking grid on the full footprint against each
rendered wall run in `bays.csv`. A plan origin does not prove that a
paved path is visible or that the entrance existed in either summer.

Add `--replay` to `--yards --openings` for a read-only fallback route
check. Join `walk-replay.csv` to `walk-links.csv` on `way,walk`. Only
`facade` walks are included. Special wings are held aside. The probe
repeats the point and target tests on the finished World. A failed
control means the original destination did not reproduce within 1 cm.
Check the original planner and build before interpreting a new result.

For a unique nearest standard call, repeat the threshold, frontage and
route checks at that position. Compare the wall edge and road ID. A
junction with multiple possible road IDs is unknown. Check for shared
calls and require at least four metres between the proposed endpoint and
the other original and proposed destinations on that building. This is a
conservative screen. Inspect the door leaf separately. Even a match on
the same road needs a visual check for benches, trees and other obstacles.
The test neither replans furniture nor writes a new route.

### Check tree conflicts

```sh
python3 -B "$S/scripts/canopy.py" "$W/city" "$W/canopy.csv"
```

Run against the same revision as the audit. Each camera uses its recorded reach and looks at the long wall’s supporting plane on the centre axis. Check the span separately, particularly for stepped walls. For custom rays pass a CSV instead of the audit directory, with columns way,key,x,z,target_x,target_z. Use game metres, east and south positive. Keep one key per candidate. Output must be a new external file.

This checks the raw canopy pages in data/trees.json. Each survey centre between camera and target is considered within half the recorded diameter capped at 0.415 times tree height. nearest_m is the minimum perpendicular offset among these centres, blank if none. stem_risk counts offsets under 35 cm. upper_risk counts potential foliage crossings from 1.64 m eye height to an 8 m target, with lower clearance approximated by min(1.4 m, 19.2% of height). Treat the ground as level. The screen misses moved, clipped or separately placed trees, walls and other objects. Check renders before accepting a view. These counts cannot verify historical foliage or entrances.

## Source discovery

Use the variables from [the skill](SKILL.md). The commands below print search URLs offline. Add --fetch only when network access is authorized. Searches prioritize nearby cameras, not identity matches. Public queries send coordinates to the selected provider. Keep the caches local. Inspect and respect terms and image rights before viewing or storing references.

```sh
python3 -B "$S/scripts/archives.py" "$W/run" pastvu --radius 260 --both --limit 19
python3 -B "$S/scripts/archives.py" "$W/run" kartaview --limit 47
python3 -B "$S/scripts/archives.py" "$W/run" commons --radius 135 --limit 47
python3 -B "$S/scripts/archives.py" "$W/run" panoramax --limit 47
```

The --both filter uses the current probe. If the cohort has changed, query all 47. Responses are first pages only. Partial, failed, capped, rate-limited or denied requests are unresolved. Never bypass access limits. Each run skips cached responses for that provider, radius and key. Stop on errors and follow provider backoff. A successful empty query applies only to those bounds. Inspect image direction, acquisition date and line of sight. Mapillary requires authorized access for API searches. Check local reports, archived street panoramas, community galleries, municipal works records and building listings by current and historical street name. A tender naming entrance 4 proves that designation only. Listings can disagree with official records.

The optional image tools require Pillow 10+. They read already available local material. Never commit imagery. For aerial sheets put 256 px Web Mercator tiles at zoom 18 in run/references named LAYER-ROW-COL.jpg. Black margins denote missing data. For street contact sheets use short opaque file stems in a separate external directory. Review full size before deciding.

```sh
(cd "$W/run" && python3 -B "$S/scripts/sheets.py" 11351 20753)
python3 -B "$S/scripts/contacts.py" "$W/street-images"
python3 -B "$S/scripts/audit.py" "$W/scored" --labels "$W/reviewer1.csv" "$W/reviewer2.csv"
```

Each audit creates fresh street templates. Keep completed street observations with the corresponding run. The report reads that directory's street.csv and metadata cache. It does not independently authenticate human annotations.

## Prior results and acceptance

The historical baseline had 19 dual-wall blocks, 23 single-wall triples and five single-wall quadruples. The two aerial label files use [Esri Wayback](https://livingatlas.arcgis.com/wayback/) releases 11351 and 20753, regional imagery dated 2017-08-08 and 2020-03-19 respectively. Of 12 joint calls, nine agreed. Five were consistent, two suggested checking an extra side and two a missing side. The remaining 38 cases were unresolved. These later dates do not establish the target summer of 2015–16.

[Prior source ledger](baseline/sources.csv) records all 47 cases. PastVu links and KartaView frame IDs are nearby candidates only. Initial Google street probes were empty at the tested points. Commons was incomplete. No block had complete independent street proof for both walls. Трегубенка 17 and Перемоги 95Б have conflicting totals relative to ZP. The former's 2017 courtyard report is cited twice in local documentation but represents one source. Дмитра Донцова 10 is a separate storefront lead.

For exact counts require continuous ground-level coverage of both walls, clear identity, period evidence and independent corroboration. Record renovations and temporal uncertainty. Classify each wall as unknown, partial, supported or contradicted. Report any verified discrepancy separately from a fully reconstructed block. Match predictions to independently visible stair bays once each. Calculate precision as TP/(TP+FP) and recall as TP/(TP+FN) only for observable bays and report denominators. No scorable observations means unknown. Preserve negative results and list the next missing view.

### Geographic sensitivity of count estimates

After freezing the comparison totals, supply an external CSV with unique way, document_count and document_url columns. Use only unambiguous building totals. Leave uncertain counts blank or omit their rows. Keep the evidence and output outside Git.

```sh
python3 -B "$S/scripts/transfer.py" "$W/run" "$W/evidence.csv" "$W/transfer.csv" --radius 500
```

This preserves every review row. Among buildings eligible for module_estimate, exclude the target and peers within the chosen metres using a local planar approximation. Require the same inventory group and rendered floor count. Use a count only if at least five documented peers remain and at least 75% agree. Otherwise keep the section estimate. Repeat with larger radii and fresh output filenames. Inspect broken baseline matches as well as gains. Shared document sources and similar developments can correlate errors even across districts. These are exploratory count comparisons. They cannot validate a wall, date or physical bay.

To withhold whole groups together, add `--folds "$W/folds.csv"` to the command above.
Use one row per review way, including unlabelled ways, with columns `way,fold`.
Assign nonempty group labels before checking outcomes. The output includes each
target’s fold. A peer must be outside that fold **and** beyond the radius. The
target count remains available for scoring. Without this option the original
comparison and columns are unchanged.

For spatial testing, put nearby buildings in the same grid square and use the
square ID as the fold. Record the grid origin and spacing. For a single held
cohort, label it `held`, label all other buildings `other`, and evaluate only
the `held` output rows. Check the number of peers. Withholding an entire
architectural family may leave no eligible peers, so the result then measures
section width alone. Report retrospective tests separately from predictions
made before gathering independent evidence.

### Compare with a separate register sample

To exclude the entire audit from voting, start with a run made with
`--context`. Supply an external CSV with one row per unambiguous city
building and columns `way,street,floors,count,source`. Use canonical street
names and a stable source URL specific to the register row. Exclude shared
addresses, duplicates and every record used to score a target. Check aliases
manually. The script rejects overlapping way IDs and repeated source strings
but cannot detect different URLs for a shared record.

```sh
python3 -B "$S/scripts/compare_pool.py" "$W/run" "$W/pool.csv" "$W/votes.csv" --radius 500
```

Targets use the audit input outlines. Peers use city outlines from the same
context. Keep only four-sided peers with opposite lengths close to equal
and similar diagonals (see `rectangle`). Irregular targets retain a row.
Match the game floor count to documented floors, both mean dimensions within
5% of the target and vertex means at least the requested metres apart. A vote
requires at least five supporters on three streets and at least 90% agreement.
There is no fallback. Freeze predictions before joining the scored counts,
report abstentions and compare results at larger radii. Matching dimensions
cannot resolve a documentary conflict or establish a stair location. If peers
and targets use one register, this checks consistency within that source.

### Check survey cameras before rendering

```sh
python3 -B "$S/scripts/sightlines.py" "$W/run" "$W/sightlines.csv"
```

Use a fresh output filename. The original views stay unchanged. The script tests the segment from the standard 36 m position to the building centre against the other footprint rings returned by a fresh game World at the current checkout. Run at the audit revision so resolved shared wings and duplicate shells match the captured scene. It reports the first intersected way and distance (zero if the camera starts inside), then suggests the farthest clear position among 36, 31, 27, 23, 20, 17 and 14 m along the same normal. A blank suggestion requires manual review. Check the actual pose, wall edges and occlusion in the render. This planar screen ignores heights, foliage, props and terrain. It cannot establish visibility or historical absence.

### Check nearby walls at doors and windows

For an audit run with `--openings`, use the same checkout and a fresh filename.

```sh
python3 -B "$S/scripts/sightlines.py" "$W/run" "$W/clearance.csv" --clearance
```

The script uses the packed World for runs containing `yards.csv`. Sample three
parallel rays normal to each standard door (1 m test width) and ordinary window
(full recorded width). The signed offsets are −49%, 0 and +49% of the width
along the normal rotated by a quarter turn from (u, v) to (v, −u). Each ray
starts 2 cm outside the wall to skip shared boundary noise. Distances in metres
are from the wall. A value of 0.02 includes starts inside another footprint.
A blank ray has no hit through 3 m. Only hits are exported, one row per site
and neighbour. Identical window centres with the same width share one row
across floors. Count each (way, kind, index) once before summing count.
Compare against the full model for denominators. Check roof heights, open
passages and the rendered wall before acting. These plan distances cannot
establish a blocked entrance or justify removing any historical window.

### Horizontal service pipes

With `--openings`, inspect `service.csv` for the standard near-detail service pipes.
Each row gives the wall endpoints, vertical interval, number of ground-floor opening
calls on the same wall within 2 cm and span, and number with positive overlap
in elevation. A blank run preserves a building with no such call. Review affected
walls in the game. Pipes project in front of glass. A projection across a window
does not prove mesh intersection or a historical error. This screen excludes
custom fittings, vertical drops, trim, and openings outside the ordinary hook.

The same pass writes `thresholds.csv`, one row per standard entrance and matching
run. It measures the near-detail metal leaf height against the pipe interval
at the door centre on the same face. Inspect `crossing` in a close frontal view.
`clear` only refers to that leaf interval. A canopy or transom can still overlap.
`no standard run` excludes custom pipework. Missing or ambiguous leaf measurements
stay unresolved. Join by way and zero-based call index, not painted door number.

### Balcony slab contacts

```sh
node --test "$S/scripts/slabs.test.mjs"
python3 -B "$S/scripts/audit.py" "$W/contacts" --all --slabs
```

The optional scan loads the full city payload and measures the standard near
apartment balcony slab at its box call. Combine with `--openings` or `--yards`
in a single run. In model.json, slabs lists the measured calls on each building.
The call index is zero-based in balcony_sites. The wall origin is (x,z) at the
bay centre, y is the nominal floor, the tangent is (u,v), and the outward
normal is (−v,u). Width and outer depth are in metres.

slabs.csv lists positive contacts only. Group by (way, call) to count affected
slabs. Each row names a different building's mesh and the number of triangles
intersecting the test box. The triangle count depends on tessellation. It does
not measure severity. Compare the neighbouring wall and roof in the game
before recommending a change. A contact can be a fitting or intended joint.

The broad phase compares the projected slab bounds plus one metre with other
buildings' resolved axis-aligned bounds. Each candidate is built in isolation
at near detail. Test triangles in slab coordinates from 2 cm out to 1 cm
inside the outer edge, inset 1 cm from both ends, between y−0.130 and y−0.002.
The scan omits same-building geometry, custom balconies, detached props and
projections outside the search margin. A solid completely enclosing the box
can have no surface inside it. An empty result cannot verify real clearance.

### Generic balconies beside residential blocks

Add `--fittings` to audit.py for balcony-paths.csv. A generic building beside
a courtyard can receive balconies through `fittings.ts` even when the
apartment counter is zero. The columns count near-detail calls to
`apartmentBalcony` and the generic `balcony` separately. The last column
counts generic calls with the enclosed flag. Each fitting_sites record in
model.json gives wall tangent u,v, centre x,z, elevation y, width and
enclosed flag. These calls do not enter the existing spacing or slab tests.
Custom meshes can use other paths.

For a neighbouring building outside the frozen set, run from the repo root.

    echo '[714010019]' | node skills/zp-residential-factory/scripts/probe.mjs --yards --fittings

The example is the showroom beside Глісерна 18. Confirm the building outline
and use with independent photographs. A shop point inside a block may
identify only a ground-floor tenant.

### Attached footprints

Run `python3 -B skills/zp-residential-factory/scripts/sightlines.py RUN OUTPUT.csv --joints`
from the same checkout as the audit. Use a new external CSV path. The check
compares the selected rings against current World outlines. A row gives a
pair of zero-based edges with coincident spans and interiors on opposite
sides. Distances in metres run from the first vertex of the selected edge
in model.json. A split edge may produce several rows. When both buildings
were selected the joint appears in both directions. Deduplicate by unordered
way pair when counting attached neighbours. Point contacts, nearby walls and
same-side overlaps do not qualify. Use --clearance separately for narrow gaps.
An attachment cannot establish shared use, height or a common stair count.
Check annexes separately and use --fittings when measuring generic balconies.

Use `--near-joints` separately to review rounding and imperfect splits.
This excludes exact joints. Opposing edges must overlap by at least 1 m
along the audited wall, differ by at most 3 degrees and stay within 25 cm
over that overlap. The output includes the largest perpendicular separation
and whether the segment crosses the wall line within the overlap. The
projection is directional. A small gap can be real. Check historical
footprints and records before assigning a staircase to either part.

### Check an external street camera

For upright panorama crops with constant azimuth per column, pass
`--angular` with `--photos`, `--context`, `--project`, `--marks` or `--pixels`.
Use the horizontal angular span of the **source**. Pixel centre x maps to
`heading + ((x + 0.5) / samples - 0.5) * hfov`. The vertical crop offset
does not change the bearing in this projection. Validate the model with
overlapping crops of the same panorama. For example, a turn of 80.52°
moving common features 335 pixels across a 500-pixel preview suggests
120.18°. Check the displacement at multiple columns before transferring
this calibration. Record the mode alongside the camera CSV. The default
remains perspective, including for game screenshots. Never use a raw
panorama column as a game pixel without converting the viewing direction.

Run `python3 -B skills/zp-residential-factory/scripts/sightlines.py RUN OUTPUT.csv --photos CAMERAS.csv`. Use a fresh output file. Supply one row per view with `way,reference,x,z,heading,hfov,samples`. Keep references unique per way. Use city coordinates in metres, compass degrees clockwise from north, horizontal field of view in degrees between 0 and 180 exclusive, and 1–4096 samples. The camera must be outside the target and within 1 km of a target vertex. Preserve the source, date precision and calibration assumptions in your external ledger. Keep alternative headings from one panorama in a single observation group for any accuracy measurement.

The test casts rays through evenly spaced sample centres on a horizontal perspective plane. The central axis is tested separately. If it crosses the target, axis_first and axis_m identify the first footprint along it and the distance in metres. Otherwise both are blank. target_samples counts rays reaching the target before considering blockers. first_samples counts those with no earlier footprint. spans lists contiguous ranges of those samples, zero-based and inclusive. blockers lists intervening IDs and counts. Equal-distance hits are retained as candidates. Treat the spans as a geometric screen only. Elevation, pitch, panorama projection, vegetation, vehicles, temporary structures and pose errors can all change what appears in the image. A blocked ground-level ray can still show upper floors.

### Render a street comparison

Build the trusted checkout with `pnpm build` first. Use a fresh external
directory and the same camera CSV as above, adding `height` in pixels
and `pitch` in degrees up. Set `samples` to the image width. Both
dimensions must be 100–4096 pixels. The helper converts the horizontal
field of view to a vertical one using the requested aspect ratio.

```sh
python3 -B skills/zp-residential-factory/scripts/capture.py RUN CAMERAS.csv NEW_DIRECTORY
```

Use the same footprint options as in the photo check. With a context
audit, `--rendered` checks camera placement against restored inventory
outlines. Add `--neighbours` to accept unique building IDs beyond that
inventory, for example a sign across the street. This changes pose
validation only. Verify the first visible building in the sightline CSV
before assigning a photo to an address.

```sh
python3 -B skills/zp-residential-factory/scripts/capture.py RUN CAMERAS.csv NEW_DIRECTORY --rendered --neighbours
```

Use `--chromium PATH` for an installed Chromium executable. The script
opens the existing standalone build in QA mode, sets clear daylight and
hides UI controls for the screenshot. It writes numbered game PNGs and
a poses.jsonl manifest with the build SHA-256, requests, actual camera
coordinates and errors. Output pitch is in radians and fov is vertical
in degrees. Check the build against the audited revision. This helper
does not rebuild the game or read source photographs.

For a terrace or upper window add an optional `eye_m` column, measured
above the terrain at the lens in game metres. Leave it blank for normal
street captures. This selects photo mode, with heights from 0.22 to 85 m
and absolute pitch at most 1.54 radians (supply degrees in the CSV).
The manifest includes the actual lens height and orientation. A height
error of 1 cm or more rejects the image. `height` still means image pixels.
Identify the building being viewed in `way`. A lens over a different roof
may see through an unfinished shell or sit behind a parapet. Inspect the
result and record alternate positions as separate hypotheses. Plan rays
ignore elevation and cannot decide visibility across a lower roof.

### Match individual viewing directions

When comparing foliage or a specific balcony across lenses, use one row
per pixel. The input columns are `way,reference,point` (a unique triple),
`samples,height,heading,pitch,hfov` for the perspective game frame,
`photo_width,photo_height,photo_heading,photo_pitch,photo_hfov` for an
upright panorama crop, then `column,row` for the input pixel. All angles
here are degrees, headings clockwise from north and pitch positive up.
Use the direction of each actual crop, including any vertical offset.
Convert radians from a capture manifest first. Image coordinates start
at the top left with pixel centres numbered from zero. Retain provenance
columns such as a panorama ID for grouping rotations of a single capture.

```sh
python3 -B skills/zp-residential-factory/scripts/register_pixels.py GAME_POINTS.csv PHOTO_MATCHES.csv
python3 -B skills/zp-residential-factory/scripts/register_pixels.py PHOTO_POINTS.csv GAME_MATCHES.csv --inverse
```

Use `matched_column,matched_row` only when `status=inside`. For a round
trip copy these values into `column,row` before reversing. Do not clamp
outside points to an edge. Directions behind the perspective camera
have no projected coordinates. The conversion assumes square pixels in
the game, constant degrees per pixel on both axes in the photo, no roll
and a common optical centre. An offset between actual cameras introduces
depth-dependent parallax. Even a perfect round trip only checks the ray
conversion, not the building identity or image alignment.

### Traffic occlusion

If a bus or another moving vehicle obscures the wall, keep the original
frame and repeat the same pose in a separate directory with `--no-traffic`.
This selects the game’s existing traffic-off option for the entire batch.
Both modes check the live traffic setting and record it in `live.traffic`.
Label traffic-off comparisons explicitly. A stationary camera can be
geometrically correct while traffic blocks the photograph.

Inspect each frame. A missing image and nonzero exit indicate a failed
pose or capture. Even a valid pose can face the wrong wall. Use a
distinct reference for each trial and retain rejected angles. A matching
screenshot alone cannot confirm that a historical photograph was taken
from that point.

### Check the full frame and individual bays

Use `sightlines.py RUN OUTPUT.csv --context CAMERAS.csv` to screen for
address mix-ups or additional views of neighbours. The output partitions
every frame into inclusive zero-based sample ranges. Each range lists
the nearest packed footprint IDs within 120 m, including rays that miss
the requested building. An “other audit” hit belongs to another way in
this run. A tie retains all first IDs within 0.0000001 m of the nearest
intersection. A camera overlap needs a pose check. No hit in range leaves
the scene unknown. Confirm the address on the image before assigning
features. Do not count the same frame under two search terms as two
independent observations.

Check map search results before assigning photos or records to a building.
Use `sightlines.py RUN OUTPUT.csv --addresses POINTS.csv` with one row per
returned address and columns `way,reference,lon,lat`. Give each attempt
a unique reference within its target way. Supply the returned address
point in decimal degrees, distinct from the search coordinates, panorama
position and routing pins. Keep the source URL, returned title, date and
street aliases keyed to that reference outside Git.

`cover_ids` lists World outlines containing the point, including edges.
`target` means the target alone covers it, `overlap` includes the target
and another outline, `other` hits only other buildings and `outside` hits
none. `target_gap_m` measures the shortest plan distance to the target
in game metres, zero for a covered point. Check the returned house number,
suffix and street history independently even on a unique hit. A nearby
result can belong to a different address. Containment establishes neither
a historical identity nor the subject of a photograph or an entrance count.

For repeated marks on north-up plans use a context run and
`python3 -B skills/zp-residential-factory/scripts/compare_series.py RUN PLANS.csv OUTPUT.csv`.
Supply one row per image with `way,reference,x,z,m_per_px,width,height,centres`.
Here x and z are game metres at the image centre. Supply a positive plan scale,
image dimensions in pixels and space-separated pixel pairs such as
`"200,140 330,140"` measured from the top left. Keep an empty centres field
for a plan with no detections. Assign marks to the target independently
before input. The script reads no imagery or labels.

The smallest image margin around the rendered footprint must exceed
`--padding` (default 10 m). This protects against shifted cartography
clipping the final feature even when the game polygon fits. The test
projects onto the longest edge, reports nearest edges and flags points
more than 3 m outside, fewer than two points, over 5 m cross-axis spread
or any gap outside 18–31 m. These are screening settings for repeated
sections on long nine-storey blocks. Signed distances `start_m` and `end_m`
measure how far the first and last centres sit inside the chosen edge
along its axis. Negative values indicate overshoot. For candidates only,
`uncovered_end` flags either distance at least as large as the shortest
interval, using unrounded distances. Keep the original status and compare
with the subset that passes this additional test. Check for image
shifts and adjacent buildings. A candidate can still be incomplete.
Map marks may show lifts or service spaces. Compare door counts and
orientation separately. Preserve the initial results when revising a test.

For unassigned listings, use `--catalog POINTS.csv` with unique
`reference,lon,lat` rows. The default checks containment. Add `--radius 34`
to include every inventory outline within 34 m of each point, measured to
the polygon rather than its centre. The supported range is 0–100 m. Use
`--rendered` with a matching context snapshot for restored wings.
A reference can return multiple rows. A blank way with `no_candidate`
retains the point and any covering IDs outside the inventory. `pin_uses`
counts distinct input references at identical coordinates before expanding
the candidates. Repeated IDs must be reconciled before input. Check the
street and suffix even when the pin falls inside a single outline. Several
flats can share one automatic map position. Keep separate records of the
source pages and avoid publishing resident details.

Use `sightlines.py RUN OUTPUT.csv --markers POINTS.csv` to check whether
approach markers for one address span several buildings. Use the same
columns, this time with the actual marker coordinates and one unique
reference per marker and target. Optionally include `azimuth` in degrees
clockwise from north, in [0, 360), when the source gives an outward bearing.
Preserve marker labels and the shared source ID separately. Repeating a
card against both wings does not provide independent observations.

For a map-date check, repeat the identical points with
`sightlines.py RUN OLD.csv --markers POINTS.csv --marker-map MAP.json`.
Supply a local, dated Overpass JSON export of closed building ways with
`out geom` or `out meta geom`. Include competing buildings around every
point. Record the query, coverage, date and OpenStreetMap attribution
alongside the results. This mode skips ways without a building tag,
including standalone parts, and does not resolve multipolygon relations.
Do not combine it with `--rendered`. A target ID outside the snapshot
gets `missing target`, even if another ID covers the same site. Join by
way and reference, never by edge index. Review changed assignments, ties
and missing competitors separately. Replaying a modern marker against a
dated polygon does not date the marker or independently verify a door.

`target_wall_m` measures the nearest outline edge even for an interior
point. The other fields compare boundaries of all World outlines within
15 m. `remote` means no candidate within that radius. For a unique closest
wall, `target` and `other` distinguish the audited way from a neighbour.
`edge` is the nearest outline's zero-based segment. `normal_deg` is its
outward bearing and `delta_deg` is the unsigned difference from the
supplied bearing. `edge_gap_m` is the difference to the next closest
segment on the same outline. `margin_min_m` is the distance difference
to the next outline, or a lower bound using 15 m when there is no
runner-up. Gaps that round to zero at four decimal places produce an
outline or edge tie when the competing candidate exists. Ignore the
tie-break ordering of IDs. Withhold orientation on ties and inspect small
margins, especially at seams. Test more than one cutoff. Before pooling
counts check the historical footprint and whether each wing had its own
address record. Do not transfer a whole address count to every outline.

Use `sightlines.py RUN OUTPUT.csv --pixels POINTS.csv` for a photographed
door or other mark. Add `height,pitch,column,row` to the camera fields.
Use the image width for `samples`, pitch in degrees positive up and
zero-based pixel centres from the upper left. Give each tested point
and pose its own reference per way. This assumes a rectilinear lens.
The first footprint test uses the same 120 m range as `--context`.
Only a unique target hit away from an ambiguous edge gets an edge
index and distances to its two ends. Edge i runs from vertex i to the
next vertex in model.json, wrapping at the end. Repeat with plausible
lens, heading, position and mark errors. Agreement across variants of
one photograph measures sensitivity only. Plan hits ignore elevation,
trees and fences and do not establish what a door was used for.

Use `sightlines.py RUN OUTPUT.csv --verticals SPANS.csv` to check scale
without supplying a target floor height. Each input row needs
`way,reference,x,z,heading,hfov,samples,height,pitch,upper_x,upper_y,lower_x,lower_y,intervals`.
Mark the same feature at two heights, for example window sills on floors
one and four in the same stack. Enter three intervals in that case.
Mark the columns independently to account for perspective. Coordinates
are pixel centres as for `--pixels`. Use a centred perspective image with
square pixels and no roll, or `--angular` for an upright panorama with
equal degrees per pixel horizontally and vertically. Use `--rendered` for
a context snapshot. Add `--neighbours` with it for unique adjacent IDs.

Both rays must first meet the same unambiguous target edge in plan.
Multiply each horizontal distance by the tangent of its elevation,
then subtract the lower height from the upper. Check `drift_m`, the
horizontal separation along the wall, before using `interval_m`. Large
drift can indicate different stacks, camera roll or a wrong pose.
Missing or different edges and nonpositive rises leave the interval
blank. A projecting balcony edge, inset window or intervening low roof
can bias a measurement even when both rays pass. Compare multiple
stacks and vary the pose. Keep scale observations used to set the
camera separate from independent checks. Do not infer storey counts
from these intervals alone.

For an audit with `--bays` and wall_run, use the same camera CSV with
`sightlines.py RUN OUTPUT.csv --project CAMERAS.csv`. One row per bay
per camera keeps repeated slots on separate runs. The zero-based column
has its origin at the centre of the first sample. Use the preview width
for samples. Repeat at several horizontal fields of view using distinct
reference names. Compare observed positions with this range before
attempting to match a doorway, landing window or balcony stack.

To test a marked interval, use `--marks MARKS.csv` instead of `--project`.
Add `left,right,hfov_min,hfov_max,yaw_error` to each camera row. Use
zero-based sample centres for the inclusive mark bounds, degrees for the
field limits bracketing hfov and a symmetric maximum heading error in
degrees. Use a distinct reference per mark and assumption set. The normal
projection and visibility status refer to the nominal camera.
`extra_turn_deg` gives the smallest additional rotation needed at that
origin after allowing all lenses and headings in range. Alternatively
`min_shift_m` gives the least horizontal translation to align the bay
centre with an allowed ray. It is a lower bound ignoring camera access,
depth of the recess, occlusion and the need to match other marks
simultaneously. Zero cannot verify a match. Report how the conclusion
changes under wider limits.

Horizontal marks assume a level lens. For a tilted rectilinear image,
supply all of `top,bottom,height,pitch` for each mark. Rows count from
zero at the top, with inclusive pixel centres. Height is in pixels,
pitch in degrees (positive up). The bounds assume square pixels, zero
roll, a centred principal point and a fixed pitch. Run distinct trials
for uncertain tilts. Marks extending behind the camera's horizontal
forward plane are rejected. Only the angular and shift bounds use these
rows. The nominal column and status remain level horizontal diagnostics.

The ray terminates at the generated bay centre on the footprint, even
for a projecting balcony or recessed door. A candidate has a clear
horizontal segment. A self hit reaches the target's nearer wall first.
Blocked means another footprint wins and outside is beyond the field.
Unmatched means the ray did not meet the expected wall at that range.
Retain unresolved cases. A projected column cannot establish camera
calibration, visibility through trees, historical use or completeness.

### Retail frontage calls

Add `--frontages` to audit.py to produce frontages.csv. The original
shop flag reports whether the building has an entry in the shopfronts
map. It can be false for a wall of generic glazed bays. Count nonblank
call indices, including zero, for invocations of storefront and
streetDisplay at near detail. A blank index preserves a building with
no such calls. Edge is blank if the centre has no unique footprint edge.
The coordinates and width describe the input to each renderer, which
can delegate to a custom model. Named and unsigned describe input flags.
They cannot establish the displayed wording. Custom geometry outside
these two functions is unmeasured. Check street-facing screenshots and
independent records before classifying an apparent missing business.
Do not count glazed bays as tenants or residential entrances.

### Compare individually located portals

Run `python3 -B skills/zp-residential-factory/scripts/compare_points.py RUN POINTS.csv NEW.csv`.
Each row needs `way,reference,x,z,azimuth`. Use a unique reference within
the building, local world metres and the **outward** azimuth in degrees
clockwise from north in [0, 360). Preserve the source and observation
date in the external ledger. Validate its orientation convention first.

The nearest finite outline edge is reported by its original zero-based
index. Along-edge metres are measured from that edge's first vertex,
before clamping. Compare them with the length. The distance uses the
clamped point. At corners, check the gap to the second closest edge.
An exact tie selects the lower index for inspection only. The angular
difference tests the edge normal independently of proximity.

The last two columns count standard door slots on that segment and
measure planar distance to the nearest slot centre. An empty distance
means no comparable slot there. Two observations can pick the same
slot. These distances do not establish a one-to-one match or a complete
inventory. Retain competing interpretations for through passages,
split outlines, offset maps and changes over time.

Use `--ordered` on complete, screened marker rows to compare fixed layouts.
Points and door slots are sorted separately along each observed edge.
Each point is paired once by rank. The baseline places one point in
the middle of each equal section of that edge. Distances are in metres
along the wall, rounded to four decimals. Unequal counts, coincident
positions within either list or positions beyond the segment leave
both errors blank for the entire edge. Check corners, competing walls
and missing edges separately. A match on a single edge can coexist with
extra calls elsewhere. Report excluded groups as well as scored points.
A routing marker can be several metres away from a doorway.

For one acquisition per building, first retain only credible, distinct
points on unambiguous edges. Exclude points beyond the segment ends.
Pass this filtered input to the same command with `--runs 2 4` to
compare ordered positions on each observed edge. The numbers are the
along-wall tolerance and maximum absolute shift in metres. Choose both
before inspecting results and repeat at other tolerances. This mode
applies no quality filters of its own. It ignores perpendicular offset
and azimuth and uses projected distances rounded to 0.0001 m.

Each observation and each generated slot can contribute at most once.
Compare the fixed match count with the maximum after translating **all**
observations on the edge together. Positive shift follows vertex order.
Ties prefer the smallest absolute shift, then the negative direction.
An edge without observations produces no row. An edge without generated
doors scores zero. Treat the fitted count as an optimistic diagnostic.
Different edges may require inconsistent translations. Neither count
establishes the completeness, provenance or age of the observations.

### Check access from the surrounding roads

Run `python3 approaches.py RUN OUT.csv` from the scripts directory. The input
is the audit model and the packed city roads. For a separate date use
`--roads FILE.json` with a `roads` array in the same coordinate system.
Supply the original positive way ID as `id`, highway class as `type`, a
polyline of east/south metre pairs as `p` and a truthy `bridge` for elevated
roads to exclude. Keep the source, date, version and licence ledger outside
Git. The tool does no network lookups. For historical comparisons reconstruct
both the way and its nodes at the cutoff. Following present IDs backwards
misses deleted or superseded roads. An empty result cannot date a road.

The screen uses four-corner slabs with a stable A/B axis. On each long wall
it samples the 10% through 90% positions in tenths. It counts a position once
per class even when multiple segments qualify. Segments must be at least 2 m
long. Their closest point must be outward with directional cosine at least
0.8. Service lanes at 3–18 m and streets at 1–32 m must run within 30° of
parallel. Paths at 1–9 m can run in any direction. A vote requires six or
more hits with two or fewer opposite. Lane and path votes point towards
the feature, street votes away. Only lane and street enter the combined
estimate. Preserve conflicts, skipped rows and empty votes. The listed IDs
include partial hits. Inspect side streets, intervening fences, public
entrances and through passages before assigning a stair. Packed roads are
generator inputs and cannot independently verify a generated side.

For a paired test add `--footprints OUTLINES.json --roads ROADS.json`. Use
an array of objects with numeric `id` and open corner sequence `p` in the
same metre grid as model.json. Both inputs should represent the same
cutoff. Include roads within at least 32 m of both placements. Preserve
provenance for any removed collinear nodes. A repeated snapshot ID fails
the run. Missing, non-quadrilateral and ambiguous outlines stay unscored.

The extra columns compare the same roads against both placements.
`game_combined` uses the game outline. Hits, way IDs and `combined` use the
dated outline in the game's A/B order. A negative normal dot product swaps
both sides, including road IDs, and sets `reversed`. Compare four-corner
means and try every cyclic start and winding after translation. Withhold
the dated result for a shift over 20 m, a best maximum corner residual over
0.75 m or an axis change over 10 degrees. These conservative review limits
test placement sensitivity. A switch can arise from a map alignment edit
without any physical change to a courtyard.

## Which rule supplied the storey count?

Run `audit.py OUT --all --levels` for levels.csv. Each row gives the
buildingStyle result in `floors` and the winning operand in `rule`. The
in-memory hook follows the original short-circuit expression. It stops
on a changed expression, missing event or result mismatch. Run
`node --test skills/zp-residential-factory/scripts/*.test.mjs` to check
all branches, including ties.

Keep the supplied `levels`, `guess`, `height` and eligible `estimated`
values separate. The World can already include countedFloors overrides
in `levels`. Compare to the raw footprint before calling that a map tag.
A populated guess need not win. A guess can also suppress plan-based
massing even when a later estimate takes precedence. The trace describes
the final choice and does not test what would happen without that input.

For residential rows, `guess` means neighbour interpolation, `apartment`
means the five-storey fallback, and `estimated` includes heating-based
estimates and a guarded address exception. Other labels follow the
corresponding buildingStyle operands. Check bespoke volumes and actual
window rows separately. A matching register value from a source already
used by the renderer is not independent visual confirmation.

### Check what is drawn near a courtyard

Run `python3 -B "$S/scripts/audit.py" "$W/context" --all --context` to export
`context.json` from a World built with the full city payload. The snapshot
covers the entire scene even for a subset of the inventory. It records the
building and detail lists on render cells, separate from the clipped outlines
used for movement and the normal audit measurements.

* `bounds` gives the playable rectangle. Coordinates are game metres.
* `buildings` records each render owner's ID, polygon `p`, layer and available
  attributes. Layer `city` keeps the regular building, `restored` replaces a
  clipped boundary ring, and `exterior` draws scenery outside the boundary.
  Preserve multiple parts with the same ID. The optional `levels` field is
  input metadata. Use the levels trace for the selected storey count.
* `details` records ID, kind and points for each indexed detail. Check for a
  canopy or kiosk before flagging a missing building. Points may describe a
  line or a feature with a larger mesh. Do not assume every detail blocks a
  view or treat a match as proof of visibility.

For a historical comparison check coordinates and dates as well as IDs.
Node edits can move an outline without changing the way version. Compare the
rendered shape, check replacement IDs and inspect a matching game frame before
calling a discrepancy. Keep the original access, routing and collision
measurements separate. This export does not change those calculations.

The `restored` array contains a second level-zero façade trace for each
selected building whose render cell uses a replacement. It preserves both
`clipped` and visible `p` rings, the selected storey count `n`, door plan
sources, stair calls (`sides` and `entries`) and apartment balcony counters
(`bal`, `enclosed`, and the optional finish override count `finish`).
The `balcony_sites` trace uses the same layout as the ordinary model.
Measurements use the actual replacement object. Compare
positions and direction even when the totals agree. Keep these results out
of the frozen denominator.

For a second sightline pass, run for example
`python3 -B "$S/scripts/sightlines.py" "$W/context" "$W/visible.csv" --rendered --markers "$W/markers.csv"`.
This uses the saved render buildings from that run, including exterior scenery.
It validates target rings against the audit and the replacement trace. Keep
the original context and model together. This mode also works with
`--addresses`, `--catalog`, `--photos`, `--pixels` and the camera span option `--context`.
It does not include detail meshes or vegetation as blockers. Recompute
edge labels from the replacement polygon since vertex order may change.

### Sensitivity to camera placement

Run the ordinary photo check first. To include a shop or other neighbour
outside the review inventory, use a context audit and pass `--neighbours`
with `--rendered --photos`. This allows any unambiguous building ID in
that snapshot as a camera target. It does not add a review row.

```sh
python3 -B "$S/scripts/sightlines.py" "$W/context" "$W/nominal.csv" --rendered --neighbours --photos "$W/cameras.csv"
python3 -B "$S/scripts/sightlines.py" "$W/context" "$W/sweep.csv" --rendered --neighbours --photos "$W/cameras.csv" --sweep
```

The optional `--sweep` works with any `--photos` run. Each (way, reference)
produces 81 rows combining x and z offsets of −2, 0 and 2 metres, heading
changes of −4°, 0° and 4° and horizontal field changes of −10°, 0° and 10°.
The initial field must be strictly between 10° and 170°. Each variant uses
100 equally spaced image columns regardless of the original sample count.
For rows with status `ok`, first_samples is the percentage reaching the
target first in plan. Report the range and number of valid variants. Count
rejected positions separately. A camera on a wall is considered inside.
Do not count missing measurements as zero or treat variants as independent
photographs. This checks framing sensitivity only. It cannot establish a
capture date, vertical visibility, occupancy or a historical entrance.

### Blind readings of repeated architectural sections

Choose a sample before inspecting results. Keep documentary controls and
unresolved cases in it, including unreadable views. Independently assign
opaque keys for each reader. Retain an external sample CSV with
`way,first_key,second_key,document_count,document_url`. A documented count
needs a source. Leave the count blank for unscored cases, even if a
hypothesis exists. Use the same document definition as the transfer check.

Give each reader only their images and a `key,count,reason` template.
Count repeated architectural sections using visible groups of features.
Use `?` for uncertain, screened or missing observations. A missing image
does not imply zero. Freeze both readings before joining with evidence.
Run from the repository root with all files outside Git.

```sh
python3 -B "$S/scripts/sections.py" "$W/run" "$W/sample.csv" "$W/a.csv" "$W/b.csv" "$W/scored.csv"
```

The output separates single calls, joint calls, disagreements and dual
abstentions. The joint score requires identical numeric readings and a
documented count. Compare the game and section estimate on this subset
only, checking their own denominators for missing values. Count the
unscored cases separately. Repeating vents need not correspond to stairs.
Two people reading the same photograph test repeatability, not independent
historical evidence. Neither a shared answer nor a successful control
test establishes an entrance location or orientation.

For a separate wall test, fix the rotation of each overhead crop and
keep that orientation identical for both readers. Record the clockwise
bearing from north towards the top of the image in degrees. Give each
reader a fresh set of opaque keys and a `key,edge,reason` template.
Read the long edge with stronger repeated pairs or stacks as `T` (upper)
or `B` (lower), relative to the roof itself. Use `?` when the sides are
similar, irregular or screened. Ignore paths, gardens and balconies.

Keep a separate sample with `way,first_key,second_key,top_deg,marker_wall,marker_url`.
Only score a marker group if all positions passed the independent
distance, corner and competing footprint checks and indicate one wall.
Use the audit's A or B label for that wall and record its source. Otherwise
leave the marker fields empty. Crop B means bottom and can map to wall A.

```sh
python3 -B "$S/scripts/sections.py" --edges "$W/run" "$W/edge-sample.csv" "$W/reader1.csv" "$W/reader2.csv" "$W/edges.csv"
```

Registration uses outward normals within 12 degrees of the image axis.
Manual geometry without wall views remains unassigned. Compare a joint
reading against always choosing the lower edge on the same controls.
Separate single-wall gains and losses from two-wall choices. Report
withheld controls apart from the pilot, with disagreements and abstentions.
Modern markers can be incomplete or share sources with the footprints.
This test cannot date a door. Avoid placing a door beneath a roof stack.

### Check for displaced columns across two schedules

When the same provider publishes annual tables, retain the printed row
number, original address including suffix and an ordered sequence of
comparable numeric fields. Prepare one UTF-8 CSV per edition with columns
`row,address,vector`, for example `37,"Example, 1-A",15 16 15 - 0 -`.
Separate unsigned counts with spaces. Keep printed dashes distinct from
zero. Omit unreadable rows without renumbering. Check that field order
and units agree across editions and split tables with restarted numbering.

```sh
python3 -B "$S/scripts/check_sequences.py" "$W/earlier.csv" "$W/current.csv" "$W/flags.csv"
```

The screen requires four consecutive printed rows with at least three
different vectors and a unique occurrence of that window in each edition.
Increase `--width` to check sensitivity. Competing matches in either
direction break the run. The offset is earlier minus current row number.
Only nonzero offsets with enough consecutive matches appear in the output.
A change in pagination, ordering, address spelling or coverage can produce
a valid shift. Review both original pages and seek independent evidence
before using a disputed total. Never transpose records automatically or
treat unflagged records as verified. Utility counts do not measure doors.

### Screen short walls and adjacent buildings

Supply a JSON array of unique numeric way IDs. Keep the selected IDs and
game revision with the results. This small regression example can run
outside the frozen inventory.

```sh
echo '[1570295792]' | node "$S/scripts/probe.mjs" --with-outlines --context --bays --slabs > "$W/trace.json"
python3 -B "$S/scripts/screen_calls.py" "$W/trace.json" "$W/screen.csv"
```

Optionally pass `--records "$W/records.csv"` to screen_calls.py after blind
review. Supply one row per selected way with way, floors, count and source.
Use positive integers for floors and residential staircase count. Resolve
suffixes and competing records before joining. For disputed counts, omit
the join and keep both claims in the evidence ledger.

* Compare slots with walk_bays on the same wall_run in bays.csv. A dense
  façade can have five window slots where the walking grid has four.
  facadeEntry requires at least five walking bays. The screen reports
  building maxima, which may come from different walls. under_five means
  no measured wall reaches that threshold and the shared renderer made
  zero entry calls. Check planned doors, mapped entrances, building type
  and wall parity separately before assigning a cause.
* A missing walk grid in an older trace requires a new probe. Restored
  outlines and other renderers have blank call counts. An irregular
  footprint may have a measurable total and blank side counts. Count
  residential stairs separately from glazed shops and raised service doors.
* Omitting --slabs leaves slab_calls_hit blank. With it, count each balcony
  call once across all neighbour triangle hits. A footprint overlap alone
  can overstate the result. On the original Трегубенка 6-А trace eight
  calls crossed the adjacent plan and only four intersected its mesh.
  This identifies a renderer defect without establishing the historical
  balcony layout.
* Keep the module estimate as a comparison. The roof spacing at Перемоги
  95-Б differed from Трегубенка 17. Check a proposed spacing rule on
  separate addresses, including short blocks and attached wings. Report
  improvements, regressions and abstentions. Two readers of one roof
  image share a source and cannot independently establish entrance side.
