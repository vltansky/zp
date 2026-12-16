"""Join the passage review TSV on stdin to public OSM street names and map links."""
import csv
import sys

import osmium


def address_review(source, incoming, outgoing):
    reader = csv.DictReader(incoming, delimiter="\t")
    rows = list(reader)
    keys = {int(key) for row in rows for key in row["group"].split("/")}
    ways = {}
    relations = {}
    # Game IDs include building relations. A way and a relation can have
    # the same number, so only accept a matching house number as evidence.
    for obj in osmium.FileProcessor(source).with_filter(
        osmium.filter.EntityFilter(osmium.osm.WAY | osmium.osm.RELATION)
    ):
        if obj.id not in keys or not obj.tags.get("addr:housenumber"):
            continue
        table = ways if obj.is_way() else relations
        table[(obj.id, obj.tags["addr:housenumber"])] = obj.tags.get("addr:street", "")

    def address(key, number):
        pair = (int(key), number)
        if (pair in ways) == (pair in relations):
            return ["", ""]
        kind, table = ("way", ways) if pair in ways else ("relation", relations)
        return [table[pair], f"https://www.openstreetmap.org/{kind}/{key}"]

    writer = csv.writer(outgoing, delimiter="\t")
    writer.writerow([*reader.fieldnames, "street", "OSM", "other street", "other OSM"])
    for row in rows:
        other = address(row["ref"], row["detail"]) if row["kind"] == "gap" else ["", ""]
        writer.writerow([*row.values(), *address(row["building"], row["number"]), *other])


if __name__ == "__main__":
    address_review(sys.argv[1], sys.stdin, sys.stdout)
