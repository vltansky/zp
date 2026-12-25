"""Crowns beside the streets named in src/streetSpecies.ts. Pipe to streetPlan.ts.

See docs/street-species.md."""
from contextlib import ExitStack
import json
from pathlib import Path
import re
import sys

from avenue_trees import survey
from tree_survey import ROOT, open_tiles

REACH = 7  # roadsideSpecies looks no further from the kerb
DRIVES = {"primary", "secondary", "tertiary", "residential", "unclassified", "living_street"}

if __name__ == "__main__":
    names = set(re.findall(r"^  '([^']+)':\[", (ROOT.parent / "src/streetSpecies.ts").read_text(), re.M))
    ways = [r for r in json.loads((ROOT / "city.json").read_text())["roads"]
            if r.get("name") in names and r["type"] in DRIVES]
    with ExitStack() as stack:
        json.dump(list(survey(open_tiles(stack, Path(sys.argv[1])), ways, REACH)), sys.stdout)
