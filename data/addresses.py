"""Build the address search index. Usage: python addresses.py region.osm.pbf city.json addresses.json [kept.json]

Reads OSM addresses, named streets, their junctions and named landmarks
inside the playable rectangle. Building positions come from the game's own
footprints in city.json when the OSM id matches, so a search lands on the
geometry the player sees. Old street names come from the OSM name tags here
and from the curated 2015-2016 table in src/addressAliases.ts at runtime.

With kept.json, rows inside KEPT_EDGE come from that earlier index unchanged
and only the strips west, north and east of it are taken from the new build, as
data/edge_extension.py does for city.json.
"""

import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

import osmium as osm
import shapely as sh
import shapely.ops  # noqa: F401  (sh.ops.nearest_points)

EAST, SOUTH = 74800, 111180
# West, north and east edges of the pre-extension index.
KEPT_EDGE = (-4114, -4820, 7331)
# The movement rectangle comes from city.json (prepare.BOUNDS), so the index
# follows every map extension. A local copy went stale when the map grew
# north to Pavlo-Kichkas and left its streets unsearchable.
BOUNDS = [0, 0, 0, 0]
REGION = sh.box(*BOUNDS)
# Carriageways and paved public ways. Junctions with footways or service
# lanes would flood the list with unnamed courtyard crossings.
JUNCTION = {"motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential",
            "living_street", "pedestrian", "motorway_link", "trunk_link", "primary_link",
            "secondary_link", "tertiary_link"}
NAMES = ("name:uk", "name:ru", "name:en", "old_name", "old_name:uk", "old_name:ru", "old_name:en",
         "alt_name", "alt_name:uk", "alt_name:ru", "official_name", "loc_name")
LANDMARK = {
    "amenity": {"theatre", "cinema", "university", "college", "school", "hospital", "clinic",
                "place_of_worship", "marketplace", "townhall", "library", "fountain", "bus_station",
                "post_office", "arts_centre", "community_centre", "kindergarten", "police",
                "courthouse", "planetarium", "circus", "public_building"},
    "tourism": {"attraction", "museum", "hotel", "artwork", "viewpoint", "zoo", "gallery"},
    "historic": {"monument", "memorial", "building", "fort", "archaeological_site"},
    "leisure": {"park", "stadium", "garden", "sports_centre", "water_park", "beach_resort"},
    "place": {"square", "island", "islet", "locality"},
    "railway": {"station", "halt"},
    "shop": {"mall", "department_store"},
    "natural": {"beach", "cliff", "valley"},
}


def xy(lon, lat):
    return (lon - 35.11) * EAST, (47.85 - lat) * SOUTH


def inside(x, z):
    return BOUNDS[0] <= x <= BOUNDS[2] and BOUNDS[1] <= z <= BOUNDS[3]


def r1(v):
    return round(v, 1)


def alternates(tags, name):
    seen, out = {name}, []
    for key in NAMES:
        for value in (tags.get(key) or "").split(";"):
            value = value.strip()
            if value and value not in seen:
                seen.add(value)
                out.append(value)
    return out


def kind(tags):
    if tags.get("highway") == "pedestrian" or tags.get("place") == "square":
        return "square"
    for key, values in LANDMARK.items():
        if tags.get(key) in values:
            return tags[key]
    if tags.get("building") and tags.get("name"):
        return "building"
    return None


def centroid(geom):
    point = geom.representative_point() if not geom.centroid.within(geom) else geom.centroid
    return point.x, point.y


def footprints(city):
    """Game footprints by OSM id. Clipped parts of one id are merged."""
    shapes = defaultdict(list)
    for b in city["buildings"]:
        if len(b["p"]) >= 3:
            shapes[b["id"]].append(sh.Polygon(b["p"]).buffer(0))
    return {k: sh.unary_union(v) for k, v in shapes.items()}


def clusters(points, gap):
    """Single-link clusters of (x, z) points closer than gap."""
    groups = []
    for p in points:
        near = [g for g in groups if any(math.dist(p, q) < gap for q in g)]
        merged = [p]
        for g in near:
            merged += g
            groups.remove(g)
        groups.append(merged)
    return groups


