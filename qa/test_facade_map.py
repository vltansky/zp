"""Offline checks for the geometry and evidence gates of the facade sweep."""
import unittest

from PIL import Image, ImageDraw
from shapely import Polygon, STRtree

from facade_bands import profile, projected_band
from facade_map import assigned, check_camera, families
from facade_rows import runs, shell_key, view


class Sweep(unittest.TestCase):
    def test_damage_photo_does_not_reward_recreating_destruction(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from facade_map import compare
        with TemporaryDirectory() as folder:
            image=Image.new('L',(500,100),210)
            for i in range(5):
                ImageDraw.Draw(image).rectangle((100*i+20,0,100*i+79,99),fill=40)
            path=Path(folder)/'scene.png'
            image.save(path)
            strip=[500,0,0,499,0,499,99,0,99]
            view=dict(id="fixture",pose=dict(viewportWidth=500,viewportHeight=100),
                      band=dict(count=5,reference=strip,render=strip))
            self.assertEqual(compare(view,path,path)["ssim"],1)
            view["evidence"]={"condition":"damaged","allow":["windowBand"]}
            result=compare(view,path,path)
            self.assertNotIn("ssim",result)
            self.assertEqual(result["widthError"],0)
            view["evidence"]["allow"]=[]
            self.assertNotIn("widthError",compare(view,path,path))

    def test_repeated_relation(self):
        a=[(0,0),(0,10),(10,10)]
        b=[(0,0),(10,0),(10,10)]
        def key(p):
            return shell_key(dict(id=22,p=p))
        self.assertEqual(key(a),key(a[::-1]))
        self.assertNotEqual(key(a),key(b))

    def test_runs_do_not_cross_a_gate(self):
        rows=runs([(i*3,0,4,1.8,1.6,1,0) for i in [0,1,2,3,8,9,10]])
        self.assertEqual([r["count"] for r in rows],[4,3])
        pose=view(rows[0],STRtree([]))
        self.assertEqual(projected_band(rows[0],pose)["count"],4)
        wall=Polygon([(-10,2),(20,2),(20,3),(-10,3)])
        self.assertIsNone(view(rows[0],STRtree([wall])))

    def test_repeated_apertures_and_blank_wall(self):
        img=Image.new("L",(500,100),210)
        strip=[500,0,0,499,0,499,99,0,99]
        self.assertFalse(profile(img,strip,5)["reliable"])
        for i in range(5):
            ImageDraw.Draw(img).rectangle((100*i+20,0,100*i+79,99),fill=40)
        measurement=profile(img,strip,5)
        self.assertTrue(measurement["reliable"])
        self.assertAlmostEqual(measurement["width"],60,delta=1)

    def test_estimates_require_a_measured_sample(self):
        sample=dict(id="alef",available=True,key="a")
        other=dict(school=True,levels=3,row=dict(count=5,width=1.8,pitch=3))
        blocks=[dict(key="a"),dict(other,key="b"),dict(other,key="c",manual=True)]
        self.assertEqual(assigned(blocks,[sample]),{"photo":1,"blocked":2})
        sample["widthError"]=0
        self.assertEqual(assigned(blocks,[sample]),{"photo":1,"estimate":1,"blocked":1})

    def test_reject_stale_pose_and_invalidated_frame(self):
        pose=dict(id="test",x=2,z=3,yaw=.1,pitch=.2,fov=50)
        stats=dict(free=True,lost=False,x=2,z=3)
        check_camera(pose,pose,stats)
        with self.assertRaises(ValueError):
            check_camera(pose,dict(pose,pitch=0),stats)
        with self.assertRaises(ValueError):
            check_camera(pose,pose,dict(stats,x=2.01))
        with self.assertRaises(ValueError):
            check_camera(pose,pose,dict(stats,lost=True))

    def test_rank_reused_bays_and_skip_special_facades(self):
        row=dict(x=10,z=0,count=6,pitch=3.1,width=1.8,height=1.5)
        b=dict(state="queue",levels=5,row=row)
        data=[dict(b,key="a"),dict(b,key="b",row=dict(row,count=8)),
              dict(b,key="c",manual=True),dict(b,key="d",levels=7)]
        self.assertEqual([x["key"] for x in families(data)],["b"])
        self.assertEqual(data[0]["groupSize"],2)
        self.assertNotIn("example",data[2])

    def test_unreviewed_folder_photo_is_a_candidate(self):
        block=dict(key="x",camera={})
        photo=dict(id="wall-x",key="x",available=True,auto=True)
        self.assertEqual(assigned([block],[photo]),{"candidate":1})


if __name__=="__main__":
    unittest.main()
