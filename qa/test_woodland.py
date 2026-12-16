import unittest
import numpy as np
from data.woodland import supported, pack
from base64 import b64decode


class WoodlandTest(unittest.TestCase):
    def test_noise_summer_and_two_height_models(self):
        a = np.zeros((11,11),dtype=np.uint8)
        a[1:6,1:6] = 13
        a[8,8] = 18
        old,green = a.copy(),a.copy()
        old[2,2],green[4,3] = 0,2
        old[3,3] = 6
        h = supported(a,old,green)
        self.assertEqual([h[8,8],h[2,2],h[4,3],h[3,3]], [0,0,0,9])

    def test_water_holes_forest_limit_and_hard_surfaces(self):
        from data.woodland import zones
        def rect(x,z,w,h):
            return [(x,z),(x+w,z),(x+w,z+h),(x,z+h)]
        city = {
            'areas': [
                {'type':'water','p':rect(0,-512,1200,1200),'holes':[rect(48,48,96,96)]},
                {'type':'wood','p':rect(-520,0,120,120)},
                {'type':'pitch','p':rect(-140,20,60,60)},
            ],
            'buildings':[{'p':rect(-60,96,20,20)}],
            'roads':[{'p':[(-40,-24),(-40,75)],'w':8}],
        }
        natural,clear = zones(city,-640,-256,(160,320))
        def at(x,z):
            i,j = (z+256)//4,(x+640)//4
            return bool(natural[i,j]),bool(clear[i,j])
        self.assertEqual(at(84,84),(True,False))
        self.assertEqual(at(24,84),(True,True))
        self.assertEqual(at(-110,42),(True,True))
        self.assertEqual(at(-54,108),(True,True))
        self.assertEqual(at(-42,10),(True,True))
        self.assertEqual(at(-302,60),(False,False))
        self.assertEqual(at(-450,60),(True,False))

    def test_negative_and_adjacent_pages(self):
        a = np.zeros((32,64),np.uint8)
        a[31,31],a[0,32] = 61,4
        left,right = pack(a,-1,-1)
        self.assertEqual(left[:2],[-1,-1])
        self.assertEqual(right[:2],[0,-1])
        self.assertEqual(int.from_bytes(b64decode(left[2]),'little'),61*1024+1023)
        self.assertEqual(int.from_bytes(b64decode(right[2]),'little'),4*1024)
