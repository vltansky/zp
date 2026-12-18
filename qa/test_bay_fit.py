import hashlib
import tempfile
import unittest
from pathlib import Path

from PIL import Image
from bay_fit import measure, scan


class FacadeFit(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.reference = Path(folder.name) / "street.png"
        self.render = Path(folder.name) / "render.png"
        self.front(self.reference, 1)
        self.front(self.render, 2)
        self.profile = {
            "count": 2,
            "sha256": hashlib.sha256(self.reference.read_bytes()).hexdigest(),
            "reference": self.region(1),
            "render": self.region(2),
        }

    @staticmethod
    def front(path, scale, offset=0):
        image = Image.new("L", (100*scale, 20*scale), 185)
        for x in (20, 60+offset):
            for start, end in ((x, x+9), (x+11, x+20)):
                image.paste(55, (start*scale, 4*scale, end*scale, 16*scale))
        image.save(path)

    @staticmethod
    def region(s):
        return dict(size=[100*s, 20*s], wall=[10*s, 90*s], strip=[12*s, 5*s, 88*s, 15*s],
                    cutoff=100, gap=3*s, minimum=5*s)

    def test_mullions_and_resolution_preserve_edges(self):
        report = measure(self.profile, self.reference, [self.render])
        self.assertEqual(report["renders"][0]["meanEdgeErrorPx"], 0)
        self.assertEqual(report["reference"]["pixels"], [(20, 40), (60, 80)])

    def test_error_is_in_photo_pixels_and_detects_shift_at_fixed_width(self):
        self.front(self.render, 2, 4)
        result = measure(self.profile, self.reference, [self.render])["renders"][0]
        self.assertEqual(result["meanEdgeErrorPx"], 2)
        self.assertEqual(result["maxEdgeErrorPx"], 4)
        self.assertEqual(result["widthPercent"], 25)

    def test_invalid_registration_cannot_produce_a_score(self):
        with self.assertRaisesRegex(ValueError, "Unexpected reference"):
            measure(self.profile, self.render, [self.reference])
        with self.assertRaisesRegex(ValueError, "wrong image size"):
            scan(self.reference, self.profile["render"], 2)
        with self.assertRaisesRegex(ValueError, "expected 3 openings"):
            scan(self.render, self.profile["render"], 3)


if __name__ == "__main__":
    unittest.main()
