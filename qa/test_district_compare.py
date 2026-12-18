import json
import tempfile
import unittest
from pathlib import Path
from PIL import Image
from district_compare import load,compare


class DistrictTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder=Path(temp.name)
        self.pose=dict(id="home",x=0,z=0,yaw=0,pitch=0,fov=62,viewportWidth=16,viewportHeight=16)
        self.stat=dict(id="home",x=0,z=0,lost=False,free=True,triangles=100,draws=5)
        (self.folder/'poses.json').write_text(json.dumps([self.pose]))
        self.report([self.stat])
        frame=Image.new('RGB',(16,16),'white')
        frame.putpixel((1,1),(0,0,0))
        frame.save(self.folder/'home.png')

    def report(self,stats):
        (self.folder/'results.json').write_text(json.dumps(dict(report=stats,errors=[])))

    def test_solid_channel_frame(self):
        r=load([self.folder])['home']
        self.assertFalse(compare(r,r)['blank'])
        Image.new('RGB',(16,16),'blue').save(self.folder/'home.png')
        self.assertTrue(compare(r,r)['blank'])

    def test_stale_results(self):
        for extra in [self.stat,dict(self.stat,id='extra')]:
            self.report([self.stat,extra])
            with self.assertRaises(ValueError):
                load([self.folder])

    def test_same_lens(self):
        r=load([self.folder])['home']
        with self.assertRaisesRegex(ValueError,'changed yaw'):
            compare(r,(dict(self.pose,yaw=1),r[1],r[2]))


if __name__=='__main__':
    unittest.main()