TYPES = {
    "вулиця": "street", "вул": "street", "улица": "street", "ул": "street",
    "проспект": "avenue", "просп": "avenue", "пр": "avenue", "проспек": "avenue",
    "бульвар": "boulevard", "б-р": "boulevard", "бул": "boulevard",
    "площа": "square", "площадь": "square", "пл": "square", "майдан": "square",
    "провулок": "lane", "пров": "lane", "переулок": "lane", "пер": "lane",
    "шосе": "highway", "шоссе": "highway", "узвіз": "descent",
    "набережна": "embankment", "набережная": "embankment", "проїзд": "passage", "проезд": "passage", "тупик": "deadend", "алея": "alley",
    "сквер": "garden", "спуск": "descent", "автомагістраль": "highway",
}


def street_key(name):
    """Type class and the sorted remaining words. 'проспект Соборний' and
    'Соборний проспект' share a key; 'Запорізька площа' and 'вулиця Запорізька' do not."""
    words = re.findall(r"[\w'ʼ’-]+", name.lower().replace("’", "ʼ").replace("'", "ʼ"))
    types = [TYPES[w] for w in words if w in TYPES]
    rest = sorted(w for w in words if w not in TYPES)
    return (types[0] if types else None, " ".join(rest))


def number_key(value):
    m = re.match(r"\s*(\d+)", value)
    return (int(m.group(1)) if m else 10**6, value)


# Some address-only tags use a Russian spelling or a different word order.
# Merge into the nearest matching Ukrainian run before exposing labels.
ADDRESS_NAMES = {
    "волгоградская": "Волгоградська вулиця",
    "Независимой Украины": "вулиця Незалежної України",
    "вулиця Фєлікса Мовчановського": "вулиця Фелікса Мовчановського",
    "Безымянный переулок": "Безіменний провулок",
    "Каховська вулиця": "вулиця Каховська",
    "Борисоглебская улица": "вулиця Борисоглібська",
    "Днепровская улица": "вулиця Дніпровська",
    "Институтская улица": "вулиця Інститутська",
    "улица Базовая": "Базова вулиця",
    "Победы улица": "вулиця Перемоги",
    "Металлургов проспект": "проспект Металургів",
}


