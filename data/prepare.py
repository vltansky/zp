"""Build the local world. Usage: python prepare.py region.osm.pbf dem.tif"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
import osmium as osm
import shapely as sh
import tifffile
from scipy import ndimage as nd
from shapely.affinity import translate

EAST, SOUTH = 74800, 111180
# The Pavlo-Kichkas strip keeps every road node. Other strips retain the
# original 18 cm simplification used for the Dec 19 map and its scenery.
NORTH_EXTENSION_SEAM = -3336
BOUNDS = [-9214, -9920, 17131, 9427]
REGION = sh.box(*BOUNDS)
FOCUS = [
    (
        "home",
        "Правди, 6",
        "вул. Леоніда Жаботинського, 6",
        (36, -166.5),
        (10, -156),
        138150860,
        "Контур триповерхового будинку взято з мапи. Розташування вікон та оздоблення відтворено приблизно.",
    ),
    (
        "alef",
        "Школа «Алеф»",
        "б-р Марії Примаченко, 14",
        (964, 1031),
        (947, 1017),
        47497166,
        "Колишня школа «ОРТ-Алеф» на проспекті Маяковського. Адреса збігається, хоча на мапі будівлю позначено як житлову.",
    ),
    (
        "zieit",
        "ЗІЕІТ",
        "вул. Кияшка, 16-Б",
        (-3155.5, -2395.19),
        (-3167.76, -2412.24),
        475839945,
        "Головний вхід із південно-східного подвір’я. Контур звірено з картою та архівним аерознімком, деталі фасаду відтворено за фото.",
    ),
    (
        "damba",
        "Дамба",
        "Вознесенівський узвіз",
        (3227, 2024),
        (2992, 1853),
        23549668,
        "Проспект спускається через балку Капустянку. Трасу взято з мапи, ухил приблизний.",
    ),
    (
        "april",
        "Вулиця 12 Квітня",
        "вул. Героїв Крут",
        (80, -472),
        (-249, -691),
        36577543,
        "Колишня вулиця 12 Квітня біля проспекту. Вуличні меблі та оздоблення відтворено приблизно.",
    ),
    (
        "bulvar",
        "Бульвар Шевченка",
        "бульвар Шевченка",
        (466, -101),
        (474.32, -111.44),
        36771914,
        "Годинник на початку бульвару позначено на мапі. Декор відтворено приблизно.",
    ),
    (
        "balka",
        "Балка",
        "Алюмінієва балка",
        (479, 734),
        (462, 725),
        36928210,
        "Сухий фонтан із трьома чашами на галявині біля широкої алеї з боку Паркової. Положення уточнено за знімками.",
    ),
    (
        "college",
        "Електротехнічний коледж",
        "просп. Соборний, 194",
        (950, 213),
        (969, 189),
        5674898,
        "На мапі окремо позначено триповерхове та двоповерхове крила. Вхід реконструйовано.",
    ),
    (
        "station",
        "Запоріжжя I",
        "Привокзальна площа",
        (5746, 6098),
        (5784, 6098),
        156580012,
        "Запоріжжя I — головний залізничний вокзал міста. Контур будівлі взято з мапи.",
    ),
    (
        "island",
        "Хортиця",
        "Запорозька Січ",
        (-2620, -790),
        (-2621, -816),
        426011451,
        "Історичний комплекс на Хортиці. Контури будівель взято з мапи, форма дахів приблизна.",
    ),
    ('circus', 'Запорізький цирк', 'вул. Рекордна, 41', (1842, 491), (1880.47, 444.95), 112599984, 'Зверніть увагу на купол, засклене фоє, дашок над входом і сходи.'),
    ('festival', 'Площа Фестивальна', 'Соборний проспект, 164', (2224, 1222), (2261.7, 1175.32), 2852676, 'Зверніть увагу на висотну частину, низькі крила та фасад з боку площі.'),
    ('metalurh', 'Стадіон «Металург»', 'вул. Героїв Крут, 2', (-155, -232), (-136.724, -273.122), 100950791, 'Три поля спортивної школи. Розміщення трибун, воріт та прожекторів приблизне.'),
    ('city-hall', 'Запорізька міська рада', 'Соборний проспект, 206', (505, -124), (527.321, -163.074), 52501583, 'Колонада й фронтон біля бульвару Шевченка. Пропорції відновлено за фотографіями.'),
    ('dovzhenko', 'Кінотеатр ім. Довженка', 'Соборний проспект, 145', (1751, 866), (1722.929, 901.171), 60908465, 'Фасад кінотеатру з боку проспекту. Оформлення входу змінювалось.'),
    ('rainbow', 'Каскад «Райдуга»', 'Вознесенівський парк', (458, 1687), (517.68, 1606.5), None, 'Від нижньої чаші сходи ведуть до арки. Розміри терас приблизні.'),
    ('dk', 'ДК «Дніпроспецсталь»', 'Бульвар Шевченка', (370.7, 14), (411.875, 39.52), 52501586, 'Палац культури з широкими сходами й заскленим фоє. Глибину входу оцінено за фото.'),
    ('prince', 'Князь Святослав', 'Вознесенівський парк', (577.91, 1861.13), (577.91, 1846.13), None, 'Бронзова постать на гранітному постаменті біля ставка.'),
    ('steel', 'Пам’ятник сталевару', 'Проспект Металургів', (141.38, -1595.36), (141.38, -1609.36), None, 'Сталевар прикриває очі піднятою рукою. Позу відтворено приблизно.'),
    ('industry', 'Запоріжжя промислове', 'Соборний проспект', (-456.96291783844066, -874.227154233204), (-465.94, -862.21), None, 'Сталевий шпиль із металевими панелями навпроти Макдональдса.'),
    ('plane', 'Пам’ятник авіаторам', 'Бульвар Шевченка', (19.28, 475.73), (19.28, 454.73), None, 'Літак на похилому п’єдесталі. Колір узято з пізнішого знімка.'),
    ('bucket', 'Слава праці', 'Площа Фестивальна', (2198.21, 1389.18), (2198.21, 1380.18), None, 'Нахилений ківш, потік металу та золотисте колосся.'),
    ('cross', 'Меморіал жертвам Голодомору', 'Запоріжжя', (-68.07, -637.51), (-68.07, -646.51), None, 'Світлий хрест, темна стела й постать у жалобі.'),
    ('slavutych', 'Славутич-Арена', 'вул. Валерія Лобановського, 21', (-956, -1034), (-1030, -1068), 95359781, 'Трибуни, дахи та розміри плану звірено за супутниковим знімком і панорамами 2016 року. Сходи з поля на трибуни й прочинені хвіртки додано для гри.'),
]
WIDTH = dict(
    motorway=8,
    trunk=10,
    primary=11,
    secondary=8,
    tertiary=7,
    residential=5.8,
    unclassified=5.8,
    service=3.8,
    living_street=4,
    track=3,
    road=5,
    pedestrian=4,
    footway=1.8,
    path=1.35,
    steps=2,
    cycleway=2,
    tram=2.65,
    rail=2.9,
)
PLACES = [dict(zip(("id", "name", "current", "p", "target", "way", "note"), p)) for p in FOCUS]
# Only mapped ways may suppress automatic storefronts and doors.
# Sculpture nodes and the multi-basin cascade have no building outline.
for place in PLACES:
    if place["way"] is None:
        del place["way"]
BUILDING_IDS = {
    # Vocational school on Zavodska, see docs/places/zavodska-9.md.
    580830704: "college",
    # The Orbita POI nodes belong to two distinct building=yes outlines.
    117093256: "civic",
    117093249: "sports_centre",
    138150860: "apartments",
    47497166: "school",
    # The school POI n4878818124 and address 29 lie inside this block.
    311086256: "school",
    82513303: "school",
    82513218: "retail",
    475839945: "university",
    5674898: "college",
    5674899: "college",
    156580012: "train_station",
    426011451: "temple",
    # These roof outlines lost building=yes when the institution was tagged.
    # History and archive imagery distinguish the buildings from campus grounds.
    60905839: "college",
    60905885: "college",
    112577446: "kindergarten",
    353744512: "college",
    354840752: "school",
    # The archival brick tower is a closed man_made way with no building key.
    1331463300: "water_tower",
}

# Visible roof forms and documented storeys for the recovered footprints.
BUILDING_FORM = {
    580830704: dict(number="9", name="Запорізьке вище професійне училище", levels=3, roof="flat"),
    # Zaporizka across from City Mall, see docs/places/zaporizka-towers.md.
    164033368: dict(levels=9),
    164033369: dict(levels=16),
    # 16 March 2016 programme, docs/places/zavodskyi-schools.md.
    82513303: dict(number="26", name="Музична школа №4"),
    # 2015 views from Biriuk Square, docs/places/pavlokichkaska.md.
    311086256: dict(number="29", name="Запорізька гімназія №46", levels=3, colour="#c3c4c7",
                    entrances=[[4045.725, -4311.375]]),
    82513218: dict(number="25", levels=2, material="brick", colour="#bab8af", roof="flat", shop="dry_cleaning"),
    # Estimated heights above mean grade, see docs/places/orbita.md.
    117093256: dict(levels=3, height=12.6, roof="flat", material="brick"),
    117093249: dict(levels=2, height=11.4, roof="flat", abandoned=True),
    60905839: dict(roof="flat"),
    60905885: dict(roof="flat"),
    112577446: dict(levels=2, roof="hipped", name="Дитячий садок №6 «Капітошка»"),
    # OSM townhall node 5160786122 and archive, docs/places/zavodskyi-administration.md.
    311086724: dict(number="56", levels=4, roof="flat", name="Заводська районна адміністрація", amenity="townhall"),
    353744512: dict(levels=3, roof="flat"),
    354840752: dict(levels=2, roof="hipped"),
    # One-storey pavilion on the August 2016 panorama of Металлургов.
    890581233: dict(levels=1),
}


# Standalone parts verified against the full footprint layer. Most parts
# already have a parent and importing those would double their walls.
DETACHED_PARTS = {
    9298375: "office", 9298376: "office", 9298377: "public", 9298378: "cinema",
    1354163112: "college",
}


# Ruined and abandoned outlines. OSM records their present state; the game
# shows 2014–2016. Every candidate in the building window has a reviewed
# entry in ruins.json (docs/places/ruins-2016.md): "stood" keeps the outline
# with its period use, "gone" drops it with the reason. Storeys and an
# outline alone do not prove a 2016 building (several ruins are war damage to
# later builds), so a new candidate stops the import until it is reviewed.
RUINS = {r["id"]: r for r in json.loads(Path(__file__).with_name("ruins.json").read_text(encoding="utf-8"))["ruins"]}
RUIN_LIFECYCLE = ("abandoned:building", "disused:building")


# Outlines that stand off the satellite picture, metres east and south.
OUTLINE_SHIFTS = {way: r["by"] for r in json.loads(Path(__file__).with_name("outlineShifts.json").read_text(encoding="utf-8"))["shifts"] for way in r["ways"]}


def ruin_candidate(t):
    return (t.get("building") == "ruins" or t.get("ruins") == "yes" or t.get("historic") == "ruins"
            or any(k in t for k in RUIN_LIFECYCLE))


def ruin_building(oid, t):
    """Period building type for a ruin candidate, or None when it is not drawn."""
    review = RUINS.get(oid)
    if review is None or review["decision"] == "gone":
        return None
    assert review["decision"] == "stood", review
    b = t.get("building")
    if b in (None, "ruins"):
        b = next((t[k] for k in RUIN_LIFECYCLE if k in t), None)
    return review.get("type") or b or "yes"


def xy(n):
    return round((n.lon - 35.11) * EAST, 2), round((47.85 - n.lat) * SOUTH, 2)


def optional(**kwargs):
    return {k: v for k, v in kwargs.items() if v}


def crossing_tags(node):
    tags = node.tags
    return optional(node=node.id, crossing=tags.get("crossing"),
                    markings=tags.get("crossing:markings"), signals=tags.get("crossing:signals"))


def bench_tags(node):
    tags = node.tags
    seat = {k: tags[k] == "yes" for k in ("backrest", "armrest", "bin")
            if tags.get(k) in ("yes", "no")}
    if tags.get("seats") in {str(i) for i in range(1, 9)}:
        seat["seats"] = int(tags["seats"])
    if tags.get("material") == "wood":
        seat["material"] = "wood"
    return dict(node=node.id, **optional(seat=seat))


# Stop names whose OSM spelling differs from the Ukrainian form on the signs.
STOP_NAMES = {7447218147: "Бульвар Шевченка", 7447218148: "Бульвар Шевченка"}


def stop_tags(node):
    # A missing tag is unknown. Keep explicit False values through serialization.
    features = {k: node.tags[k] == "yes" for k in ("shelter", "bench", "bin", "trolleybus", "lit")
                if node.tags.get(k) in ("yes", "no")}
    if node.tags.get("departures_board") in ("timetable", "realtime", "no"):
        features["board"] = node.tags["departures_board"]
    if node.tags.get("surface") in ("asphalt", "paving_stones", "concrete"):
        features["surface"] = node.tags["surface"]
    return dict(node=node.id, stop=features)


def numeric(value):
    if value:
        match = re.fullmatch(r"([0-9]+(?:[.,][0-9]+)?)\s*(?:m|м)?", value.strip())
        if match:
            return float(match[1].replace(",", "."))


def terrain(path):
    # PixelIsPoint at the tiepoint. A small opening suppresses roof returns in the
    # surface model. Preserve the broad elevation changes rather than fitting each roof.
    with tifffile.TiffFile(path) as tif:
        meta = tif.geotiff_metadata
        _, _, _, lon, lat, _ = meta["ModelTiepoint"]
        sx, sy, _ = meta["ModelPixelScale"]
        raw = tif.asarray()
    # Keep the original 25 m grid phase so the existing height rows can be retained.
    left, top, right, bottom = BOUNDS
    step = 25
    x = (left - 86) // step * step
    z = (top - 105) // step * step + 5
    row, col = np.mgrid[z:bottom+123:step, x:right+119:step]
    # West of 35°E the neighbouring Copernicus tile has the same sample spacing.
    if 35.11 + x / EAST < lon:
        with tifffile.TiffFile(Path(path).with_name("west.tif")) as west:
            other = west.geotiff_metadata
            _, _, _, origin, north, _ = other["ModelTiepoint"]
            assert north == lat and tuple(other["ModelPixelScale"]) == tuple(meta["ModelPixelScale"])
            assert abs(origin + west.pages[0].imagewidth * sx - lon) < 1e-8
            raw = np.concatenate((west.asarray(), raw), axis=1)
            lon = origin
    i = (lat - 47.85 + row / SOUTH) / sy
    j = (35.11 + col / EAST - lon) / sx
    assert min(i.min(), j.min()) >= 0 and i.max() < raw.shape[0] and j.max() < raw.shape[1]
    h = nd.map_coordinates(raw, [i, j], order=1)
    h = nd.grey_closing(nd.grey_opening(h, size=(3, 3)), size=(3, 3))
    h = nd.gaussian_filter(h, 1.16)
    # The raw surface model includes treetops and roofs at these small plazas.
    # Feather a level foundation into the slopes so the basins sit on the ground.
    for px, pz in [(474.32, -111.44), (-2621, -815.65)]:
        y = nd.map_coordinates(h, [[(pz - z) / step], [(px - x) / step]], order=1)[0]
        weight = np.clip((58 - np.hypot(col - px, row - pz)) / 31, 0, 1)
        h += weight * (y - h)
    return dict(
        x=x, z=z, step=step, nx=h.shape[1], nz=h.shape[0], h=(np.rint(h.ravel().astype(float) * 10) / 10).tolist()
    )


def area_type(t):
    n, lu, a, leisure = t.get("natural"), t.get("landuse"), t.get("amenity"), t.get("leisure")
    if n == "water" or lu in ("reservoir", "basin") or t.get("waterway") == "riverbank":
        return "water"
    if lu == "flowerbed":
        return "flowerbed"
    if n == "wood" or lu == "forest":
        return "wood"
    if leisure in ("park", "garden", "nature_reserve"):
        return "park"
    if n in ("grassland", "scrub", "heath") or lu in ("grass", "meadow", "village_green", "recreation_ground"):
        return "grass"
    if n in ("sand", "beach"):
        return "sand"
    if leisure in ("pitch", "playground"):
        return "pitch"
    if a == "parking" and t.get("parking") not in ("underground", "multi-storey"):
        return "parking"
    if t.get("highway") == "pedestrian" and t.get("area") == "yes" or t.get("place") == "square":
        return "pedestrian"


# Grounds mapped without a building tag: school and hospital campuses, markets,
# stadiums and station sites. The archetype renderer fences and paves them.
CAMPUS = (
    ("amenity", ("school", "kindergarten", "hospital", "clinic", "university", "college", "marketplace")),
    ("leisure", ("stadium", "sports_centre")),
    ("railway", ("station",)),
)
# Purpose tags copied onto buildings. --purpose refreshes only these and campuses.
PURPOSE = ("amenity", "tourism", "startDate", "roofLevels")


# The 2015–16 schools at Bylkina 12 and Pavlokichkaska 29 are distinct.
# See docs/places/zavodskyi-schools.md.
CAMPUS_NAMES = {"w1195035879": "Запорізька загальноосвітня школа №36"}


def campus_type(t):
    for key, values in CAMPUS:
        if t.get(key) in values:
            return t[key]


def purpose_tags(t):
    return optional(
        amenity=t.get("amenity"),
        tourism=t.get("tourism"),
        startDate=t.get("start_date"),
        roofLevels=numeric(t.get("roof:levels")),
    )


def points(ring):
    return [[round(x, 2), round(z, 2)] for x, z in ring.coords[:-1]]


def clipped(poly, tolerance):
    if not REGION.intersects(poly):
        return
    if not poly.is_valid:
        poly = sh.make_valid(poly)
    if not REGION.contains(poly):
        poly = poly.intersection(REGION)
    for g in sh.get_parts(poly):
        if g.geom_type == "Polygon" and g.area > 2:
            yield sh.orient_polygons(g.simplify(tolerance))


def retail_tags(o):
    t = o.tags
    return dict(node=o.id, retail=t.get("shop") or t.get("amenity") or t.get("tourism"))


# Tenants behind a shopfront. Named points of these become signs; unnamed
# ones get a generic sign in the game ("Кафе", "Аптека", "Пошта").
TENANTS = ("cafe", "pharmacy", "restaurant", "fast_food", "bank", "bar", "pub", "post_office", "dentist", "doctors",
           "cinema", "ice_cream")
UNNAMED_TENANTS = ("cafe", "pharmacy", "restaurant", "fast_food", "bank", "bar", "pub", "post_office", "dentist")


# Only 2016 pins on a single unambiguous wall. A shop tag alone can
# also describe a kiosk or a tenant first surveyed after the cutoff.
WALL_TRADES = {r["node"]: r["shop"] for r in json.loads(Path(__file__).with_name("wallTrades.json").read_text())}


def item_type(t, node=None):
    if t.get("natural") == "tree":
        return "tree"
    if t.get("highway") in ("bus_stop", "crossing", "street_lamp"):
        return t.get("highway")
    if t.get("amenity") in ("bench", "fountain", "clock"):
        return t.get("amenity")
    if t.get("historic") in ("monument", "memorial"):
        return "monument"
    if t.get("name") == "Годинник закоханих":
        return "clock"
    if t.get("name") and (t.get("shop") or t.get("amenity") in TENANTS or t.get("tourism") == "hotel"):
        return "shop"
    if t.get("amenity") in UNNAMED_TENANTS or (node in WALL_TRADES and t.get("shop") == WALL_TRADES[node]):
        return "shop"
    if t.get("tourism") == "attraction" and t.get("name"):
        return "attraction"


def trolley_direction(t, one):
    # Geometry is reversed below for oneway=-1. Directional tags use
    # the original OSM way ordering, so flip those directions with it.
    if t.get("trolley_wire") == "yes":
        return "forward" if one else "both"
    forward = t.get("trolley_wire:forward") == "yes"
    backward = t.get("trolley_wire:backward") == "yes"
    if forward and backward:
        return "both"
    if not forward and not backward:
        return None
    return "forward" if forward != (t.get("oneway") == "-1") else "backward"


def walkway_tags(t):
    footway = t.get("footway")
    sidewalk = t.get("sidewalk")
    if t.get("oneway") == "-1":
        # Side names are relative to way order. Geometry is reversed below.
        sidewalk = {"left": "right", "right": "left"}.get(sidewalk, sidewalk)
    return optional(
        footway=footway if footway in ("sidewalk", "crossing") else None,
        sidewalk=sidewalk if sidewalk in ("no", "both", "left", "right") else None,
        widthTagged=True if footway in ("sidewalk", "crossing") and numeric(t.get("width")) else None,
    )


def yard_bend(way, points):
    # The two lanes on Verkhna overlap the long wall of Sobornyi 175.
    # Keep the crossing at the avenue and the bend beyond the yard in
    # place. Extend the yard drive along its own axis to the new junction.
    junction = [-303.69, -640.62]
    if way == 113812711 and points == [
        [-204.70, -698.21], [-481.20, -547.21], [-786.64, -385.39],
    ]:
        return [
            points[0], [-218.74, -690.54], [-239.20, -675.84],
            junction, [-334.59, -627.27], *points[1:],
        ]
    if way == 113812715 and points[-2:] == [[-317.28, -670.56], [-304.97, -643.44]]:
        return [*points[:-1], junction]
    # Clear the end walls of 148-А and Українська 57-Б together. Return
    # to the source line before the planted strip outside house 148.
    if way == 206321485 and points[-3:] == [
        [3876.58, 2163.18], [3837.87, 2195.10], [3947.61, 2332.22],
    ]:
        return points[:-2] + [
            [3836.60, 2196.11], [3876.41, 2245.85], [3882.86, 2251.31], points[-1],
        ]
    # At 175 the mapped centreline runs 66 cm from the wall. Ease the bend
    # into the paved court without moving either junction or widening the lane.
    if way == 379542220 and points[2:] == [
        [-268.97, -693.94], [-267.83, -695.84], [-267.13, -698.81],
        [-267.39, -701.08], [-268.28, -702.78], [-323.17, -745.66],
    ]:
        return points[:3] + [
            [-268.14, -695.32], [-268.05, -697.63],
            [-268.60, -699.55], [-269.51, -701.20], points[-1],
        ]
    return points
# The two current street names were both part of Lassalia in the game era.
PERIOD_ROADS = dict.fromkeys(("вулиця Микити Ханганова", "вулиця Тіграна Оганнісяна"), "вулиця Лассаля")


def add_road(roads, o, t, kind, coords, *, region=REGION):
    line = sh.LineString(coords)
    if not region.intersects(line):
        return
    one = t.get("oneway") in ("yes", "-1", "1") or t.get("junction") == "roundabout"
    lanes = numeric(t.get("lanes"))
    width = numeric(t.get("width"))
    if not width:
        width = WIDTH.get(kind, 4.5)
        if lanes:
            width = max(3.3, lanes * 3.35)
        elif one and t.get("name") in ("Соборний проспект", "Вознесенівський узвіз"):
            width = 10.05
        elif one and kind in ("primary", "secondary", "tertiary", "trunk"):
            width = 7
    if t.get("service") == "driveway":
        width = min(3.2, width)
    extra = optional(
        name=PERIOD_ROADS.get(t.get("name"), t.get("name")), lanes=lanes, surface=t.get("surface"),
        oneway=one, bridge=t.get("bridge", "no") != "no",
        trolley=trolley_direction(t, one), **walkway_tags(t),
    )
    if kind == "tram":
        extra.update(optional(
            gauge=int(t["gauge"]) if t.get("gauge", "").isdigit() else None,
            tramPower=t.get("electrified"), yard=t.get("service") == "yard",
        ))
    if not region.covers(line):
        line = line.intersection(region)
    for part in sh.get_parts(line):
        if part.geom_type != "LineString" or part.length < 0.3:
            continue
        # Shared OSM nodes on the new route are also graph junctions.
        # Retain them when a carriageway bends only slightly through a turn.
        road = part if part.bounds[1] < NORTH_EXTENSION_SEAM else part.simplify(0.18)
        p = [[round(x, 2), round(z, 2)] for x, z in road.coords]
        if t.get("oneway") == "-1":
            p.reverse()
        roads.append(dict(id=o.id, p=yard_bend(o.id, p), type=kind, w=round(min(width, 40), 2), **extra))


def market_walk(roads, items):
    # Pavla Hlazovoho, #352. OSM residential + motor_vehicle=no.
    # Keep the paved width, stop crossing and the western access road.
    # Only the zebra between the two walks inside the market disappears.
    for road in roads:
        if road["id"] == 519961709 and road["type"] == "residential":
            road["type"] = "pedestrian"
            items[:] = [i for i in items if i.get("node") != 13369147835 or i["type"] != "crossing"]


def process(path):
    roads, items, buildings, areas, campuses = [], [], [], [], []
    doors, outer, inners, banks, islands = set(), set(), set(), [], []
    ruins_seen = set()
    for r in osm.FileProcessor(path, osm.osm.RELATION):
        # 21217234 replaced the reservoir in August 2026; a December 2026 revert restored 49303.
        if r.id in (21217234, 49303):
            outer = {m.ref for m in r.members if m.role == "outer"}
            inners = {m.ref for m in r.members if m.role == "inner"}
    # The water relation uses untagged member ways. Process them before tag filtering.
    for o in (
        osm.FileProcessor(path)
        .with_locations()
        .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
        .with_filter(osm.filter.IdFilter(outer | inners | {109161124}))
    ):
        ps = [xy(n) for n in o.nodes if n.location.valid()]
        if o.id == 109161124:
            areas.append(dict(type="palisade", p=points(sh.orient_polygons(sh.Polygon(ps)).exterior)))
        elif len(ps) > 1:
            (banks if o.id in outer else islands).append(sh.LineString(ps))

    def area(poly, kind, source_id=None):
        for g in clipped(poly, 0.45 if kind == "water" else 0.25):
            holes = [points(r) for r in g.interiors]
            areas.append(dict(type=kind, p=points(g.exterior), **optional(holes=holes, id=source_id if kind == "flowerbed" else None)))

    # libosmium joins split ways and preserves interior rings before the scene is cropped.
    source = (
        osm.FileProcessor(path)
        .with_areas()
        .with_filter(
            osm.filter.KeyFilter(
                "highway",
                "railway",
                "natural",
                "entrance",
                "amenity",
                "landuse",
                "leisure",
                "building",
                "building:part",
                "man_made",
                "historic",
                "ruins",
                "abandoned:building",
                "disused:building",
                "shop",
                "name",
                "tourism",
                "waterway",
                "place",
                "water",
            )
        )
    )
    for o in source:
        if o.is_node():
            x, z = xy(o)
            if not (BOUNDS[0] < x < BOUNDS[2] and BOUNDS[1] < z < BOUNDS[3]):
                continue
            t = o.tags
            if t.get("entrance") and t["entrance"] != "no":
                doors.add(o.id)
            k = item_type(t, o.id)
            if k:
                extra = {}
                if k == "crossing":
                    extra = crossing_tags(o)
                elif k == "bench":
                    extra = bench_tags(o)
                elif k == "bus_stop":
                    extra = stop_tags(o)
                elif k == "shop":
                    extra = retail_tags(o)
                elif k == "attraction":
                    extra = dict(node=o.id)
                name = STOP_NAMES.get(o.id, t.get("name")) if k == "bus_stop" else t.get("name")
                items.append(dict(type=k, p=(x, z), **optional(name=name), **extra))
        elif o.is_way():
            t = o.tags
            k = t.get("railway") if t.get("railway") in ("tram", "rail") else t.get("highway", "")
            if (k not in WIDTH and not k.endswith("_link")) or t.get("area") == "yes" or t.get("tunnel") == "yes":
                continue
            if len(o.nodes) < 2 or not o.nodes[0].location.valid():
                continue
            coords = [xy(n) for n in o.nodes if n.location.valid()]
            if len(coords) >= 2:
                add_road(roads, o, t, k, coords)
        elif o.is_area():
            t = o.tags
            oid = o.orig_id()
            b = BUILDING_IDS.get(oid, t.get("building"))
            ruin = ruin_candidate(t)
            if ruin:
                b = ruin_building(oid, t)
                first = next((r[0] for r in o.outer_rings() if len(r) >= 4 and r[0].location.valid()), None)
                if first is not None:
                    x, z = xy(first)
                    if -4500 < x < 7800 and -3800 < z < 7700:
                        ruins_seen.add(oid)
            if not b and t.get("building:part") == "yes":
                b = DETACHED_PARTS.get(oid)
            k = area_type(t)
            site = None if b else campus_type(t)
            if not b and not k and not site and t.get("amenity") != "fountain":
                continue
            for ring in o.outer_rings():
                if len(ring) < 4 or not ring[0].location.valid():
                    continue
                x, z = xy(ring[0])
                # Allow a footprint to begin outside the clip before testing the full ring.
                if b and not (BOUNDS[0] - 385 < x < BOUNDS[2] + 470
                              and BOUNDS[1] - 465 < z < BOUNDS[3] + 475):
                    continue
                poly = sh.Polygon([xy(n) for n in ring], [[xy(n) for n in h] for h in o.inner_rings(ring)])
                if b and b not in ("no", "roof", "construction", "ruins", "greenhouse"):
                    review = RUINS.get(oid, {}) if ruin else {}
                    dx, dz = OUTLINE_SHIFTS.get(oid, (0, 0))
                    for g in clipped(translate(poly, dx, dz), 0.075):
                        attrs = optional(
                            number=t.get("addr:housenumber"),
                            levels=numeric(t.get("building:levels")) or review.get("levels"),
                            # Archive proportions fill the missing height only for this reviewed way.
                            height=numeric(t.get("height")) or (17.5 if oid == 1331463300 else None),
                            name=t.get("name"),
                            roof=t.get("roof:shape"),
                            material=t.get("building:material") or (t.get("material") if oid == 1331463300 else None),
                            colour=t.get("building:colour"),
                            shop=t.get("shop"),
                            entrances=[(x + dx, z + dz) for x, z in (xy(n) for n in ring if n.ref in doors)],
                            **purpose_tags(t),
                        )
                        attrs.update(BUILDING_FORM.get(oid, {}))
                        if review.get("abandoned") or review.get("signs") is False:
                            # Empty in 2014–2016, or the period use is unconfirmed:
                            # no tenant, cinema or name sign.
                            for k in ("shop", "amenity", "tourism", "name"):
                                attrs.pop(k, None)
                        if review.get("abandoned"):
                            attrs["abandoned"] = True
                        buildings.append(dict(id=oid, p=points(g.exterior), type=b, **attrs))
                    continue
                if site:
                    ref = ("w" if o.from_way() else "r") + str(oid)
                    for g in clipped(poly, 0.25):
                        name = CAMPUS_NAMES.get(ref, t.get("name"))
                        campuses.append(dict(id=ref, type=site, p=points(g.exterior), **optional(name=name)))
                if k:
                    area(poly, k, oid)
                elif t.get("amenity") == "fountain" and REGION.contains(poly.centroid):
                    # A multipolygon may supply several terraces. Preserve each
                    # outer ring alongside its original audio and lookup point.
                    basin = {"way" if o.from_way() else "relation": oid, "ring": points(poly.exterior)}
                    items.append(dict(type="fountain", p=[round(v, 2) for v in poly.centroid.coords[0]], basin=basin))
    unreviewed = sorted(ruins_seen - RUINS.keys())
    assert not unreviewed, f"review these ruins in ruins.json: {unreviewed}"
    stale = sorted(RUINS.keys() - ruins_seen)
    assert not stale, f"ruins.json lists outlines missing from the extract: {stale}"
    # The oblast extract clips the reservoir in the far north. Close its outer
    # ring only if the missing segment lies entirely beyond the render bounds.
    for line in sh.get_parts(sh.line_merge(sh.MultiLineString(banks))):
        if not line.intersects(REGION):
            continue
        if not line.is_ring:
            assert max(line.coords[0][1], line.coords[-1][1]) < BOUNDS[1], line.bounds
        poly = sh.Polygon(line.coords)
        for loop in sh.get_parts(sh.line_merge(sh.MultiLineString(islands))):
            if loop.is_ring and loop.intersects(REGION):
                poly = poly.difference(sh.Polygon(loop.coords))
        area(poly, "water")
    market_walk(roads, items)
    lines = [
        sh.LineString(r["p"])
        for r in roads
        if r["type"] not in ("path", "footway", "rail", "tram", "steps", "cycleway", "pedestrian")
    ]
    tree = sh.STRtree(lines)
    for item in items:
        if item["type"] == "crossing":
            p = sh.Point(item["p"])
            if lines:
                line = lines[tree.nearest(p)]
                d = line.project(p)
                a, b = line.interpolate(max(0, d - 1)), line.interpolate(d + 1)
                item["angle"] = round(float(np.arctan2(b.y - a.y, b.x - a.x)), 4)
    # Walk from the district hall stairs to footway 1436944001. Estimated edges.
    if any(b["id"] == 311086724 for b in buildings):
        areas.append(dict(id=-311086724, type="pedestrian",
                          p=[[2990.46, -4906.13], [2995.92, -4908.21], [2988.73, -4927.09], [2983.28, -4925.01]], holes=[]))
    print(Counter(i["type"] for i in items), Counter(a["type"] for a in areas))
    print(Counter(c["type"] for c in campuses))
    return dict(roads=roads, items=items, buildings=buildings, areas=areas, campuses=campuses, places=PLACES, bounds=BOUNDS)


def refresh_purpose(city, fresh):
    """Copy purpose tags and campus grounds from a fresh extract onto the
    committed snapshot. Geometry, ids and every other key stay unchanged."""
    found = {}
    for b in fresh["buildings"]:
        found.setdefault(b["id"], {k: b[k] for k in PURPOSE if k in b})
    for b in city["buildings"]:
        for k in PURPOSE:
            b.pop(k, None)
        b.update(found.get(b["id"], {}))
    city["campuses"] = fresh["campuses"]
    return city


# Mapped names tied to Russia. A null drops the name: docs/no-russian-content.md.
PUBLIC_NAMES = json.loads(Path(__file__).with_name("publicNames.json").read_text(encoding="utf-8"))


def write(city, out):
    for row in city["items"] + city["buildings"]:
        if row.get("name") in PUBLIC_NAMES:
            row["name"] = PUBLIC_NAMES[row["name"]]
            if row["name"] is None:
                del row["name"]
    out.write_text(json.dumps(city, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")


def validate(city):
    solids = [sh.Polygon(b["p"]) for b in city["buildings"]]
    lakes = [sh.Polygon(a["p"], a.get("holes")) for a in city["areas"] if a["type"] == "water"]
    assert all(g.is_valid and g.exterior.is_ccw for g in solids + lakes)
    assert any(w.contains(sh.Point(-1030, -2970)) for w in lakes), "upper river missing"
    tree = sh.STRtree(solids + lakes)
    for p in city["places"]:
        point = sh.Point(p["p"])
        assert not len(tree.query(point, predicate="dwithin", distance=1.3)), p["name"]


if __name__ == "__main__" and sys.argv[1] == "--purpose":
    # python prepare.py --purpose region.osm.pbf [city.json]
    # Refresh amenity/tourism/start_date/roof:levels and campus grounds in place.
    out = Path(sys.argv[3]) if len(sys.argv) > 3 else Path(__file__).with_name("city.json")
    city = refresh_purpose(json.loads(out.read_text(encoding="utf-8")), process(sys.argv[2]))
    print(sum(any(k in b for k in PURPOSE) for b in city["buildings"]), "buildings with purpose tags,",
          len(city["campuses"]), "campus polygons")
    write(city, out)
elif __name__ == "__main__":
    city = process(sys.argv[1])
    city["terrain"] = terrain(sys.argv[2])
    validate(city)
    print({k: len(v) for k, v in city.items()})
    for p in PLACES:
        for b in city["buildings"]:
            if b["id"] == p.get("way"):
                print(p["name"], b["id"], b["type"], b.get("levels"))
    write(city, Path(__file__).with_name("city.json"))
