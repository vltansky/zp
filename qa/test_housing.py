import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'data'))
from housing_match import key, match


class HousingTests(unittest.TestCase):
    def test_direction_does_not_hide_a_street_type_or_an_apartment_suffix(self):
        a = key("Дивногорська вул.", "7А")
        self.assertEqual(a, key("вулиця Дивногорська", "7-А"))
        self.assertNotEqual(a, key("Дивногорська вулиця", "7"))
        self.assertNotEqual(key("бульвар Шевченка", "67"), key("Шевченка вул.", "67"))

    def test_duplicate_or_misread_rows_are_not_used(self):
        house = dict(id=1, number="7-А", street="Дивногорська вулиця",
                     p=[[0, 0], [33, 0], [33, 14], [0, 14]], type="apartments")
        row = dict(street="Дивногорська вул.", number="7А", area="479.06",
                   rate="175.10775", total="0.083887", year="2024", page="13", row="1033")
        count = lambda b, r: len(list(match(b, r)))
        self.assertEqual(count([house], [row]), 1)
        self.assertEqual(count([house], [row, row]), 0)
        self.assertEqual(count([house], [dict(row, area="4719.06")]), 0)
        self.assertEqual(count([house, dict(house, id=2)], [row]), 0)
        self.assertEqual(count([house, dict(house, number='5')], [row]), 0)

    def test_verified_rename_and_apostrophe_variants(self):
        self.assertEqual(key("Дивногорська вулиця", "7-А"), key("вулиця Якова Пункіна", "7А"))
        self.assertEqual(key("вулиця Воззʼєднання України", "38"), key("Возз'єднання України вул.", "38"))
