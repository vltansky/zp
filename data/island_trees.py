"""Recover clusters of overlapping crowns on Khortytsia from both CHM surveys."""
from base64 import b64decode
import json
from pathlib import Path
import struct
import sys

import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely import Polygon, LineString

from woodland import sample, greenness, ROOT


def recover(city, folder):
    left, top, right, bottom = city['bounds']
    # A connected component isolates the island without a second coastline.
    shape = ((bottom-top)//4, (right-left)//4)
    transform = from_origin(left, top, 4, -4)
    def mask(objects):
        return rasterize(objects, out_shape=shape, transform=transform).astype(bool)
    def areas(types):
        return [Polygon(a['p'], a.get('holes')) for a in city['areas'] if a['type'] in types]
    water = mask(areas({'water'}))
    labels, _ = nd.label(~water)
    label = labels[(-748-top)//4, (-2568-left)//4]
    assert label and not labels[(-162-top)//4, (-19-left)//4] == label
    island = labels == label
    woods = mask(areas({'wood'})) | (nd.distance_transform_edt(~water)<55)
    exclude = areas({'pitch','parking','pedestrian','palisade'})
    exclude.extend(Polygon(b['p']).buffer(5) for b in city['buildings'])
    exclude.extend(LineString(r['p']).buffer(r['w']/2+3) for r in city['roads'])
    allowed = island & woods & ~mask(exclude) & ~nd.binary_dilation(water)
    with rasterio.open(folder/'new.tif') as new, rasterio.open(folder/'old.tif') as old:
        height = np.minimum(sample([new],left,top,shape),sample([old],left,top,shape))
    z,x = np.ogrid[:shape[0],:shape[1]]
    # Sentinel's original scene predates the map extension. Outside it
    # require a taller, contiguous patch in both canopy surveys.
    green = greenness([-4114,-3336,7331,7227], left+2+x*4, top+2+z*4)
    cover = (height>=5) & ((green>=7) | ((left+2+x*4 < -4114) & (height>=7)))
    supported = nd.uniform_filter(cover.astype(float),3)>.54
    y,x = np.nonzero(allowed & supported & cover & (height>=6))
    points = np.column_stack((left+2+x*4, top+2+y*4))
    survey = json.loads((ROOT/'trees.json').read_text())
    existing = [(128*i+a*.5+.25,128*j+b*.5+.25) for i,j,page in survey['pages']
                for a,b,h in struct.iter_unpack('BBB',b64decode(page))]
    existing.extend(p[:2] for p in json.loads((ROOT/'canopyFill.json').read_text()))
    existing.extend(p[:2] for p in survey['nodes'])
    # Preserve more detail along the river and in the wooded ravines.
    spacing = np.where((nd.distance_transform_edt(~water)[y,x]<55) | (points[:,1]<0), 8, 12)
    free = cKDTree(existing).query(points)[0]>=spacing
    # Highest supported sample wins within each gap, north then west
    # for ties. Thin across page boundaries before packing into city cells.
    tree = cKDTree(points)
    result = []
    for k in np.argsort(-height[y,x].astype(int),kind='stable'):
        if not free[k]:
            continue
        a,b = points[k]
        h = int(height[y[k],x[k]])
        result.append([int(a),int(b),h,min(10,round(h*.86))])
        free[tree.query_ball_point(points[k],spacing[k])] = False
    return result


if __name__=='__main__':
    rows = recover(json.loads((ROOT/'city.json').read_text()), Path(sys.argv[1]))
    print(len(rows),'secondary peaks')
    (ROOT/'islandTrees.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
