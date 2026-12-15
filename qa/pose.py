"""Estimate the school-lane camera from the July 2015 ZaBor still.

Run python3 qa/pose.py from the project. Requires NumPy and SciPy.
The reviewed still is https://s16.postimg.cc/9e11lfrc5/dom24.jpg.
Only the point annotations below are required. The solver runs offline and
leaves camera presets untouched for independent review of any adjustments.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.optimize import least_squares

PROJECT = Path(__file__).resolve().parents[1]
ARCH = 16.79
BALCONY = 24.08
WINDOW = 20.44

# Columns are model metres along the long wall, relief, elevation above the
# building datum, then manually chosen image coordinates in the 430x600 still.
# Keep their order stable so individual residuals can be compared across runs.
CONTROLS = np.array([
    [ARCH, .21, 7.04, 98, 44],          # arch crown
    [ARCH, .21, .89, 101, 520],         # lower ledge
    [ARCH-1.53, .21, 5.52, 37, 108],    # left and right springing points
    [ARCH+1.53, .21, 5.52, 178, 161],
    [ARCH, .21, 3.70, 110, 309],        # upper rail
    [BALCONY, 1.04, 4.01, 329, 362],    # balcony bottom and top
    [BALCONY, 1.04, 6.54, 329, 254],
    [BALCONY-1.47, 1.04, 4.01, 289, 350],
    [BALCONY+1.47, 1.04, 4.01, 373, 370],
    [WINDOW, .08, 2.285, 232, 409],     # three windows on one axis
    [WINDOW, .08, 5.835, 232, 246],
    [WINDOW, .08, 9.385, 232, 99],
    [BALCONY, 0, 11.31, 305, 76],       # eaves
])


def fit(fixed_fov=None, reviewed=False):
    city = json.loads((PROJECT / "data/city.json").read_text(encoding="utf-8"))
    outline = np.array(next(b["p"] for b in city["buildings"] if b["id"] == 138150860))
    # This edge runs from the courtyard gap to the street. If the map is
    # regenerated in a different vertex order, re-identify it before solving.
    start = outline[5]
    axis = outline[4] - start
    if not np.allclose(axis, [30.07, -37.63], atol=.05):
        raise ValueError("Check the school lane wall and its orientation in data/city.json")
    axis /= np.linalg.norm(axis)
    normal = np.array([-axis[1], axis[0]])

    terrain = city["terrain"]
    heights = np.asarray(terrain["h"]).reshape(terrain["nz"], terrain["nx"])

    def elevations(points):
        cells = (points - [terrain["x"], terrain["z"]]) / terrain["step"]
        # The engine stores the height field in rows of increasing southward z.
        return map_coordinates(heights, cells[:, ::-1].T, order=1)

    datum = elevations(outline).mean()

    def project(params):
        offset, distance, angle, pitch = params[:4]
        fov = fixed_fov if fixed_fov is not None else params[4]
        location = start + offset*axis + distance*normal
        eye = elevations(location[None, :])[0] + 1.64 - datum
        u, depth, height = CONTROLS[:, :3].T
        dx, dy, dz = u - offset, height - eye, distance - depth
        horizontal = dx*np.cos(angle) - dz*np.sin(angle)
        forward = dx*np.sin(angle) + dz*np.cos(angle)
        vertical = dy*np.cos(pitch) - forward*np.sin(pitch)
        optical = dy*np.sin(pitch) + forward*np.cos(pitch)
        focal = 300 / np.tan(np.radians(fov/2))
        pixels = np.column_stack([215 + horizontal*focal/optical, 300 - vertical*focal/optical])
        direction = np.sin(angle)*axis - np.cos(angle)*normal
        yaw = np.arctan2(direction[0], -direction[1])
        return location, yaw, pixels - CONTROLS[:, 3:]

    guess = [11, 4, .9, .25]
    lower = [-5, 2, 0, -.2]
    upper = [17, 15, 1.45, .45]
    if fixed_fov is None:
        guess.append(35)
        lower.append(35)
        upper.append(85)

    if reviewed:
        cameras = json.loads((PROJECT / "qa/cameras.json").read_text(encoding="utf-8"))
        camera = next(c for c in cameras if c["id"] == "home")
        if (camera["width"], camera["height"]) != (860, 1200):
            raise ValueError("Check the 430 x 600 comparison frame before evaluating a new crop")
        # The preset yaw is relative to north. The projection starts facing
        # squarely into the wall, so subtract that bearing to preserve the pose.
        offset = np.array([camera["x"], camera["z"]]) - start
        angle = camera["yaw"] - np.arctan2(-normal[0], normal[1])
        params = [offset @ axis, offset @ normal, angle, camera["pitch"], camera["fov"]]
    else:
        result = least_squares(lambda p: project(p)[2].ravel(), guess, bounds=(lower, upper))
        if not result.success:
            raise RuntimeError(result.message)
        params = result.x
    (x, z), yaw, residuals = project(params)
    pose = dict(id="home", x=round(float(x), 3), z=round(float(z), 3),
                yaw=round(float(yaw), 5), pitch=round(float(params[3]), 5),
                fov=round(float(params[4] if fixed_fov is None else fixed_fov), 1),
                width=860, height=1200)
    return dict(pose=pose, controls=len(CONTROLS),
                rms_per_coordinate_px=round(float(np.sqrt(np.mean(residuals**2))), 3),
                residuals_xy_px=residuals.round(2).tolist())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--fov", type=float, help="Hold vertical field of view fixed, in degrees")
    modes.add_argument("--reviewed", action="store_true", help="Measure the saved home camera without refitting")
    args = parser.parse_args()
    if args.fov is not None and not 35 <= args.fov <= 85:
        parser.error("Field of view must be between 35 and 85 degrees.")
    print(json.dumps(fit(args.fov, args.reviewed), indent=2))
