"""Extract repeatable window runs from local render geometry, without inferring site identity."""
import argparse
import hashlib
from collections import defaultdict
import json
import math
from pathlib import Path

from shapely import LineString, Polygon, STRtree


def runs(windows):
    planes = defaultdict(list)
    for x,z,sill,w,h,u,v in windows:
        if w < .65 or h < .8:
            continue
        # Face tangents preserve the exterior side. Some wings share a plane
        # but never a run, so split on the actual gap between successive panes.
        key = (round(u,4),round(v,4),round(z*u-x*v,1),round(sill,1),round(w,2),round(h,2))
        planes[key].append((x*u+z*v,x,z))
    result = []
    for (u,v,_,sill,w,h), row in planes.items():
        if len(row)<3:
            continue
        row.sort()
        first = 0
        while first+2<len(row):
            pitch = row[first+1][0]-row[first][0]
            if not w+.12 < pitch <= 7:
                first+=1
                continue
            last=first+1
            while last+1<len(row) and abs(row[last+1][0]-row[last][0]-pitch)<.065:
                last+=1
            if last-first>=2:
                centre = [(a+b)/2 for a,b in zip(row[first][1:],row[last][1:])]
                result.append(dict(x=round(centre[0],2),z=round(centre[1],2),u=u,v=v,
                                   pitch=round(pitch,3),width=w,height=h,sill=sill,count=last-first+1))
            first=last
    return result


def view(row, tree):
    x,z,u,v=(row[k] for k in ("x","z","u","v"))
    # Three sight lines include the first and last bays. Block on all
    # footprints, even the same building when its return obscures this wall.
    span=row["count"]*row["pitch"]
    for d in (max(11,span*.95), max(8,span*.68),max(6,span*.48)):
        a,b=x-v*d,z+u*d
        if any(len(tree.query(LineString([(a,b),(x+s*u-v*.35,z+s*v+u*.35)]),
                              predicate="intersects")) for s in (-span*.45,0,span*.45)):
            continue
        return dict(x=round(a,3),z=round(b,3),yaw=round(math.atan2(x-a,b-z),6),
                    pitch=round(math.atan2(row["sill"]+row["height"]/2-1.65,d),6),
                    fov=round(math.degrees(2*math.atan(.41*span/d)),3),hour=10)
    return None


def shell_key(b):
    # A relation may have several outer shells, including two sharing a
    # vertex. Winding and start vertex must not affect the fingerprint.
    points=sorted(map(tuple,b["p"]))
    digest=hashlib.sha256(json.dumps(points).encode()).hexdigest()[:12]
    return f'{b["id"]}-{digest}'


def inventory(buildings):
    tree=STRtree([Polygon(b["p"]) for b in buildings])
    for b in buildings:
        b["key"]=shell_key(b)
        openings=b.pop("windows")
        rows=runs(openings)
        # Deterministic ranking lets later sweeps reuse cameras after a change
        # in tint or glazing width. Do not use array index as building identity.
        rows.sort(key=lambda r:(-r["count"],abs(r["sill"]-4.5),r["x"],r["z"]))
        b.update(panes=len(openings),runs=len(rows))
        if rows:
            b["row"]=rows[0]
            seen=set()
            for r in rows:
                key=(r["x"],r["z"],r["u"],r["v"],r["count"])
                if key in seen:
                    continue
                seen.add(key)
                camera=view(r,tree)
                if camera:
                    b.update(row=r,camera=dict(id=f'wall-{b["key"]}',**camera))
                    break
        yield b


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inventory",type=Path)
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    data=json.loads(args.inventory.read_text())
    if not data or len({shell_key(b) for b in data})!=len(data):
        raise ValueError("Supply a nonempty inventory with unique building identifiers")
    buildings=list(inventory(data))
    args.output.write_text(json.dumps(buildings,ensure_ascii=False,separators=(",",":")))
    print(len(data),"buildings,",sum(b["panes"] for b in data),"panes,",
          sum(b["runs"] for b in data),"runs,",sum("row" in b for b in data),"with rows,",
          sum("camera" in b for b in data),"candidate views")
