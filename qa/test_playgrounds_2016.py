import csv
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from playgrounds_2016 import review


class AddressTest(unittest.TestCase):
    def test_street_relation_distinguishes_25_from_25a(self):
        with TemporaryDirectory() as d:
            f = Path(d) / 'block.opl'
            f.write_text(
                'w164372292 Tbuilding=apartments,addr:housenumber=25\n'
                'w164372282 Tbuilding=apartments,addr:housenumber=25-А\n'
                'r2621737 Ttype=associatedStreet,name=вулиця%20%Героїв%20%Крут '
                'Mw164372292@house,w164372282@house\n'
            )
            out = StringIO()
            review(str(f), out)
            rows = {r['address']: r for r in csv.DictReader(StringIO(out.getvalue()), delimiter='\t')}
            self.assertEqual(rows['Героїв Крут 25']['OSM'], 'https://www.openstreetmap.org/way/164372292')
            self.assertEqual(rows['Героїв Крут 25']['courtyard'], 'gov/w164372292')
            self.assertEqual(rows['Шевченка 16']['courtyard'], '')

    def test_do_not_replace_boulevard_with_street_of_same_name(self):
        with TemporaryDirectory() as d:
            f = Path(d) / 'block.opl'
            f.write_text(
                'w138150861 Tbuilding=apartments,addr:housenumber=16,addr:street=бульвар%20%Шевченка\n'
                'w356369658 Tbuilding=residential,addr:housenumber=16\n'
                'r1858778 Ttype=associatedStreet,name=Патріотична%20%вулиця Mw138150861@house\n'
                'r5319672 Ttype=associatedStreet,name=вулиця%20%Шевченка Mw356369658@house\n'
            )
            out = StringIO()
            review(str(f), out)
            rows = {r['address']: r for r in csv.DictReader(StringIO(out.getvalue()), delimiter='\t')}
            self.assertEqual(rows['Шевченка 16']['OSM'], 'https://www.openstreetmap.org/way/138150861')