def period_landmarks(marks, addresses):
    # The extract uses №46 both for its POI and for the campus of №36.
    # Keep the current names searchable at the right 2016 sites, including
    # when the interior rows come from a kept index (docs/places/zavodskyi-schools.md).
    cultural_names = {
        "w163560005": ["ПК Металургів", "ДК Металургів", "Палац культури Металургів"],
        "w355061475": ["ДК Шевченка", "ПК Шевченка", "Палац культури імені Шевченка"],
        "n7052019453": ["Музей техніки Мотор Січ", "Музей техніки Богуслаєва"],
    }
    for mark in marks:
        if mark[5] in cultural_names:
            mark[4] = list(dict.fromkeys([*mark[4], *cultural_names[mark[5]]]))
        elif mark[5] == "w109373489":
            # The 2016 north entrance, before the steakhouse. See docs/places/fontan.md.
            mark[0] = "Кафе «Фонтан»"
            mark[2:4] = [-5561, 3834]
            mark[4] = list(dict.fromkeys([*mark[4], "Фонтан", "Fontan", "Лас-Вегас", "Стейк хаус “Art”"]))
        elif mark[5] == "w113199747":
            # Shark took over in 2017. See docs/places/sahara.md.
            mark[0] = "Сахара"
            mark[2:4] = [4879, 7419]  # The centroid sends visitors to the back wall.
            mark[4] = list(dict.fromkeys([*mark[4], "Shark", "Sahara"]))
        elif mark[5] == "n1143576337":
            # The number now on this pin belongs to another office in 2016.
            # Its earlier position was 270 m away. See docs/places/summer-services.md.
            mark[0] = "Пошта"
            mark[4] = [name for name in mark[4] if "69097" not in name and "69076" not in name]
        elif mark[5] == "w117093248":
            mark[0] = "Палац спорту «Юність»"
            mark[4] = list(dict.fromkeys([*mark[4], "ПС Юність", "Yunist Sports Palace"]))
        elif mark[5] == "n2050298876":
            # The pool was closed before conversion, see docs/places/orbita.md.
            mark[0] = "Колишній палац спорту «Орбіта»"
            mark[4] = ["Басейн Орбіта", "Палац спорту Орбіта"]
        elif mark[5] == "w311086247":
            # The 2016/17 merger followed the summer setting. See docs/places/zavodskyi-schools.md.
            mark[0] = "Запорізьке ВІПУ"
            mark[4] = list(dict.fromkeys([*mark[4], "ПТУ №23", "23 ПТУ", "ВПУ 23", "ЗПЦПТО",
                                         "Запорізьке вище індустріально-політехнічне училище"]))
        elif mark[5] == "w311086246":
            # The city named it Молодіжний in 2018. Keep its period name on screen.
            mark[4] = list(dict.fromkeys([*mark[4], "ЦКП Молодіжний", "Молодіжний", "ПК Молодіжний",
                                         "Центр культурних послуг Молодіжний"]))
        elif mark[5] == "n4878818124":
            mark[0] = "Запорізька гімназія №46"
            mark[4] = ["Ліцей №46", "Школа №46", "Гимназия 46", "Gymnasium 46", "Запорізький академічний ліцей №46",
                       "Запорожский академический лицей №46", "Zaporizhzhia Academic Lyceum No. 46",
                       "Запорізький академічний ліцей №46 Запорізької Міської Ради"]
        elif mark[5] == "w1195035879":
            mark[0] = "Запорізька загальноосвітня школа №36"
            mark[4] = ["Школа №36", "ЗОШ №36", "Запорізька гімназія №36", "Запорожская гимназия №36",
                       "Zaporizhzhia Gymnasium No. 36"]
            # The campus centroid falls in the yard. Face the classroom block.
            mark[2:4] = next((a[2:4] for a in addresses if a[4] == "w1195063276"), mark[2:4])
        elif mark[5] == "w162975642":
            # The successor was established in 2022 (https://mphu.edu.ua/sp_120.html).
            # Keep the 2016 name on screen and distinguish the campus from its college.
            mark[0] = "Запорізький державний медичний університет"
            mark[4] = list(dict.fromkeys([*mark[4], "ЗДМУ", "ЗДМФУ", "ZSMU", "ZSMPhU",
                                         "Запорізький державний медико-фармацевтичний університет"]))
        elif mark[5] == "w469058663":
            # The first trolleybus park used this site in 2015 (docs/places/trolley-park.md).
            mark[4] = list(dict.fromkeys([*mark[4], "Перший тролейбусний парк", "Тролейбусний парк №1",
                                         "Тролейбусне депо №1"]))
        elif mark[5] == "w60908531":
            # Search the host mall without inventing standalone shops (docs/places/ukraina.md).
            mark[4] = list(dict.fromkeys([*mark[4], "MEGASPORT", "Мегаспорт", "OGGI", "Melrose", "Сільпо Україна",
                                          "MIDA", "Міда", "Jobs Cafe", "Джобс"]))
    # The extract names the park by the district office. The 2015 dedication
    # was by the palace, see docs/places/biriuk.md. Keep just one result
    # when the old and new extracts each supply a different park.
    parks = {"w790215318", "w790213441"}
    if any(m[5] in parks for m in marks):
        marks = [m for m in marks if m[5] not in parks]
        marks.append(["Сквер імені Олександра Бірюка", "park", 4116.0, -4319.5,
                      ["Сквер ім. О. Бірюка", "Сквер Бірюка"], "w790213441"])
    return sorted(marks, key=lambda m: (m[0], m[5]))


def pavlokichkaska(index, city):
    # These addresses are absent from the extract. Apply after keep_south too,
    # since the old index supplies this district. See docs/places/pavlokichkaska.md.
    street = next((i for i, s in enumerate(index["streets"]) if s[0] == "вулиця Павлокічкаська"), None)
    if street is None:
        return index
    rows, marks = index["addresses"], index["landmarks"]
    for block in city["buildings"]:
        if block["id"] not in (82513303, 82513218) or not block.get("number"):
            continue
        x, z = map(r1, centroid(sh.Polygon(block["p"])))
        ref, number = "w" + str(block["id"]), block["number"]
        rows = [a for a in rows if a[:2] != [street, number] and a[4] != ref]
        rows.append([street, number, x, z, ref])
        marks = [m for m in marks if m[5] != ref]
        if block["id"] == 82513303:
            marks.append(["Запорізька дитяча музична школа №4", "school", x, z, [block["name"], "ДМШ №4", "Music School 4"], ref])
        else:
            # The municipal record locates the service, not an individual door or a period sign.
            marks.append(["Павлокічкаська, " + number, "building", x, z, ["Хімчистка", "Хімчистка на Павлокічкаській"], ref])
    index["addresses"] = sorted(rows, key=lambda r: (r[0], number_key(r[1])))
    index["landmarks"] = sorted(marks, key=lambda m: (m[0], m[5]))
    return index


