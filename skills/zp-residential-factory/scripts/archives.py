"""Public archive metadata only. Do not download images or treat nearby hits as matches."""

import argparse
import csv
import json
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from audit import external


def query(source, row, radius):
    x, y = float(row["lon"]), float(row["lat"])
    dx, dy = radius / 74800, radius / 111180
    if source == "pastvu":
        url = "https://pastvu.com/api2"
        params = dict(
            method="photo.getByBounds",
            params=json.dumps(dict(z=18, bounds=[y - dy, x - dx, y + dy, x + dx])),
        )
    elif source == "kartaview":
        url = "https://api.kartaview.org/2.0/photo/"
        params = dict(
            nwLat=y + dy, nwLng=x - dx, seLat=y - dy, seLng=x + dx, itemsPerPage=100
        )
    elif source == "commons":
        url = "https://commons.wikimedia.org/w/api.php"
        params = dict(
            action="query",
            format="json",
            list="geosearch",
            gsnamespace=6,
            gscoord=f"{y}|{x}",
            gsradius=radius,
            gslimit=100,
        )
    else:
        url = "https://api.panoramax.xyz/api/search"
        params = dict(bbox=f"{x - dx},{y - dy},{x + dx},{y + dy}", limit=100)
    return url + "?" + urlencode(params)


def parse(source, data):
    if source == "pastvu":
        result = data["result"]
        return result["photos"], bool(result.get("clusters"))
    if source == "kartaview":
        result = data["result"]
        return result["data"], bool(result.get("hasMoreData"))
    if source == "commons":
        return data["query"]["geosearch"], "continue" in data
    return data["features"], any(i.get("rel") == "next" for i in data.get("links", []))


def describe(data):
    """Keep the raw response size separate from provider-deleted records."""
    items = data["items"]
    deleted = sum(item.get("status") == "deleted" for item in items)
    suffix = f" ({deleted} marked deleted)" if deleted else ""
    return f"{data['status']} {len(items)}{suffix}"


def search(url, source):
    req = Request(
        url,
        headers={
            "User-Agent": "ZP-residential-review/1.0 (https://github.com/vltansky/zp)"
        },
    )
    with urlopen(req, timeout=25) as response:
        data = json.loads(response.read(8_000_000))
    items, more = parse(source, data)
    if not isinstance(items, list):
        raise ValueError("Invalid archive response")
    return dict(status="partial" if more or len(items) >= 100 else "ok", items=items)


def run():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("run", type=external_path)
    p.add_argument("source", choices=["pastvu", "kartaview", "commons", "panoramax"])
    p.add_argument("--radius", type=int, default=115)
    p.add_argument("--limit", type=int, default=5)
    p.add_argument("--both", action="store_true")
    p.add_argument(
        "--fetch", action="store_true", help="Allow public metadata requests"
    )
    args = p.parse_args()
    if not 10 <= args.radius <= 500 or args.limit < 1:
        p.error("Use 10–500 m and a positive limit")
    with open(args.run / "review.csv") as f:
        rows = list(csv.DictReader(f))
    sent = 0
    for row in rows:
        if args.both and not (
            int(row["entries_A"] or 0) and int(row["entries_B"] or 0)
        ):
            continue
        url = query(args.source, row, args.radius)
        key = row["key"]
        if len(key) != 6 or any(c not in "0123456789abcdef" for c in key):
            p.error("Invalid key")
        file = external(
            args.run / "references" / f"{args.source}-{args.radius}-{key}.json"
        )
        if file.exists():
            continue
        if sent >= args.limit:
            break
        print(key, url, flush=True)
        if args.fetch:
            if sent:
                time.sleep(3)
            try:
                result = search(url, args.source)
            except Exception as error:
                # Leave no empty cache file. Stop the provider, including on rate limits.
                raise SystemExit(
                    f"{key} incomplete: {error}. Stop and record the gap. Respect provider backoff."
                ) from None
            with file.open("x") as f:
                json.dump(dict(url=url, key=key, **result), f, ensure_ascii=False)
            print(describe(result))
        sent += 1


def external_path(path):
    from pathlib import Path

    return external(Path(path))


if __name__ == "__main__":
    run()
