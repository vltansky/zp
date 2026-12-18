"""Batch audit of generated facade rows and the local, camera-registered photos."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import subprocess

from PIL import Image
from bay_fit import measure as scan
from facade_bands import profile, projected_band
from facade_rows import inventory
from perception import FRAMES, digest, measure, permits

QA = Path(__file__).resolve().parent
ROOT = QA.parent
AXES = ("x", "z", "yaw", "pitch", "fov")


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")))


def find_camera(path, key):
    cameras = read(path)
    matches = [c for c in cameras if c["id"] == key]
    if len(matches) != 1:
        raise ValueError(f"{path}: missing or ambiguous view {key}")
    return matches[0]


def reference_file(refs, entry):
    name=entry["photo"]
    if Path(name).name!=name:
        raise ValueError(f"{entry['id']}: use a local filename")
    folder=entry.get("collection")
    if folder:
        if not re.fullmatch(r"[A-Za-z0-9_-]+",folder):
            raise ValueError("Invalid reference collection")
        if (refs/folder/name).is_file():
            return refs/folder/name
    return refs/name


def plan(items, refs, manifest):
    # Always resolve the actual shell, never choose the closest building
    # to a photo location. A single OSM relation may contain multiple parts.
    by_key = {item["key"]: item for item in items}
    counts = Counter(item["id"] for item in items)
    by_id = {item["id"]: item for item in items if counts[item["id"]] == 1}
    catalog = read(QA/"facadePhotos.json")
    names={p["id"]:p["name"] for p in read(ROOT/"data/city.json")["places"]}
    rows = []
    for c in read(QA/"cameras.json"):
        key = c["id"]
        if key not in FRAMES:
            continue
        photo, fingerprint = FRAMES[key]
        rows.append(dict(id=key, name=names[key], credit=c["credit"], source=c["source"], photo=photo, sha256=fingerprint,
                         pose={**{k:c[k] for k in AXES}, "id":key, "hour":9.5,
                               "viewportWidth":c["width"], "viewportHeight":c["height"]},
                         building=catalog["buildings"].get(key), band=catalog["bands"].get(key),
                         evidence=c.get("evidence")))
    for entry in catalog["extras"]:
        rows.append(dict(entry,pose=find_camera(QA/entry["camera"],entry["id"])))
    # A folder of photographs taken at proposed poses needs no manual
    # per-frame coordinates. Their geometry still needs a visual review.
    for path in sorted(refs.glob("wall-*")):
        if path.suffix.lower() not in {".jpg",".png",".webp",".jpeg"}:
            continue
        key=path.stem[5:]
        item=by_key.get(key)
        if not item or "camera" not in item:
            raise ValueError(f"Unregistered shell or camera: {path.name}")
        rows.append(dict(id=path.stem, building=key, photo=path.name, sha256=digest(path),
                         name=path.stem, source="local", pose=item["camera"],auto=True,
                         band=projected_band(item["row"],item["camera"])))
    if manifest:
        rows.extend(read(manifest))
    seen=set()
    for entry in rows:
        key=entry["id"]
        if not re.fullmatch(r"[A-Za-z0-9_-]+",key) or key in seen:
            raise ValueError(f"Invalid or duplicate camera id: {key}")
        seen.add(key)
        bid=entry.get("building")
        if bid is not None:
            item=by_key.get(bid) if isinstance(bid,str) else by_id.get(bid)
            if not item:
                raise ValueError(f"{bid}: use a unique id or full shell key")
            entry["key"]=item["key"]
        pose=entry["pose"]
        if pose.get("id")!=key or not all(k in pose for k in AXES):
            raise ValueError(f"{key}: missing camera or mismatched pose")
        filename=entry["photo"]
        source=reference_file(refs,entry)
        entry["available"]=source.is_file()
        if source.is_file() and digest(source)!=entry["sha256"]:
            raise ValueError(f"{filename}: unexpected crop or revision")
    return rows


def check_camera(pose, actual, stats):
    fields=(*AXES,"hour","viewportHeight","viewportWidth","weather","quality")
    if any(actual.get(k)!=pose.get(k) for k in fields):
        raise ValueError(f"{pose['id']}: stale capture settings")
    if (not stats["free"] or stats["lost"] or
            any(abs(stats[k]-pose[k])>.001 for k in ("x","z"))):
        raise ValueError(f"{pose['id']}: camera displaced or WebGL context lost")


def compare(entry, photo, shot):
    pose=entry["pose"]
    with Image.open(photo) as original, Image.open(shot) as rendered:
        if rendered.size != (pose.get("viewportWidth",1120),pose.get("viewportHeight",680)):
            raise ValueError(f"{shot}: unexpected viewport")
        result={}
        if permits(entry,"wholeFrame"):
            result["ssim"]=round(float(measure(original,rendered)[-1]),5)
        if entry.get("collection"):
            result["review"]="Ориентировочный ракурс. Сверить перспективу и границы кадра."
        band=entry.get("band")
        if entry.get("auto") and (not band or abs(original.width/original.height-1120/680)>.005):
            result["review"]="Проверить кадрирование и масштаб"
        elif band and permits(entry,"windowBand"):
            a=profile(original,band["reference"],band["count"])
            b=profile(rendered,band["render"],band["count"])
            result.update(photoBand=a,renderBand=b)
            if band.get("review") or not (a["reliable"] and b["reliable"]):
                result["review"]=band.get("review") or "Слабый сигнал на границах"
            else:
                result["widthError"]=abs(a["width"]-b["width"])
    for name,filename in [("mall1","ukrainaFit.json"),("station","stationFit.json")]:
        if entry["id"]==name and permits(entry,"jambs"):
            fitted=scan(read(QA/filename),photo,[shot])
            result["jambs"]=fitted["renders"][0]
            result["jambs"].pop("image")
            result["referencePixels"]=fitted["reference"]["pixels"]
    return result


def assigned(items, views):
    # The geometric proxy is restricted to one identified building family.
    # It never counts as photographic coverage or changes any world data.
    sample=next((v for v in views if v["id"]=="alef" and permits(v,"windowBand") and "widthError" in v),None)
    linked=[v for v in views if v["available"] and "key" in v]
    direct={v["key"] for v in linked if not v.get("auto")}
    pending={v["key"] for v in linked if v.get("auto")}
    for b in items:
        if b["key"] in direct:
            b["state"]="photo"
        elif b["key"] in pending:
            b["state"]="candidate"
        elif (sample and b.get("school") and not b.get("manual") and b.get("row")
              and b["row"]["count"]>=4 and b["levels"]>=2):
            b["state"]="estimate"
            b["glassShare"]=round(100*b["row"]["width"]/b["row"]["pitch"],1)
        elif "camera" in b:
            b["state"]="queue"
        elif "row" in b:
            b["state"]="blocked"
        else:
            b["state"]="other"
    return dict(Counter(b["state"] for b in items))


def families(items):
    """Rank unphotographed modules. Similar geometry is a sampling hint only."""
    groups={}
    for b in items:
        if b["state"]!="queue" or b.get("manual") or b.get("school"):
            continue
        r=b["row"]
        # Quarter-metre buckets keep near-identical procedural bays together.
        # Require two independent sites before proposing a reusable sample.
        key=(b.get("type"),b["levels"],*(round(r[k]*4) for k in ("pitch","width","height")))
        groups.setdefault(key,[]).append(b)
    result=[]
    for buildings in groups.values():
        if len(buildings)<2:
            continue
        # Prefer a row of about eight bays, then the building closest to
        # the home origin. A stable key breaks ties across repeated sweeps.
        buildings.sort(key=lambda b:(abs(b["row"]["count"]-8),
                                      b["row"]["x"]**2+b["row"]["z"]**2,b["key"]))
        sample=buildings[0]
        for b in buildings:
            b.update(groupSize=len(buildings),example=sample["key"])
        result.append(sample)
    return sorted(result,key=lambda b:(-b["groupSize"],b["key"]))


def previous(before):
    if not before:
        return {}
    data=read(before/"poses.json")
    if data.get("errors"):
        raise ValueError("Invalid baseline shots")
    result={}
    for record in data["records"]:
        pose={k:record[k] for k in AXES}
        if (not record["free"] or record["contextLost"] or
                record["live"][:5]!=list(pose.values())):
            raise ValueError("Baseline camera was displaced")
        result[record["id"]]=dict(**pose,id=record["id"],hour=data["hour"],
                                  viewportWidth=record["width"],viewportHeight=record["height"],
                                  quality=data["quality"],weather=data["weather"])
    return result


def controls(items, folders):
    by_key={b["key"]:b for b in items}
    for folder in folders:
        capture=read(folder/"results.json")
        if capture["errors"]:
            raise ValueError(f"Invalid inspection views in {folder}")
        stats={r["id"]:r for r in capture["report"]}
        for pose in read(folder/"poses.json"):
            key=pose["id"]
            if not key.startswith("wall-"):
                continue
            check_camera(pose,pose,stats[key])
            b=by_key[key[5:]]
            if "inspection" in b:
                raise ValueError(f"Duplicate inspection of {key}")
            path=folder/(key+".png")
            with Image.open(path) as image:
                check={"frame":str(path.resolve()),"pose":pose}
                # Repositioned cameras need a new registration. Do not score
                # the default projection when obstacles forced a different pose.
                if pose==b.get("camera") and image.size==(1120,680):
                    band=projected_band(b["row"],pose)
                    if band:
                        check["signal"]=profile(image,band["render"],band["count"])
                b["inspection"]=check


def generate(items, views, refs, shots, out, before=None):
    baseline=previous(before)
    poses=read(shots/"poses.json") if shots else []
    report=read(shots/"results.json") if shots else {"report":[],"errors":[]}
    live={v["id"]:v for v in report["report"]}
    recorded={p["id"]:p for p in poses}
    if report["errors"] or len(live)!=len(poses) or len(live)!=len(report["report"]) or set(live)!=set(recorded):
        raise ValueError("Invalid or incomplete browser capture")
    public=[]
    for entry in views:
        key=entry["id"]
        row=dict(entry)
        if entry["available"]:
            check_camera(entry["pose"],recorded[key],live[key])
            photo=reference_file(refs,entry)
            frame=shots/(key+".png")
            row.update(compare(entry,photo,frame))
            if key in baseline:
                expected=dict(quality=1,weather="Clear") | entry["pose"]
                if baseline[key]!=expected:
                    raise ValueError(f"{key}: baseline settings changed")
                old=before/(key+".png")
                row["before"]=dict(frame=str(old.resolve()),**compare(entry,photo,old))
            # Local review only. Files are not copied to the site's asset folder.
            row.update(cameraStats=live[key],frame=str(frame.resolve()),original=str(photo.resolve()))
        public.append(row)
    states=assigned(items,public)
    samples=families(items)
    save(out/"samples.json",[b["camera"] for b in samples])
    summary=dict(groups=len(samples),grouped=sum(b["groupSize"] for b in samples),
                 buildings=len(items),inspections=sum("inspection" in b for b in items),rows=sum(b["runs"] for b in items),
                 proposals=sum("camera" in b for b in items),states=states,
                 views=sum(r["available"] for r in public),missing=[r["id"] for r in public if not r["available"]])
    save(out/"photos.json",public)
    save(out/"summary.json",summary)
    save(out/"map.json",items)
    save(out/"queue.json",[b["camera"] for b in items if "camera" in b and b["state"] in {"queue","estimate"}])
    print(summary)
    return summary


def review(out):
    payload={key:read(out/(key+".json")) for key in ("map","photos","summary")}
    content=json.dumps(payload,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
    page=(QA/"facadeReview.html").read_text()
    (out/"index.html").write_text(page.replace("__REVIEW_DATA__",content))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references",type=Path)
    parser.add_argument("out",type=Path)
    parser.add_argument("--extra",type=Path,help="JSON array of additional registered camera/photo pairs")
    parser.add_argument("--game",type=Path,default=ROOT/"dist/Zaporizhzhia.html")
    parser.add_argument("--geometry",type=Path,help="Explicitly reuse a matching facadeInventory output")
    parser.add_argument("--shots",type=Path,help="Reuse a matching layers run with the same build")
    parser.add_argument("--before",type=Path,help="Earlier pnpm compare directory")
    parser.add_argument("--controls",type=Path,action="append",default=[],help="Additional layers views named wall-<key>")
    args=parser.parse_args()
    refs,out=args.references.resolve(),args.out.resolve()
    if not refs.is_dir():
        parser.error("Supply a directory of locally held photographs")
    out.mkdir(exist_ok=True,parents=True)
    geometry=args.geometry or out/"geometry.json"
    if not args.geometry:
        subprocess.run(["node","qa/facadeInventory.mjs",geometry],cwd=ROOT,check=True)
    items=list(inventory(read(geometry)))
    if len({b["key"] for b in items})!=len(items) or not items:
        raise ValueError("Missing or ambiguous outlines")
    views=plan(items,refs,args.extra)
    poses=[r["pose"] for r in views if r["available"]]
    save(out/"poses.json",poses)
    save(out/"version.json",None)
    if not poses:
        controls(items,args.controls)
        generate(items,views,refs,None,out)
        review(out)
        return
    shots=args.shots or out/"shots"
    game=args.game.resolve()
    version=digest(game)
    if not args.shots:
        subprocess.run(["node","qa/layers.mjs",shots.resolve(),game,out/"poses.json"],cwd=ROOT,check=True)
        if digest(game)!=version:
            raise ValueError("Game changed during capture")
        save(shots/"version.json",version)
    if read(shots/"version.json")!=version:
        raise ValueError("Screenshots and game are different versions")
    controls(items,args.controls)
    generate(items,views,refs,shots,out,args.before)
    review(out)
    save(out/"version.json",version)


if __name__=="__main__":
    main()