def localize(index, city):
    streets = index["streets"]
    # These two outlying rows have no Ukrainian run nearby. In particular,
    # the other Komarova is seven kilometres east in a different settlement.
    local = {"Боровая улица": "Борова вулиця", "Комарова улица": "Комарова вулиця"}
    for row in streets:
        if row[0] in local:
            row[3].append(row[0])
            row[0] = local[row[0]]
    kept, mapping = [], {}
    by_name = defaultdict(list)
    for i, row in enumerate(streets):
        if row[0] not in ADDRESS_NAMES:
            mapping[i] = len(kept)
            by_name[row[0]].append(len(kept))
            kept.append(row)
    for i, (name, x, z, _) in enumerate(streets):
        if name in ADDRESS_NAMES:
            candidates = by_name[ADDRESS_NAMES[name]]
            if not candidates:
                raise ValueError(f"Missing Ukrainian street for {name}")
            mapping[i] = min(candidates, key=lambda j: math.dist((x, z), kept[j][1:3]))
            if name not in kept[mapping[i]][3]:
                kept[mapping[i]][3].append(name)
    # Where a duplicate point obscures a previously reviewed footprint, keep
    # the building as the arrival target, using the current unclipped ring.
    hosts = {"n6181918774": 85388116, "n4205362039": 163568117, "n3891373309": 154159412}
    outlines = {b["id"]: b for b in city["buildings"] if b["id"] in hosts.values()}
    rows = {}
    for row in index["addresses"]:
        i, number, _, _, ref = row[:5]
        row[0] = mapping[i]
        host = outlines.get(hosts.get(ref))
        if host and host.get("number") == number:
            x, z = centroid(sh.Polygon(host["p"]))
            row[2:5] = [r1(x), r1(z), "w%d" % host["id"]]
        key = (row[0], number.lower())
        # The two nodes for Волгоградська 25 refer to the same address.
        if key not in rows or ref == "n5580017122":
            rows[key] = row
    for crossing in index["crossings"]:
        crossing[:2] = [mapping[i] for i in crossing[:2]]
    # The Dec 19 PBF calls way 1093754781 Варненська. Retain the previous
    # label for this segment, which still reads Державіна in the game.
    if "Державіна вулиця" not in by_name:
        road = next((r for r in city["roads"] if r["id"] == 1093754781), None)
        if road:
            p = sh.LineString(road["p"]).interpolate(.5, normalized=True)
            kept.append(["Державіна вулиця", r1(p.x), r1(p.y), ["Derzhavina Street", "Державина улица"]])
    # Landmark names tied to Russia: docs/no-russian-content.md.
    names = json.loads(Path(__file__).with_name("publicNames.json").read_text(encoding="utf-8"))
    index["landmarks"] = [[names.get(r[0], r[0]), *r[1:]] for r in index["landmarks"] if names.get(r[0], r[0])]
    index["streets"] = kept
    index["addresses"] = sorted(rows.values(), key=lambda r: (r[0], number_key(r[1])))
    index["landmarks"] = period_landmarks(index["landmarks"], index["addresses"])
    return pavlokichkaska(index, city)


