import unittest
import tempfile
from pathlib import Path
from audit import external, freeze, ROOT, SKILL, save_csv, street_rows, STREET_FIELDS
from archives import query, parse, describe
from views import cameras, key, stand
from score import alternatives, counts, labels, review


class Factory(unittest.TestCase):
    def test_camera_candidates_use_resolved_extent_and_exclude_self(self):
        from views import bounds, nearby

        target = dict(id=1, p=[[-10, -5], [10, -5], [10, 5], [-10, 5]])
        wall = dict(id=2, p=[[-150, 10], [150, 10], [150, 12], [-150, 12]])
        far = dict(id=3, p=[[-1, 51], [1, 51], [1, 55]])
        view = next(cameras(target))
        index = list(bounds([target, wall, far]))
        near = nearby(index, 1, view)
        self.assertEqual(near, [wall["p"]])
        self.assertFalse(stand(view, near)["open"])
        self.assertTrue(stand(view, nearby(list(bounds([target, far])), 1, view))["open"])

    def test_frontage_map_and_calls_are_independent(self):
        from audit import frontage_rows

        shop = dict(renderer="storefront", x=2, z=0, width=4, unsigned=True, named=False)
        b = dict(id=1, p=[[0, 0], [10, 0], [10, 4], [0, 4]], shop=False,
                 frontages=[shop, dict(shop, x=7, unsigned=False, renderer="streetDisplay")])
        first, second, empty = frontage_rows([b, dict(b, id=2, shop=True, frontages=[])])
        self.assertEqual((first["shop"], first["call"], first["edge"]), (False, 0, 0))
        self.assertTrue(first["unsigned"])
        self.assertEqual((second["call"], second["renderer"]), (1, "streetDisplay"))
        self.assertEqual(empty, dict(way=2, shop=True))

    def test_split_joint_preserves_edge_and_distance(self):
        from sightlines import joints

        block = dict(id=1, p=[[0, 0], [8, 0], [8, 5], [0, 5]])
        annex = dict(id=2, p=[[2, 0], [5, 0], [10, 0], [10, -4], [2, -4]])
        grid = {(0, 0): {0: block, 1: annex}}
        rows = list(joints([block], grid))
        self.assertEqual([(r["edge"], r["neighbor_edge"], r["start_m"], r["end_m"])
                          for r in rows], [(0, 0, 2, 5), (0, 1, 5, 8)])
        annex["p"].reverse()
        block["p"].reverse()
        self.assertEqual(sum(r["length_m"] for r in joints([block], grid)), 6)

    def test_near_joint_uses_clipped_span_and_neighboring_cells(self):
        from sightlines import joints, cells
        from collections import defaultdict

        block = dict(id=1, p=[[0, .01], [8, .01], [8, 5], [0, 5]])
        rings = [
            [[0, -.01], [20, -.41], [20, -5], [0, -5]],  # clipped max 18 cm
            [[0, 0], [4, .08], [4, -3], [0, -3]],     # crosses
            [[2, .01], [6, .01], [6, -5], [2, -5]],   # exact
            [[2, -.4], [6, -.4], [6, -5], [2, -5]],   # too far
            [[2, 0], [3.5, -.2], [3.5, -5], [2, -5]], # too steep
            [[7.5, 0], [10, 0], [10, -5], [7.5, -5]], # too short
        ]
        grid = defaultdict(dict)
        for i, p in enumerate(rings, 2):
            for cell in cells(p):
                grid[cell][i] = dict(id=i, p=p)
        rows = {r["neighbor"]: r for r in joints([block], grid, near=True)}
        self.assertEqual(set(rows), {2, 3})
        self.assertEqual(rows[2]["max_offset_m"], .18)
        self.assertFalse(rows[2]["crosses"])
        self.assertTrue(rows[3]["crosses"])
        self.assertEqual([r["neighbor"] for r in joints([block], grid)], [4])

    def test_exclude_same_interior_corner_and_gap(self):
        from sightlines import joints

        block = dict(id=1, p=[[0, 0], [8, 0], [8, 5], [0, 5]])
        grid = {(0, 0): {
            0: dict(id=2, p=list(reversed(block["p"]))),
            1: dict(id=3, p=[[8, 0], [10, 0], [10, -2], [8, -2]]),
            2: dict(id=4, p=[[0, -.01], [8, -.01], [8, -2], [0, -2]]),
        }}
        self.assertEqual(list(joints([block], grid)), [])

    def test_audit_rejects_changed_checkout(self):
        from audit import check_run_state

        for dirty in (True, False):
            start = ("before", dirty)
            check_run_state(start, start)
            for end in [("after", dirty), ("before", not dirty)]:
                with self.assertRaisesRegex(RuntimeError, "changed during the audit"):
                    check_run_state(start, end)

    def test_generic_balconies_keep_separate_counts(self):
        from audit import balcony_rows

        sites = [[1, 0, 4, 3, 5, 2.8, enclosed] for enclosed in (True, False)]
        model = [dict(id=16, bal=0, fitting_sites=sites), dict(id=18, bal=72, fitting_sites=[])]
        self.assertEqual(list(balcony_rows(model)), [
            dict(way=16, apartment_calls=0, fitting_calls=2, fitting_enclosed=1),
            dict(way=18, apartment_calls=72, fitting_calls=0, fitting_enclosed=0),
        ])
        with self.assertRaises(KeyError):
            list(balcony_rows([dict(id=16, bal=0)]))

    def test_clearance_reverses_ring_and_groups_storeys(self):
        from sightlines import clearance

        ring = [[0, 0], [10, 0], [10, 6], [0, 6]]
        obstacle = dict(id=2, p=[[1, -.1], [6, -.1], [6, -3], [1, -3]])
        for points in (ring, ring[::-1]):
            b = dict(id=1, p=points, sides=[[1, 0, 9, 0]],
                     opening_sites=[[0, n, 4, 0, 3*n, 1.2, 1.6] for n in (1, 2)])
            row, = clearance(b, [b, obstacle])
            self.assertEqual((row["kind"], row["count"], row["center_m"]), ("window", 2, .1))

    def test_clearance_limits_and_cross_cell_edge(self):
        from sightlines import conflicts
        from collections import defaultdict

        b = dict(id=1, p=[[61, 0], [63, 0], [63, 6], [61, 6]],
                 sides=[[0, -1, 63, 2]], opening_sites=[])
        grid = defaultdict(dict)
        grid[1, 0][2] = dict(id=2, p=[[66, 2.4], [67, 2.4], [67, 4], [66, 4]])
        grid[1, 0][3] = dict(id=3, p=[[66.1, 1], [67, 1], [67, 4], [66.1, 4]])
        row, = conflicts([b], grid)
        self.assertEqual((row["neighbor"], row["center_m"], row["minus_m"]), (2, "", 3))

    def test_clearance_rejects_ambiguous_corner(self):
        from sightlines import clearance

        b = dict(id=1, p=[[0, 0], [2, 0], [0, 1]], sides=[],
                 opening_sites=[[0, 1, 0, 0, 0, 1, 1]])
        with self.assertRaises(ValueError):
            list(clearance(b, []))

    def test_door_height_uses_local_ground(self):
        from audit import threshold_rows

        house = dict(id=5, sides=[[1, 0, x, 0] for x in (2, 4, 6, 8)],
                     leaves=[[0, 0, 1, 0, 2, 1, 1.157, 2.969],
                             [0, 0, 1, 0, 4, 0, .157, 1.969],
                             [0, 0, 1, 0, 6, 0, .157, 1.969]],
                     service_runs=[[0, 0, 1, 0, 0, 5, 2.74, 2.801]])
        rows = list(threshold_rows([house]))
        self.assertEqual([r["status"] for r in rows],
                         ["crossing", "clear", "no standard run", "unresolved leaf"])
        self.assertAlmostEqual(rows[0]["overlap_m"], .061)
        self.assertAlmostEqual(rows[0]["pipe_above_ground"], 1.74)
        house["leaves"].append(house["leaves"][0])
        self.assertEqual(next(threshold_rows([house]))["status"], "unresolved leaf")

    def test_service_elevation(self):
        from audit import service_rows

        def window(x=2, z=5, sill=2, floor=1):
            return [3, floor, x, z, sill, 1, 1]

        house = dict(id=1, service_runs=[[2, 10, 0, -1, 1, 7, 2.74, 2.801]],
                     opening_sites=[window(), window(x=2.03), window(floor=2),
                                    window(z=2.5), window(z=9.4), window(sill=2.801)])
        row, blank = service_rows([house, dict(id=2, service_runs=[])])
        self.assertEqual((row["start_z"], row["end_z"]), (9, 3))
        self.assertEqual((row["tested_windows"], row["overlaps"]), (3, 2))
        self.assertEqual(blank, {"way": 2})

    def test_bench_rows(self):
        from audit import bench_rows
        walk = dict(p=[0, 0], source="lane")
        bench = dict(p=[0, 3], kind="entrance", building=42, door=[1, 1])
        b = dict(id=7, sides=[[1, 0, 0, 0], [1, 0, 11, 0]], walks=[walk, walk],
                 seats=[[dict(p=[4, 0], kind="street"), bench], []])
        near, empty, blank = bench_rows([b, dict(id=8, sides=[], seats=[])])
        self.assertEqual((near["entry_call"], near["sites_6m"], near["distance_m"]), (0, 2, 3))
        self.assertEqual((near["owner"], near["origin_x"], near["walk_source"]), (42, 1, ""))
        self.assertEqual((empty["sites_6m"], empty["walk_matches"]), (0, 0))
        self.assertNotIn("owner", empty)
        self.assertEqual(blank, {"way": 8})
        with self.assertRaises(ValueError):
            list(bench_rows([dict(b, seats=[[]])]))

    def test_seats_at_walk_end(self):
        from audit import end_seats

        sites = [dict(kind="street", p=[6, 0]), dict(kind="entrance", p=[8, 0], building=19)]
        walk = dict(p=[0, 0], to=[10, 0], source="lane", endSeats=sites)
        a, b = end_seats([dict(id=2, walks=[]), dict(id=7, walks=[walk, dict(walk, endSeats=[])])])
        self.assertEqual((a["sites_6m"], a["beyond_start"], a["distance_m"], a["owner"]), (2, 1, 2, 19))
        self.assertEqual((b["walk"], b["sites_6m"], b["beyond_start"]), (1, 0, 0))
        self.assertNotIn("owner", b)

    def test_yard_rows(self):
        from audit import yard_rows
        walk = dict(p=[2, 0], to=[2, 8], source="lane", sites=[])
        site = dict(kind="line", x=5, z=4)
        house = dict(id=1, sides=[[1, 0, 2, 0]], walks=[walk, dict(walk, sites=[site])])
        empty, line, missing = yard_rows([house, dict(id=2, walks=[])])
        self.assertNotIn("kind", empty)
        self.assertEqual((line["entry_call"], line["walk"], line["kind"]), (0, 1, "line"))
        self.assertEqual(missing, {"way": 2})
        house["sides"].append([1, 0, 2.1, 0])
        self.assertEqual(next(yard_rows([house]))["entry_call"], "")

    def test_canopy_page(self):
        import base64
        from canopy import decode
        encoded = base64.b64encode(bytes([255, 0, 15 + 7*32]))
        grid = decode([[-1, 1, encoded]])
        self.assertEqual(grid[-1, 1], [(-.25, 128.25, 15, 10)])
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            decode([[0, 0, "AA=="]])

    def test_canopy_ray(self):
        from canopy import screen
        # Include the crown across the cell edge, exclude trees at and beyond the wall.
        grid = {(-1, 0): [(-.1, 5, 12, 6), (-2, 5, 3, 6)],
                (0, 0): [(0, 0, 10, 4), (0, 10, 12, 6), (0, 11, 13, 6), (1, 5, 10, 6)]}
        ray = dict(key="sample", x=.1, z=0, target_x=.1, target_z=10)
        row = screen(grid, ray)
        self.assertEqual((row["stem_risk"], row["upper_risk"], row["nearest_m"]), (1, 2, .2))
        self.assertEqual(screen({}, ray)["nearest_m"], "")
        with self.assertRaises(ValueError):
            screen(grid, dict(ray, target_z=0))

    def test_canopy_survey(self):
        from canopy import rays
        with tempfile.TemporaryDirectory() as temp:
            run = Path(temp)
            (run / "review.csv").write_text("way,key\n1,k\n")
            (run / "model.json").write_text('[{"id":1,"p":[[-6,-9],[6,-9],[6,9],[-6,9]]}]')
            (run / "views").write_text('{"key":"kA","x":0,"y":0,"dx":-1,"dy":0,"reach":20}')
            ray, = rays(run)
            self.assertEqual((ray["way"], ray["x"], ray["target_x"]), (1, -20, -6))
            save_csv(run / "test.csv", [dict(ray, extra="ignore")])
            self.assertEqual(next(rays(run / "test.csv")), {k: str(v) for k, v in ray.items()})

    def test_footprint_edge(self):
        from audit import footprint_edge
        ring = [[0, 0], [10, 0], [10, 5], [0, 5]]
        self.assertEqual(footprint_edge(ring, 7, 0), 0)
        self.assertEqual(footprint_edge(ring[::-1], 7, 0), 2)
        self.assertIsNone(footprint_edge(ring, 0, 0))
        self.assertIsNone(footprint_edge(ring, 5, 2))
        self.assertIsNone(footprint_edge(ring, 12, 0))

    def test_photo_spacing_keeps_unknowns_and_order(self):
        from compare_spacing import classify, compare

        rows = [dict(call_index=0, left_windows=1, right_windows=0),
                dict(call_index=1, left_windows=0, right_windows=1),
                dict(call_index=2, left_windows=1)]
        self.assertEqual(classify(rows, dict(left_windows=1, right_windows=0)), ("0", "2"))
        self.assertEqual(classify(rows, dict(left_windows=1)), ("0 2", ""))
        self.assertEqual(classify(rows, dict(left_windows=0)), ("1", ""))

        model = [dict(id=1, p=[[0, 0], [20, 0], [20, 6], [0, 6]],
                      sides=[[1, 0, 10, 0]], opening_sites=[],
                      balcony_sites=[[1, 0, 15, 0, 3, True]])]

        def observation(left, right):
            return dict(way="1", reference="a", left_windows=left, right_windows=right)

        for left, right, expected in [("0", "1", "unresolved"), ("1", "1", "different"),
                                      ("0", "?", "compatible"), ("", "?", "unscored")]:
            row, = compare(model, [observation(left, right)])
            self.assertEqual(row["status"], expected)
        with self.assertRaises(ValueError):
            list(compare(model, [observation("-1", "")]))
        with self.assertRaises(ValueError):
            list(compare(model, [observation("0", "")] * 2))
        model[0]["sides"] = []
        row, = compare(model, [observation("1", "1")])
        self.assertEqual(row["status"], "unscored")

    def test_angular_columns_and_mark_bounds(self):
        from sightlines import sample_directions, mark_angles
        import math
        vectors = list(sample_directions(350, 120, 5, angular=True))
        for (x, z), heading in zip(vectors, [302, 326, 350, 14, 38], strict=True):
            self.assertAlmostEqual(math.degrees(math.atan2(x, -z)) % 360, heading)
        mark = dict(reference='p', left=374.5, right=399.5, hfov_min=118,
                    hfov_max=122, yaw_error=1, height=240, pitch=10, top=60, bottom=170)
        lo, hi = mark_angles(mark, 120, 500, angular=True)
        self.assertAlmostEqual(lo, 28.5)
        self.assertAlmostEqual(hi, 37.6)
        with self.assertRaises(ValueError):
            mark_angles(dict(mark, top=260), 120, 500, angular=True)

    def test_projection_preserves_hidden_bays_and_stack_counts(self):
        from sightlines import project_bays, cells
        from collections import defaultdict

        ring = [[-14, -10], [14, -10], [14, -12], [-14, -12]]
        garage = [[-1, -4], [1, -4], [1, -5], [-1, -5]]
        grid = defaultdict(dict)
        for cell in cells(garage):
            grid[cell][2] = dict(id=2, p=garage)
        points = [(0, -10), (5, -10), (-6, -12), (12, -10)]
        slots = [dict(x=x, z=z, wall_run=i, slot=0, door=i == 0, stair=i == 0)
                 for i, (x, z) in enumerate(points)]
        b = dict(id=1, p=ring, bays=slots, sides=[], balcony_sites=[[0, 0, 5, -10]] * 3)
        pose = dict(way=1, reference="x", x=0, z=0, heading=360, hfov=90, samples=500)
        angular = list(project_bays([dict(pose, hfov=120)], [b], grid, angular=True))
        self.assertAlmostEqual(angular[1]["column"], 360.188, places=3)
        self.assertEqual(angular[3]["status"], "candidate")
        rows = list(project_bays([pose], [b], grid))
        self.assertEqual([r["status"] for r in rows], ["blocked", "candidate", "self", "outside"])
        self.assertEqual([r["blocker"] for r in rows], [2, None, 1, None])
        self.assertEqual([r["column"] for r in rows], [249.5, 374.5, 124.5, None])
        self.assertEqual(rows[1]["apartment_calls"], 3)
        self.assertTrue(rows[0]["door"])
        self.assertEqual(rows[2]["edge"], 2)
        self.assertEqual(rows[2]["wall_run"], 2)
        self.assertTrue(all(r["status"] == "outside" for r in
                            project_bays([dict(pose, heading=180)], [b], grid)))
        with self.assertRaises(ValueError):
            list(project_bays([pose], [dict(b, bays=[])], grid))

    def test_angular_mark_bounds(self):
        from sightlines import mark_angles, mark_error, project_bays

        row = dict(way=1, reference="x", x=0, z=0, heading=0, hfov=90, samples=500,
                   left=249.5, right=249.5, hfov_min=70, hfov_max=120, yaw_error=10)
        angles = mark_angles(row, 90, 500)
        self.assertEqual(angles, (-10, 10))
        self.assertEqual(mark_error(40, 20, angles)["min_shift_m"], 10)
        self.assertEqual(mark_error(-165, 20, angles)["min_shift_m"], 20)
        self.assertEqual(mark_error(-179, 10, (175, 183))["extra_turn_deg"], 0)
        self.assertEqual(mark_error(175, 10, (-189, -180))["min_shift_m"], 0)
        for bad in [dict(left=-1), dict(right=500), dict(left=250), dict(hfov_min=91),
                    dict(hfov_max=180), dict(yaw_error="nan")]:
            with self.assertRaises(ValueError):
                mark_angles(dict(row, **bad), 90, 500)
        ring = [[-14, -10], [14, -10], [14, -12], [-14, -12]]
        slot = dict(x=5, z=-10, wall_run=0, slot=0, door=True, stair=True)
        model = [dict(id=1, p=ring, bays=[slot], sides=[], balcony_sites=[])]
        fixed = dict(row, yaw_error=0, left=374.5, right=374.5)
        near, far = project_bays([fixed, dict(fixed, reference="y", left=124.5, right=124.5)],
                                 model, {}, marks=True)
        self.assertEqual(near["min_shift_m"], 0)
        self.assertGreater(far["min_shift_m"], 7)
        self.assertEqual(far["status"], "candidate")

    def test_tilted_mark_bounds(self):
        from sightlines import mark_angles
        import math

        mark = dict(left=74.5, right=74.5, hfov_min=90, hfov_max=90,
                    yaw_error=0, reference="tilt")
        with self.assertRaises(ValueError):
            mark_angles(dict(mark, top=12), 90, 100)
        box = dict(mark, height=100, top=24.5, bottom=74.5, pitch=45)
        self.assertEqual(mark_angles(mark, 90, 100), mark_angles(dict(box, pitch=0), 90, 100))
        lo, hi = mark_angles(box, 90, 100)
        self.assertAlmostEqual(lo, math.degrees(math.atan(math.sqrt(2) / 3)))
        self.assertAlmostEqual(hi, math.degrees(math.atan(math.sqrt(2))))
        self.assertEqual((lo, hi), mark_angles(dict(box, pitch=-45), 90, 100))
        self.assertEqual((-hi, -lo), mark_angles(dict(box, left=24.5, right=24.5), 90, 100))
        for bad in [dict(top=-1), dict(bottom=100), dict(bottom=20), dict(pitch="nan"),
                    dict(pitch=80), dict(hfov_max=150)]:
            with self.assertRaises(ValueError):
                mark_angles(dict(box, **bad), 90, 100)

    def test_capture_matches_rendered_and_neighbour_targets(self):
        import json
        from capture import capture_rings, poses

        clipped = [[1, 1], [3, 1], [3, 3], [1, 3]]
        full = [[-1, -1], [3, -1], [3, 3], [-1, 3]]
        row = dict(way=1, reference="end", x=0, z=0, heading=45, hfov=90,
                   samples=500, height=240, pitch=10)
        with tempfile.TemporaryDirectory() as tmp:
            run = Path(tmp)
            (run / "model.json").write_text(json.dumps([dict(id=1, p=clipped)]))
            self.assertEqual(len(list(poses([row], capture_rings(run)))), 1)
            with self.assertRaisesRegex(ValueError, "--context"):
                capture_rings(run, rendered=True)
            with self.assertRaisesRegex(ValueError, "--rendered"):
                capture_rings(run, neighbours=True)
            restored = dict(id=1, p=full, layer="restored")
            other = dict(id=2, p=clipped, layer="city")
            duplicate = dict(other, id=3)
            snap = dict(buildings=[restored, other, duplicate, duplicate],
                        restored=[dict(restored, clipped=clipped)])
            (run / "context.json").write_text(json.dumps(snap))
            rings = capture_rings(run, rendered=True)
            self.assertEqual(rings, {1: full})
            with self.assertRaisesRegex(ValueError, "inside"):
                list(poses([row], rings))
            expanded = capture_rings(run, rendered=True, neighbours=True)
            self.assertEqual(expanded, {1: full, 2: clipped})
            self.assertEqual(len(list(poses([dict(row, way=2)], expanded))), 1)
            snap["restored"] = []
            (run / "context.json").write_text(json.dumps(snap))
            with self.assertRaisesRegex(ValueError, "Unverified"):
                capture_rings(run, rendered=True, neighbours=True)

    def test_photo_capture_uses_vertical_fov_and_opaque_keys(self):
        from capture import poses
        import math

        rings = {1: [[-2, -10], [2, -10], [2, -15], [-2, -15]]}
        row = dict(way=1, reference="../query", x=0, z=0, heading=-10, hfov=90,
                   samples=500, height=240, pitch=10)
        request, = poses([row], rings)
        self.assertEqual(request["key"], "frame0000")
        self.assertEqual((request["heading"], request["width"], request["height"]), (350, 500, 240))
        self.assertAlmostEqual(request["pitch"], math.radians(10))
        self.assertAlmostEqual(request["fov"], 51.28201165)
        for bad in [[], [row, row], [dict(row, height=0)], [dict(row, pitch="nan")],
                    [dict(row, samples=4097)], [dict(row, z=-11)]]:
            with self.assertRaises(ValueError):
                list(poses(bad, rings))

    def test_capture_eye_is_optional_and_bounded(self):
        from capture import poses

        rings = {1: [[-2, -10], [2, -10], [2, -15], [-2, -15]]}
        row = dict(way=1, reference="street", x=0, z=0, heading=95, hfov=85,
                   samples=540, height=720, pitch=5, eye_m="")
        street, roof = poses([row, dict(row, reference="roof", eye_m="11.48")], rings)
        self.assertNotIn("eye_m", street)
        self.assertEqual(roof["eye_m"], 11.48)
        self.assertEqual(roof["height"], street["height"])
        for eye in ("0", "0.2", "85.01", "nan", "inf"):
            with self.assertRaises(ValueError):
                list(poses([dict(row, eye_m=eye)], rings))
        with self.assertRaises(ValueError):
            list(poses([dict(row, eye_m="3", pitch=88.5)], rings))

    def test_other_walls_outside_target_span(self):
        from sightlines import context_spans, cells
        from collections import defaultdict

        grid = defaultdict(dict)
        def wall(owner, lo, hi, depth):
            p = [[lo, -depth], [hi, -depth], [hi, -depth-1], [lo, -depth-1]]
            for cell in cells(p):
                grid[cell][owner] = dict(id=owner, p=p)
            return p

        rings = {1: wall(1, -1, 1, 10), 2: wall(2, -18, -2, 10)}
        garage = wall(3, -4, -1, 4)
        wall(4, 1, 2, 4)
        wall(5, 70, 110, 121)
        pose = dict(way=1, reference="front", x=0, z=0, heading=0, hfov=90, samples=5)
        def spans():
            return [(r["start"], r["end"], r["first_ids"], r["status"])
                    for r in context_spans([pose], rings, grid)]
        self.assertEqual(spans(), [(0, 1, "3", "other"), (2, 2, "1", "target"),
                                   (3, 3, "4", "other"), (4, 4, "", "no hit in range")])
        wall(6, -1, 1, 10)
        self.assertEqual(spans()[1], (2, 2, "1 6", "tie"))
        rings[3] = garage
        self.assertEqual(spans()[0], (0, 1, "3", "other audit"))
        wall(8, -1, 1, 0)
        self.assertEqual(spans(), [(0, 4, "8", "camera overlap")])

    def test_address_points_keep_conflicts_and_remote_misses(self):
        from sightlines import address_points, cells
        from collections import defaultdict

        grid = defaultdict(dict)
        def wall(owner, lo, hi):
            ring = [(lo, -4), (hi, -4), (hi, 4), (lo, 4)]
            for cell in cells(ring):
                grid[cell][owner] = dict(id=owner, p=ring)
            return ring

        targets = {1: wall(1, -10, 0)}
        wall(2, 0, 7)
        def pin(x):
            return dict(way=1, reference=str(x), lon=35.11+x/74800, lat=47.85)

        rows = list(address_points(map(pin, [-1, 0, 5, 9000]), targets, grid))
        self.assertEqual([(r["status"], r["cover_ids"], r["target_gap_m"]) for r in rows],
                         [("target", "1", 0), ("overlap", "1 2", 0), ("other", "2", 5),
                          ("outside", "", 9000)])
        for bad in ([], [pin(0), pin(0)], [dict(pin(1), lat="nan")],
                    [dict(pin(1), lon=190)], [dict(pin(0), way=3)]):
            with self.assertRaises(ValueError):
                list(address_points(bad, targets, grid))

    def test_markers_distinguish_other_wings_corners_and_remote_points(self):
        from sightlines import cells, marker_edges
        from collections import defaultdict
        grid = defaultdict(dict)
        rings = {1: [(45, 0), (58, 0), (58, 20), (45, 20)],
                 2: [(65, 0), (65, 20), (76, 20), (76, 0)]}
        for way, ring in rings.items():
            for cell in cells(ring):
                grid[cell][way] = dict(id=way, p=ring)

        def pin(x, z, angle=""):
            return dict(way=1, reference=str((x, z)), lon=35.11+x/74800,
                        lat=47.85-z/111180, azimuth=angle)

        rows = list(marker_edges([pin(51, -1, "359"), pin(63, 6, "270"),
                                  pin(61.5, 5), pin(43, -2), pin(110, 0), pin(51, 2)], rings, grid))
        self.assertEqual([r["status"] for r in rows],
                         ["target", "other", "outline tie", "edge tie", "remote", "target"])
        self.assertEqual(rows[0]["delta_deg"], 1)
        self.assertEqual(rows[0]["runner_up"], 2)
        self.assertEqual(rows[1]["delta_deg"], 0)
        self.assertEqual(rows[1]["target_wall_m"], 5)
        self.assertEqual(rows[1]["distance_m"], 2)
        self.assertEqual(rows[1]["margin_min_m"], 3)
        for row in rows[2:5]:
            self.assertNotIn("normal_deg", row)
        self.assertEqual(rows[5]["target_wall_m"], 2)
        self.assertNotIn("delta_deg", rows[5])
        for bad in ("-1", "360", "nan"):
            with self.assertRaises(ValueError):
                list(marker_edges([pin(64, 4, bad)], rings, grid))

    def test_marker_margin_censored_and_grid_duplicates(self):
        from sightlines import cells, marker_edges
        ring = [(-80, 0), (80, 0), (80, 80), (-80, 80)]
        grid = {cell: {0: dict(id=1, p=ring)} for cell in cells(ring)}
        row, = marker_edges([dict(way=1, reference="a", lon=35.11, lat=47.85+1/111180)],
                            {1: ring}, grid)
        self.assertNotIn("runner_up", row)
        self.assertEqual(row["margin_min_m"], 14)

    def test_pixel_hits_respect_pitch_blockers_and_ambiguous_corners(self):
        from sightlines import cells, pixel_hits
        from collections import defaultdict

        grid = defaultdict(dict)
        def wall(owner, lo, hi, depth):
            p = [[lo, -depth], [hi, -depth], [hi, -depth-1], [lo, -depth-1]]
            for cell in cells(p):
                grid[cell][owner] = dict(id=owner, p=p)
            return p

        rings = {1: wall(1, -4, 4, 10)}
        pose = dict(way=1, reference="door", x=0, z=0, heading=0, hfov=90,
                    samples=100, height=100, column=59.5, row=49.5, pitch=0)
        def hit(**changes):
            result, = pixel_hits([dict(pose, **changes)], rings, grid)
            return result

        self.assertEqual(hit()["edge"], 0)
        self.assertEqual(hit()["from_start_m"], 6)
        self.assertEqual(hit()["from_end_m"], 2)
        self.assertEqual(hit(pitch=45, row=74.5)["from_start_m"], 5.8856)
        corner = hit(column=69.5)
        self.assertEqual((corner["status"], corner["edge"]), ("ambiguous edge", ""))
        self.assertEqual(hit(heading=180)["distance_m"], "")
        for bad in (dict(row=100), dict(column=-1), dict(pitch=90), dict(pitch=60, row=0)):
            with self.assertRaises(ValueError):
                hit(**bad)
        wall(2, -4, 4, 10)
        self.assertEqual(hit()["status"], "tie")
        self.assertEqual(hit()["edge"], "")
        wall(3, -1, 1, 3)
        self.assertEqual(hit()["first_ids"], "3")
        self.assertEqual(hit()["from_start_m"], "")

    def test_pose_sweep_distinguishes_invalid_offsets_from_misses(self):
        from sightlines import sweep_photos, cells, neighbour_rings
        from collections import defaultdict, Counter

        target = dict(id=1, p=[[-8, -2], [8, -2], [8, -6], [-8, -6]])
        shed = dict(id=2, p=[[1, 1], [3, 1], [3, 3], [1, 3]])
        grid = defaultdict(dict)
        for b in (target, shed):
            for cell in cells(b["p"]):
                grid[cell][b["id"]] = b
        rings = neighbour_rings([target, shed, shed])
        self.assertEqual(rings, {1: target["p"]})
        camera = dict(way="1", reference="front", x=0, z=0, heading=0, hfov=90, samples=500)
        rows = list(sweep_photos([camera, dict(camera, reference="back", heading=180)], rings, grid))
        self.assertEqual(len(rows), 162)
        self.assertEqual(Counter(r["status"] for r in rows),
                         {"ok": 90, "inside target": 54, "inside neighbour": 18})
        self.assertTrue(all(("first_samples" in r) == (r["status"] == "ok") for r in rows))
        self.assertEqual(len({(r["x"], r["z"], r["heading"], r["hfov"]) for r in rows}), 162)
        nominal = [r for r in rows if not any(r[k] for k in ("dx", "dz", "turn", "hfov_delta"))]
        self.assertEqual([(r["reference"], r["first_samples"]) for r in nominal],
                         [("front", 100), ("back", 0)])
        for bad in [[camera, camera], [dict(camera, hfov=170)], [dict(camera, hfov=10)], []]:
            with self.assertRaises(ValueError):
                list(sweep_photos(bad, rings, grid))

    def test_camera_angular_spans_and_blockers(self):
        from sightlines import photo_rays, cells
        from collections import defaultdict

        target = [[-12, -10], [12, -10], [12, -11], [-12, -11]]
        grid = defaultdict(dict)
        # A narrow garage splits an otherwise uninterrupted frontage.
        for i, ring in enumerate([target, [[-1, -4], [1, -4], [1, -5], [-1, -5]]], 1):
            for cell in cells(ring):
                grid[cell][i] = dict(id=i, p=ring)
        sample = dict(way=1, reference="front", x=0, z=0, heading=360, hfov=90, samples=5)
        row, = photo_rays([sample], {1: target}, grid)
        self.assertEqual((row["axis_first"], row["axis_m"]), (2, 4))
        self.assertEqual((row["target_samples"], row["first_samples"]), (5, 4))
        self.assertEqual((row["spans"], row["blockers"]), ("0-1 3-4", "2=1"))
        row, = photo_rays([dict(sample, heading=180)], {1: target}, grid)
        self.assertIsNone(row["axis_first"])
        self.assertEqual((row["spans"], row["first_samples"]), ("", 0))
        for changes in [dict(samples=0), dict(heading="nan"), dict(hfov=180),
                        dict(reference=" "), dict(way=2), dict(z=-10)]:
            with self.assertRaises(ValueError):
                list(photo_rays([dict(sample, **changes)], {1: target}, grid))
        for bad in [[], [sample, sample]]:
            with self.assertRaises(ValueError):
                list(photo_rays(bad, {1: target}, grid))

    def test_partial_window_counts_are_one_observation(self):
        from compare_spacing import classify, parse_interval

        def counts(value):
            return parse_interval(value, 1, "photo")

        rows = [dict(call_index=i, left_windows=i, right_windows=None if i == 2 else 1)
                for i in range(4)]
        self.assertEqual(classify(rows, dict(left_windows=counts("1-2"))), ("1 2", ""))
        self.assertEqual(classify(rows, dict(left_windows=counts("1+"),
                                             right_windows=counts("1-2"))), ("1 3", "2"))
        self.assertEqual(classify(rows, dict(left_windows=counts("3+"),
                                             right_windows=counts("2+"))), ("", ""))
        for value in ("0+", "1++", "2-1", "-2", "3-", "2-3+", "1.2"):
            with self.assertRaises(ValueError):
                counts(value)

    def test_end_walls_preserve_subcentimetre_differences(self):
        from audit import end_pair

        # Regression near the 12 m denseColumns boundary on Республіканська 53.
        ring = [(0, 0), (11.9997, 0), (12.0054, 50), (0, 50)]
        slots = [dict(x=(i + .5) * width / n, z=z, wall_run=z, slot=i, slots=n, rule="third")
                 for z, width, n in ((0, 11.9997, 3), (50, 12.0054, 4)) for i in range(n)]
        site = (0, 1, slots[4]["x"], 50, 3, False)
        building = dict(id=1, p=ring, bays=slots, balcony_sites=[site, site], sides=[])
        for order in (ring, ring[::-1], ring[1:] + ring[:1]):
            result = end_pair(dict(building, p=order))
            self.assertAlmostEqual(result["length_delta_m"], .0057)
            self.assertTrue(result["different_stacks"])
            self.assertEqual((result["shorter_bays"], result["longer_bays"]), (3, 4))
            self.assertEqual((result["longer_calls"], result["longer_stacks"]), (2, 1))
        # A slot selection by itself is not proof of a generated balcony.
        self.assertFalse(end_pair(dict(building, balcony_sites=[]))["different_stacks"])
        for changes in [dict(p=ring[:3]), dict(p=[(0, 0), (1, 0), (1, 1), (0, 1)]),
                        dict(bays=slots[1:]), dict(bays=slots + slots[:1]),
                        dict(bays=[dict(slots[0], wall_run=9)] + slots[1:]),
                        dict(balcony_sites=[(0, 1, 10, 3, 3, False)])]:
            row = end_pair(dict(building, **changes))
            self.assertTrue(row["skipped"])
            self.assertNotIn("different_stacks", row)

    def test_facade_patterns_preserve_winding_and_floor_count(self):
        from audit import pattern_rows

        def block(i, sides, floors=5):
            b = dict(id=i, n=floors, p=[[0, 0], [9, 0], [9, 9], [0, 9]],
                     sides=[], bays=[], balcony_sites=[])
            for edge, wall in enumerate(sides):
                for slot, kind in enumerate(wall):
                    x, z = edge, slot
                    bay = dict(x=x, z=z, shell_edge=edge, slot=slot, slots=len(wall),
                               stair=kind == "D", door=kind == "D", selected=False)
                    if kind == "D":
                        bay.update(entry_x=x, entry_z=z)
                        b["sides"].append([edge, 0, x, z])
                    elif kind == "B":
                        b["balcony_sites"].append([edge, 1, x, z])
                    b["bays"].append(bay)
            return b

        sides = [".D", "B.", "..", ".B"]
        rows = list(pattern_rows([block(1, sides), block(2, sides[1:] + sides[:1]),
                                  block(3, sides[::-1]), block(4, sides, 9)]))
        self.assertEqual([r["members"] for r in rows], [2, 2, 1, 1])
        self.assertEqual(rows[0]["pattern"], "5|../.B/.D/B.")
        self.assertEqual(rows[0]["pattern"], rows[1]["pattern"])

        for change in ("run", "zero", "gap", "repeat", "extra", "missing", "door", "balcony", "footprint"):
            with self.subTest(change=change):
                b = block(5, sides)
                if change == "run":
                    b["bays"][1]["wall_run"] = 1
                if change == "zero":
                    b["bays"][0]["slots"] = 0
                if change == "gap":
                    del b["bays"][0]
                if change == "repeat":
                    b["bays"][0].update(x=0, z=1)
                if change == "extra":
                    b["bays"].append(dict(b["bays"][0], x=20))
                if change == "missing":
                    b["bays"] = []
                if change == "door":
                    b["sides"].clear()
                if change == "balcony":
                    b["balcony_sites"].append([2, 1, 17, 18])
                if change == "footprint":
                    b["p"].append([7, 7])
                row, = pattern_rows([b])
                self.assertTrue(row["skipped"])
                self.assertEqual((row["pattern"], row["members"]), ("", 0))

    def test_bay_trace_separates_selection_and_rendered_calls(self):
        from audit import bay_rows

        b = dict(id=8, p=[[0, 0], [10, 0], [10, 7], [0, 7]],
                 sides=[[1, 0, 3.8, 0], [1, 0, 3, 7], [1, 0, 3, 7]],
                 bays=[dict(x=3, z=0, selected=True),
                       dict(x=3.1, z=0, selected=True, entry_x=3.8, entry_z=0),
                       dict(x=3, z=7, selected=False, entry_x=3, entry_z=7)],
                 balcony_sites=[[1, 0, 3, 0, 3, False], [1, 0, 3, 0, 6, True]])
        rows = list(bay_rows([b]))
        self.assertEqual([r["edge"] for r in rows], [0, 0, 2])
        self.assertEqual([r["apartment_calls"] for r in rows], [2, 0, 0])
        self.assertEqual([r["call_index"] for r in rows], [None, 0, None])
        self.assertEqual([r["selected"] for r in rows], [True, True, False])
        with self.assertRaises(KeyError):
            list(bay_rows([dict(id=8, balcony_sites=[])]))

    def test_spacing(self):
        from audit import spacing_rows
        ring = [[0, 0], [20, 0], [20, 6], [0, 6]]
        for p in (ring, ring[::-1]):
            b = dict(id=9, p=p, sides=[[1, 0, 10, 0], [1, 0, 6, 0]],
                     balcony_sites=[[1, 0, 15, 0, 3, True], [1, 0, 15, 0, 6, True],
                                    [1, 0, 4, 0, 3, False], [1, 0, 9, 6, 3, False]],
                     opening_sites=[[0, 2, 12, 0, 3, 1, 1], [0, 1, 13, 0, 0, 1, 1],
                                    [0, 2, 13, 6, 3, 1, 1]])
            first, second = spacing_rows([b])
            self.assertEqual(first["heading"], 180)
            self.assertEqual(first["left_stack_m"], 5)
            self.assertEqual(first["left_windows"], 1)
            self.assertNotIn("right_windows", first)
            self.assertEqual(second["right_windows"], 0)
            self.assertNotIn("left_stack_m", second)
            b["sides"] = [[1, 0, 0, 0]]
            corner, = spacing_rows([b])
            self.assertIsNone(corner["edge"])
            self.assertNotIn("heading", corner)

    def test_openings(self):
        from audit import opening_rows
        building = dict(id=9, p=[[0, 4], [6, 4], [6, 8], [0, 8]],
                        opening_sites=[[2, 2, 3, 4, 5, 1.6, 1.2]])
        self.assertEqual(list(opening_rows([building, dict(id=10, opening_sites=[])])), [
            dict(way=9, edge=0, floor=2, x=3, z=4, sill=5, width=1.6, height=1.2)
        ])
        with self.assertRaises(ValueError):
            list(opening_rows([dict(id=1, opening_sites=[[0]])]))

    def test_resolved_footprints(self):
        import csv
        import json
        from unittest.mock import patch
        import sightlines

        with tempfile.TemporaryDirectory() as d:
            run = Path(d)
            (run / "review.csv").write_text("key,way\nabcdef,123\n")
            view = dict(key="abcdefA", x=0, y=0, dx=1, dy=0)
            (run / "views").write_text(json.dumps(view))
            out = run / "out.csv"
            # Two parts of one neighboring way. Do not drop the first part.
            parts = [dict(id=42, p=[[x, -2], [x+2, -2], [x+2, 2], [x, 2]])
                     for x in (20, 45)]
            with patch("sys.argv", ["sightlines", d, str(out)]), patch(
                "sightlines.subprocess.check_output", return_value=json.dumps(parts)
            ) as probe:
                sightlines.main()
            self.assertIn("--outlines", probe.call_args.args[0])
            with out.open() as stream:
                row, = csv.DictReader(stream)
            self.assertEqual((row["blocker"], row["suggested_m"]), ("42", "17"))

    def test_sightlines(self):
        from sightlines import first_hit, screen
        ring = [[20, -1], [30, -1], [30, 1], [20, 1]]
        self.assertEqual(first_hit((36, 0), (-1, 0), ring), 6)
        self.assertEqual(first_hit((25, 0), (-1, 0), ring), 0)
        self.assertEqual(first_hit((36, 1), (-1, 0), ring), 6)
        self.assertEqual(first_hit((36, 2), (-1, 0), ring), float("inf"))
        view = dict(x=0, y=0, dx=1, dy=0)
        candidates = [dict(id=2, p=ring)]
        self.assertEqual(screen(view, 1, candidates), (2, 6, 17))
        self.assertEqual(screen(view, 2, candidates), ("", "", 36))
        candidates.append(dict(id=3, p=[[4,-1], [8,-1], [8,1], [4,1]]))
        self.assertEqual(screen(view, 1, candidates), (2, 6, ""))

    def test_rendered_scene_keeps_clipped_measurements_separate(self):
        from sightlines import rendered_scene
        model = [dict(id=1, p=[[0, 0], [1, 0], [1, 1]]), dict(id=2, p=[[4, 0], [5, 0], [5, 1]])]
        full = [[-1, 0], [1, 0], [1, 1]]
        buildings = [dict(id=1, p=full, layer="restored"), dict(**model[1], layer="city"),
                     dict(id=3, p=[[-2, 0], [-1, 0], [-2, 1]], layer="exterior")]
        restore = dict(id=1, p=full, clipped=model[0]["p"])
        output, rings = rendered_scene(model, dict(buildings=buildings, restored=[restore]))
        self.assertEqual(output, buildings)
        self.assertEqual(rings, {1: full, 2: model[1]["p"]})
        self.assertNotEqual(model[0]["p"], full)
        for bad in [[], [restore, restore], [dict(restore, p=[])], [dict(restore, clipped=[])]]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                rendered_scene(model, dict(buildings=buildings, restored=bad))
        for bad in [buildings[:1], buildings*2, [dict(buildings[0], layer="exterior"), buildings[1]],
                    [buildings[0], dict(buildings[1], p=[])]]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                rendered_scene(model, dict(buildings=bad, restored=[restore]))

    def test_transfer(self):
        from transfer import compare
        rows = {str(i): dict(group="1", floors="5", entries="6",
                             module_estimate="3", lat="47.8", lon=str(35+i/100))
                for i in range(10)}
        docs = {w: dict(document_count="4", document_url="https://example.org")
                for w in rows}
        docs["0"]["document_count"] = "3"
        rows["1"]["floors"] = "9"
        rows["2"]["group"] = "2"
        rows["3"]["module_estimate"] = ""
        rows["4"]["lon"] = "35.001"
        output = compare(rows, docs, 500)
        self.assertEqual(output[0]["peers"], 5)
        self.assertEqual(output[0]["peer_vote"], 4)
        self.assertEqual(output[0]["comparison"], "different")
        self.assertEqual(output[3]["comparison"], "ineligible")
        del docs["5"]
        output = compare(rows, docs, 500)
        self.assertEqual(output[0]["peer_vote"], "")
        self.assertEqual(output[0]["comparison"], "equal")
        self.assertEqual(output[5]["comparison"], "unknown")

    def test_transfer_excludes_fold_even_at_distance(self):
        from transfer import compare
        rows = {str(i): dict(group="1", floors="5", entries="6",
                             module_estimate="3", lat="47.8", lon=str(35+i/100))
                for i in range(7)}
        docs = {w: dict(document_count="4", document_url="https://example.org")
                for w in rows}
        folds = {w: dict(fold=" west " if w == "0" else "west" if w == "6" else "east")
                 for w in rows}
        output = compare(rows, docs, 500, folds)
        self.assertEqual(output[0]["fold"], "west")
        self.assertEqual(output[0]["peers"], 5)
        self.assertEqual(output[0]["peer_vote"], 4)
        self.assertEqual(output[1]["peers"], 2)
        self.assertEqual(output[1]["estimate"], "3")
        docs["6"]["document_count"] = "9"
        self.assertEqual(output[0], compare(rows, docs, 500, folds)[0])
        self.assertEqual(compare(rows, docs, 800, folds)[0]["peers"], 4)
        self.assertNotIn("fold", compare(rows, docs, 500)[0])

    def test_transfer_requires_complete_folds(self):
        from transfer import compare
        for folds in [{}, {"1": {}}, {"1": {"fold": None}},
                      {"1": {"fold": "  "}}, {"2": {"fold": "a"}}]:
            with self.subTest(folds=folds), self.assertRaises(ValueError):
                compare({"1": {}}, {}, 500, folds)

    def test_transfer_rejects_invalid_references(self):
        from transfer import compare
        with self.assertRaises(ValueError):
            compare({}, {"2": {}}, 500)
        with self.assertRaises(ValueError):
            compare({"2": {}}, {"2": dict(document_count="4", document_url="")}, 500)

    def test_frozen_group(self):
        g = freeze(SKILL / "baseline/groups.csv", 1)
        self.assertEqual(len(g), 47)
        self.assertEqual(sum(int(r["entries"]) for r in g.values()), 203)
        self.assertEqual(sum(r["entries"] == "6" for r in g.values()), 19)
        expected = set(map(key, g))
        a, b = [
            labels(SKILL / "baseline" / name, expected)
            for name in ["first.csv", "second.csv"]
        ]
        self.assertEqual(sum(a[k] == b[k] != "?" for k in a), 9)

    def test_readonly(self):
        with self.assertRaises(ValueError):
            external(ROOT / "foo")

    def test_all_groups(self):
        rows = freeze(SKILL / "baseline/groups.csv", None)
        self.assertEqual(len(rows), 393)
        self.assertEqual({int(r["group"]) for r in rows.values()}, set(range(1, 21)))
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "overlap.csv"
            path.write_text("group,way\n1,42\n2,42\n")
            with self.assertRaises(ValueError):
                freeze(path, None)

    def test_no_safe_cameras(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "street.csv"
            save_csv(path, street_rows([]), STREET_FIELDS)
            self.assertEqual(path.read_text().splitlines(), [",".join(STREET_FIELDS)])

    def test_external_markers(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d).resolve()
            marker = root / ".git"
            marker.mkdir()
            self.assertEqual(external(root / "scratch"), root / "scratch")
            with self.assertRaises(ValueError):
                external(marker / "scratch")
            (marker / "HEAD").touch()
            with self.assertRaises(ValueError):
                external(root / "scratch")
            nested = root / "nested"
            nested.mkdir()
            (nested / ".git").write_text("gitdir: elsewhere")
            with self.assertRaises(ValueError):
                external(nested / "scratch")

    def test_unknown(self):
        self.assertEqual(review(3, 3, "?", "?"), "uncertain")
        self.assertEqual(review(3, 0, "A", "B"), "uncertain")
        self.assertEqual(review(3, 3, "B", "B"), "check extra side")
        self.assertEqual(review(3, 0, "B", "B"), "check missing side")
        self.assertEqual(review(0, 3, "B", "B"), "consistent")

    def test_geometry(self):
        pts = [[0, 0], [60, 0], [60, 14], [0, 14]]
        for ring in [pts, pts[::-1], pts[2:] + pts[:2]]:
            a, b = cameras({"id": 1, "p": ring})
            self.assertEqual((a["dy"], b["dy"]), (1, -1))
            self.assertEqual(counts({"id": 1, "sides": [[1, 0, 20, 14]]}, a), (1, 0))
            with self.assertRaises(ValueError):
                counts({"id": 1, "sides": [[0, 1, 0, 12]]}, a)

    def test_alternative_totals(self):
        b = dict(p=[[0, 0], [56, 0], [56, 14], [0, 14]],
                 module=16, mapped=0, specific=False, shop=False)
        self.assertEqual(alternatives(b, 3, 3), (3, 4))
        self.assertEqual(alternatives(b, 0, 2), (2, 4))
        self.assertEqual(alternatives(b, None, None), (None, None))
        for field in ("mapped", "specific", "shop"):
            self.assertEqual(alternatives({**b, field: True}, 3, 3), (None, None))

    def test_blocked_camera(self):
        a, _ = cameras({"id": 1, "p": [[0, 0], [60, 0], [60, 14], [0, 14]]})
        self.assertEqual(stand(a, [])["reach"], 36)
        # A house from 28 to 45 m away: stand in front of it, not inside.
        house = [[0, 35], [60, 35], [60, 52], [0, 52]]
        self.assertEqual(stand(a, [house])["reach"], 24)
        wall = [[0, 16], [60, 16], [60, 90], [0, 90]]
        self.assertFalse(stand(a, [wall])["open"])

    def test_square(self):
        with self.assertRaises(ValueError):
            list(cameras({"id": 5, "p": [[0, 0], [10, 0], [10, 10], [0, 10]]}))

    def test_duplicate(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "duplicate.csv"
            f.write_text("group,way\n1,42\n1,42\n")
            with self.assertRaises(ValueError):
                freeze(f, 1)
            f.write_text("key,access\na,A\na,A\n")
            with self.assertRaises(ValueError):
                labels(f, {"a"})

    def test_deleted_metadata(self):
        result = dict(status="partial", items=[{"status": "deleted"}, {}])
        self.assertEqual(describe(result), "partial 2 (1 marked deleted)")
        self.assertEqual(describe(dict(status="ok", items=[])), "ok 0")

    def test_partial(self):
        self.assertEqual(
            parse("kartaview", {"result": {"hasMoreData": True, "data": []}}),
            ([], True),
        )
        with self.assertRaises(KeyError):
            parse("commons", {"error": {}})
        self.assertIn("gsradius=135", query("commons", {"lon": 35, "lat": 47}, 135))


if __name__ == "__main__":
    unittest.main()
