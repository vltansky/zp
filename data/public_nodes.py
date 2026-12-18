"""Audit public installations missed by the monument/memorial tag pair."""

import json
import math
from collections import Counter
import sys
from pathlib import Path

TAGS = (("historic", "cannon"), ("man_made", "flagpole"),
        ("tourism", "artwork"), ("tourism", "attraction"))


def category(tags):
    if tags.get("historic") in ("monument", "memorial"):
        return None
    return next((v for k, v in TAGS if tags.get(k) == v), None)


def review(points, bounds, anchors):
    left, top, right, bottom = bounds
    rows = []
    for node, (x, z), tags in points:
        kind = category(tags)
        if kind is None or not (left <= x <= right and top <= z <= bottom):
            continue
        # An attraction can label a whole site. A nearby anchor is a clue
        # for comparison, never a reason to suppress another mapped object.
        nearest = min((math.hypot(x-u, z-v) for u, v in anchors), default=None)
        rows.append(dict(node=node, x=x, z=z, kind=kind,
                         name=tags.get("name:uk") or tags.get("name", ""),
                         height=tags.get("height"),
                         distance=None if nearest is None else round(nearest, 2)))
    return sorted(rows, key=lambda r: (r["kind"], r["node"]))


def nodes(source):
    import osmium
    reader = osmium.FileProcessor(source, osmium.osm.NODE).with_filter(osmium.filter.TagFilter(*TAGS))
    for n in reader:
        if n.location.valid():
            xy = [round((n.location.lon-35.11)*74800, 2), round((47.85-n.location.lat)*111180, 2)]
            yield n.id, xy, dict(n.tags)


def report(rows):
    groups = dict(artwork="Арт-объекты", attraction="Достопримечательности",
                  cannon="Исторические пушки", flagpole="Флагштоки")
    counts = Counter(r["kind"] for r in rows)
    lines = ["# Проверка объектов за пределами списка памятников", "",
             "Проверены отдельные точки OSM в пределах игры. Расстояние указано до ближайшей "
             "опорной точки из очереди памятников. Малое расстояние требует проверки на дубль. "
             "Участок, здание или уже смоделированный объект тоже могут иметь такую метку.", ""]
    for kind, title in groups.items():
        lines.extend([f"## {title} · {counts[kind]}", ""])
        for row in rows:
            if row["kind"] != kind:
                continue
            node = row["node"]
            name = (row["name"] or "Без названия").replace("[", "(").replace("]", ")")
            lat, lon = 47.85-row["z"]/111180, 35.11+row["x"]/74800
            url = f"https://www.google.com/maps/@{lat:.7f},{lon:.7f},100m/data=!3m1!1e3"
            distance = str(row["distance"]) + " м" if row["distance"] is not None else "нет привязок"
            lines.append(f"- [{name}]({url}) · [OSM {node}](https://www.openstreetmap.org/node/{node}) · {distance}")
        lines.append("")
    return "\n".join(lines)


if __name__ == "__main__":
    source, inventory, output = sys.argv[1:]
    index = json.loads(Path(inventory).read_text())
    result = review(nodes(source), index["bounds"], index["anchors"])
    Path(output).write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    Path(output).with_suffix(".md").write_text(report(result))
    print(len(result), "nodes")