def build(source, city):
    global REGION
    BOUNDS[:] = city["bounds"]
    REGION = sh.box(*BOUNDS)
    shapes = footprints(city)
    streets = defaultdict(list)       # name -> [(vertices, carriageway)]
    street_alts = defaultdict(list)
    node_ways = defaultdict(set)      # node id -> set(names)
    node_xy = {}
    addresses = []                    # (street, number, x, z, osm id)
    unnamed = []                      # numbered buildings without addr:street
    landmarks = []
    for o in osm.FileProcessor(source).with_locations().with_areas().with_filter(osm.filter.KeyFilter("name", "addr:housenumber")):
        t = o.tags
        if o.is_node():
            if not o.location.valid():
                continue
            x, z = xy(o.location.lon, o.location.lat)
            if not inside(x, z):
                continue
            if t.get("addr:housenumber") and t.get("addr:street"):
                addresses.append((t["addr:street"], t["addr:housenumber"], x, z, "n%d" % o.id))
            k = kind(t)
            if k and t.get("name"):
                landmarks.append((t["name"], k, x, z, alternates(t, t["name"]), "n%d" % o.id))
        elif o.is_way():
            hw = t.get("highway")
            if not hw or not t.get("name") or t.get("area") == "yes":
                continue
            coords = [(n.ref, *xy(n.lon, n.lat)) for n in o.nodes if n.location.valid()]
            vertices = [(x, z) for _, x, z in coords if inside(x, z)]
            if len(vertices) < 1:
                continue
            streets[t["name"]].append((vertices, hw in JUNCTION))
            street_alts[t["name"]] += alternates(t, t["name"])
            if hw in JUNCTION:
                for ref, x, z in coords:
                    if inside(x, z):
                        node_ways[ref].add(t["name"])
                        node_xy[ref] = (x, z)
        elif o.is_area():
            oid = o.orig_id()
            ref = ("w" if o.from_way() else "r") + str(oid)
            k = kind(t)
            number, street = t.get("addr:housenumber"), t.get("addr:street")
            if not (number or (k and t.get("name"))):
                continue
            geom = shapes.get(oid) if t.get("building") else None
            if geom is None or geom.is_empty:
                try:
                    rings = [sh.Polygon([xy(n.lon, n.lat) for n in ring],
                                        [[xy(n.lon, n.lat) for n in h] for h in o.inner_rings(ring)])
                             for ring in o.outer_rings()]
                except osm.InvalidLocationError:
                    continue
                geom = sh.unary_union([r.buffer(0) for r in rings if len(r.exterior.coords) >= 4])
            if geom.is_empty or not geom.intersects(REGION):
                continue
            x, z = centroid(geom.intersection(REGION))
            if not inside(x, z):
                continue
            if number and street:
                # Large industrial plots can span several blocks. Aim at the
                # boundary facing the named road when the centre is too far
                # for arrivalSpot to find a lane. This is not a surveyed gate.
                if t.get("landuse") == "industrial" and not t.get("building"):
                    parts = [r["p"] for r in city["roads"] if r.get("name") == street]
                    if parts:
                        road = sh.MultiLineString(parts)
                        centre = sh.Point(x, z)
                        if centre.distance(road) > 220:
                            _, q = sh.ops.nearest_points(centre, road)
                            edge, _ = sh.ops.nearest_points(geom.intersection(REGION), q)
                            if inside(edge.x, edge.y):
                                x, z = edge.x, edge.y
                addresses.append((street, number, x, z, ref))
            elif number and t.get("building"):
                unnamed.append((number, x, z, ref))
            if k and t.get("name"):
                landmarks.append((t["name"], k, x, z, alternates(t, t["name"]), ref))
            if t.get("highway") == "pedestrian" and t.get("name"):
                street_alts[t["name"]] += alternates(t, t["name"])
                streets[t["name"]].append(([(x, z)], False))

    # Spellings of one street ('проспект Соборний', 'Соборний проспект')
    # merge into the name used on most ways. The others become alternates.
    groups = defaultdict(list)
    for name, parts in streets.items():
        groups[street_key(name)].append(name)
    for names in groups.values():
        main = max(names, key=lambda n: (len(streets[n]), n))
        for other in names:
            if other != main:
                streets[main] += streets.pop(other)
                street_alts[main] += [other, *street_alts.pop(other, [])]

    # One entry per separate run of a street name. The label point lies on
    # the street, nearest the centroid of the run.
    table, index, lines = [], {}, []
    for name, parts in sorted(streets.items()):
        geoms = [sh.LineString(vs) if len(vs) > 1 else sh.Point(vs[0]) for vs, _ in parts]
        # Ways of one name within 150 m of each other form one street, so a
        # dual carriageway or a short gap does not split the avenue.
        for blob in sh.get_parts(sh.unary_union([g.buffer(75) for g in geoms])):
            run = sh.unary_union([g for g in geoms if g.intersects(blob)])
            point = sh.ops.nearest_points(run, run.centroid)[0]
            index.setdefault(name, []).append(len(table))
            lines.append(run)
            table.append([name, r1(point.x), r1(point.y), sorted(set(street_alts[name]) - {name})])
    by_key = defaultdict(list)
    for name in index:
        seen_keys = set()
        for variant in [name, *street_alts[name]]:
            kind_, rest = street_key(variant)
            if rest and (kind_, rest) not in seen_keys:
                seen_keys.add((kind_, rest))
                by_key[rest].append((kind_, name))

    def street_at(name, x, z):
        """The entry for an addr:street value: the exact name, else the
        nearest street within 250 m with the same words and a compatible type."""
        here = sh.Point(x, z)
        ids = index.get(name)
        if not ids:
            kind_, rest = street_key(name)
            ids = [i for k, n in by_key.get(rest, ()) if kind_ is None or k == kind_ for i in index[n]]
            ids = [i for i in ids if lines[i].distance(here) < 250]
        if not ids:
            # An address may name a square or a street without a mapped way.
            index[name] = ids = [len(table)]
            by_key[street_key(name)[1]].append((street_key(name)[0], name))
            lines.append(here)
            table.append([name, r1(x), r1(z), []])
        return min(ids, key=lambda i: lines[i].distance(here))

    seen, rows = set(), []
    for street, number, x, z, ref in addresses:
        for n in number.split(";"):
            n = n.strip()
            s = street_at(street, x, z)
            if not n or (s, n.lower()) in seen:
                continue
            seen.add((s, n.lower()))
            rows.append([s, n, r1(x), r1(z), ref])
    # A numbered house without addr:street takes the nearest street that
    # already has mapped numbers around it. The result is marked inferred.
    # Two independent signals must agree: the three nearest addressed
    # neighbours and the nearest named street line within 45 m.
    numbered = [(r[2], r[3], r[0]) for r in rows]
    tree = sh.STRtree(lines)
    inferred = 0
    for number, x, z, ref in unnamed:
        near = sorted((math.dist((x, z), (u, v)), s) for u, v, s in numbered if abs(u - x) < 120 and abs(v - z) < 120)[:3]
        if len(near) < 3 or near[0][0] > 90 or len({s for _, s in near}) != 1:
            continue
        line = tree.nearest(sh.Point(x, z))
        if lines[line].distance(sh.Point(x, z)) > 45 or table[line][0] != table[near[0][1]][0]:
            continue
        if (near[0][1], number.lower()) in seen:
            continue
        seen.add((near[0][1], number.lower()))
        rows.append([near[0][1], number, r1(x), r1(z), ref, 1])
        inferred += 1
    rows.sort(key=lambda r: (r[0], number_key(r[1])))

    pairs = defaultdict(list)
    for ref, names in node_ways.items():
        names = sorted(names)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                pairs[(a, b)].append(node_xy[ref])
    # A side street often stops a few metres short of a dual carriageway or
    # joins it through an unnamed link. Snap such ends within 35 m.
    ends = defaultdict(list)
    for name, parts in streets.items():
        for vs, road in parts:
            if road and len(vs) > 1:
                ends[name] += [vs[0], vs[-1]]
    junction_lines = defaultdict(list)
    for name, parts in streets.items():
        junction_lines[name] = [sh.LineString(vs) for vs, road in parts if road and len(vs) > 1]
    names = [n for n in junction_lines if junction_lines[n]]
    shapes_ = [sh.MultiLineString(junction_lines[n]) for n in names]
    near_tree = sh.STRtree(shapes_)
    for b, pts in ends.items():
        for x, z in pts:
            for i in near_tree.query(sh.Point(x, z).buffer(35)):
                a = names[i]
                if a == b or shapes_[i].distance(sh.Point(x, z)) > 35:
                    continue
                q = sh.ops.nearest_points(shapes_[i], sh.Point(x, z))[0]
                pairs[tuple(sorted((a, b)))].append((q.x, q.y))
    crossings = []
    for (a, b), pts in sorted(pairs.items()):
        for g in clusters(pts, 90):
            x = sum(p[0] for p in g) / len(g)
            z = sum(p[1] for p in g) / len(g)
            crossings.append([street_at(a, x, z), street_at(b, x, z), r1(x), r1(z)])

    marks, taken = [], set()
    for name, k, x, z, alts, ref in sorted(landmarks, key=lambda m: (m[0], m[5])):
        key = (name, round(x / 60), round(z / 60))
        if key in taken:
            continue
        taken.add(key)
        marks.append([name, k, r1(x), r1(z), alts, ref])
    return localize({"streets": table, "addresses": rows, "crossings": crossings, "landmarks": marks}, city), inferred


