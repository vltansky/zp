"""Estimate the unknown ZDIA photo position on both candidate footprints.

The 440 x 528 image is only needed for review. See docs/reveals.md.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]


def fit(outline, edge, threshold, elevations, check_sightline):
    end, start = outline[edge:edge + 2]
    length = np.linalg.norm(end - start)
    along = (end - start) / length
    normal = np.array([-along[1], along[0]])
    origin = start + .48 * length * along
    left = np.linalg.norm(outline[edge + 2] - start)
    right = np.linalg.norm(outline[edge - 1] - end)
    shaft = .27 * length
    datum = elevations(outline).mean() + threshold

    # Metres in the entrance frame and pixels on the archived image.
    # Preserve order so individual control residuals remain comparable.
    anchors = np.array([
        [-2.9, 2.29, 3.37, 126, 392], [2.9, 2.29, 3.37, 270, 403],
        [-2.9, 2.15, 0, 126, 473], [2.9, 2.15, 0, 270, 468],
        [-1.5, .1, 2.6, 175, 419],
        [shaft, .03, 2.34 - threshold + 3.05, 245, 372],
        [shaft, .03, 2.34 - threshold + 3.05 * 7, 245, 152],
        [.52 * length, 0, 28.1 - threshold, 264, 124],
        [.52 * length, 0, .04, 268, 468],
        [-.48 * length, left, 0, 120, 479],
        [.52 * length, right, 24, 307, 122],
        [.52 * length, right, 0, 308, 472],
        [length * (3.5/6 - .48), 0, 2.49 - threshold + 3.05 * 3, 210, 300],
    ])

    def residual(params):
        offset, distance, yaw, pitch, fov = params
        camera = origin + along * offset + normal * distance
        eye = elevations(camera[None, :])[0] + 1.64 - datum
        x, depth, y, u, v = anchors.T
        dx, dz, dy = x - offset, distance - depth, y - eye
        lateral = np.cos(yaw)*dx - np.sin(yaw)*dz
        forward = np.sin(yaw)*dx + np.cos(yaw)*dz
        vertical = dy*np.cos(pitch) - forward*np.sin(pitch)
        scale = 264 / np.tan(np.radians(fov/2)) / (forward*np.cos(pitch) + dy*np.sin(pitch))
        pixels = np.column_stack([220 + lateral*scale - u, 264 - vertical*scale - v])
        if not check_sightline:
            # Baseline fits the flat wall alone. Adding the
            # projected side wings distinguishes a plausible shot from a hidden porch.
            return pixels[[0, 1, 2, 3, 4, 5, 6, 7, 8, 12]].ravel()
        # A small reprojection error is possible from behind the left wing.
        # Penalise rays to the door and canopy crossing its outer corner.
        def clearance(x, depth):
            t = (left - depth) / (distance - depth)
            return min(0., .48*length + x + (offset - x)*t)
        return np.r_[pixels.ravel(), 110*clearance(-3.05, 2.29), 110*clearance(-1.57, .11)]

    result = least_squares(residual, [-12, 17, .5, .415, 55], loss="soft_l1", f_scale=18,
                           bounds=([-35, 10, 0, .2, 30], [0, 35, 1.4, .79, 80]))
    if not result.success:
        raise ValueError(result.message)
    offset, distance, yaw, pitch, fov = result.x
    x, z = origin + along * offset + normal * distance
    return dict(x=x, z=z, yaw=np.arctan2(along[1], along[0])+yaw, pitch=pitch, fov=fov, hour=11)


def candidates():
    city = json.loads((ROOT / "data/city.json").read_text())
    terrain = city["terrain"]
    heights = np.asarray(terrain["h"]).reshape(terrain["nz"], terrain["nx"])

    def elevations(points):
        grid = (points - [terrain["x"], terrain["z"]]) / terrain["step"]
        return map_coordinates(heights, grid[:, ::-1].T, order=1)

    for key, owner, edge, rise, expected in [
        ("fan", 163557381, 10, 1.2, [-969.76, -693.82]),
        ("tre", 163557382, 2, 1.1, [-1048.61, -709.45]),
    ]:
        outline = np.array(next(b["p"] for b in city["buildings"] if b["id"] == owner))
        if not np.allclose(outline[edge], expected, atol=.05):
            raise ValueError(f"Check orientation of entrance edge on {owner}")
        for check in (False, True):
            label = "clear" if check else "raw"
            yield dict(id=f"{key}-{label}", **fit(outline, edge, rise, elevations, check))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    path = parser.parse_args().output
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(list(candidates()), indent=2) + "\n")