def keep_south(old, new, city, edge=KEPT_EDGE):
    """Reviewed rows inside the kept edge stay; the new build adds the strips
    beyond it and any named road of city.json the earlier index missed."""
    def fresh(x, z):
        return x < edge[0] or z < edge[1] or (len(edge) > 2 and x > edge[2]) or (len(edge) > 3 and z > edge[3])

    # Spellings merge by street_key, so «Котляревського вулиця» covers
    # «вулиця Котляревського»; only a road whose words are absent counts.
    indexed = {street_key(n)[1] for name, _, _, alts in old["streets"] for n in (name, *alts)}
    missed = {r["name"] for r in city["roads"] if r.get("name") and street_key(r["name"])[1] not in indexed}

    # Rows carry their origin (source, index) so references survive sorting.
    table = [(list(r), ("old", i)) for i, r in enumerate(old["streets"])]
    for i, (name, x, z, alts) in enumerate(new["streets"]):
        # A run cut by the old edge already has a label point inside it.
        if fresh(x, z) and all(math.dist((x, z), r[1:3]) > 300 for r, _ in table if r[0] == name):
            table.append(([name, x, z, alts], ("new", i)))
        # A label on the same spot is the same street under an older spelling.
        elif name in missed and all(math.dist((x, z), r[1:3]) > 30 for r, _ in table):
            table.append(([name, x, z, alts], ("new", i)))
    table.sort(key=lambda t: (t[0][0], t[0][2], t[0][1]))
    moved = {origin: i for i, (_, origin) in enumerate(table)}
    ids = defaultdict(list)
    for i, (r, _) in enumerate(table):
        ids[r[0]].append(i)

    def ref(src, i, x, z):
        if (src, i) in moved:
            return moved[(src, i)]
        name = (old if src == "old" else new)["streets"][i][0]
        return min(ids[name], key=lambda j: math.dist((x, z), table[j][0][1:3]))

    # A clipped footprint can move its label across the seam when restored.
    # Replace that source row, retaining distinct numbers on a shared outline.
    def extend_rows(key, identity):
        additions = [r for r in new[key] if fresh(r[2], r[3])]
        replaced = {identity(r) for r in additions}
        return ([("old", r) for r in old[key] if identity(r) not in replaced]
                + [("new", r) for r in additions])

    sources = extend_rows("addresses", lambda r: (r[4], r[1]))
    addresses = sorted(([ref(src, r[0], r[2], r[3]), *r[1:]] for src, r in sources),
                       key=lambda r: (r[0], number_key(r[1])))
    sources = [("old", r) for r in old["crossings"]] + [("new", r) for r in new["crossings"] if fresh(r[2], r[3])]
    crossings = [[ref(src, r[0], r[2], r[3]), ref(src, r[1], r[2], r[3]), r[2], r[3]] for src, r in sources]
    marks = extend_rows("landmarks", lambda r: (r[5], r[0]))
    landmarks = period_landmarks([r for _, r in marks], addresses)
    index = {"streets": [r for r, _ in table], "addresses": addresses, "crossings": crossings, "landmarks": landmarks}
    return pavlokichkaska(index, city)


if __name__ == "__main__":
    src, city_path, out = sys.argv[1:4]
    with open(city_path, encoding="utf-8") as f:
        city = json.load(f)
    index, inferred = build(src, city)
    if len(sys.argv) > 4:
        with open(sys.argv[4], encoding="utf-8") as f:
            index = keep_south(json.load(f), index, city)
    with open(out, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print({k: len(v) for k, v in index.items()}, "inferred", inferred)
