"""Khortytsia, summer pool. See docs/places/dnipro-khortytsia.md."""
import numpy as np
from scipy import ndimage as nd
from shapely import LineString, Polygon


def island_banks(grid, wet, dry, weight, stone, setback, left, top, step, city, sample, smooth):
    # The island continues past the southern cut. Label dry land before
    # considering bridges so neither mainland inherits the island profile.
    labels, _ = nd.label(wet == 0)
    island = labels == labels[(-748-top)//step, (-2568-left)//step]
    z, x = np.ogrid[:wet.shape[0], :wet.shape[1]]
    z, x = top+z*step, left+x*step
    sand = grid(Polygon(a['p']) for a in city['areas'] if a['type']=='sand')
    # Preserve a low apron at the foot of the bluff, even under the tree
    # canopy. Blend behind the mapped sand instead of making a raised lip.
    apron = (1-smooth(nd.distance_transform_edt(1-sand)*step/18))*setback
    at = np.nonzero(island & (apron>0) & (dry<40))
    level = smooth((dry[at]-5)/35)
    weight[at] = np.maximum(weight[at], apron[at]*(1-.46*level))

    # Granite shoulders only. Leave the coves, bridge landings, and
    # the southern floodplain out of the scree and talus passes.
    faces = [
        [(-3985,-859),(-4045,-795)],
        [(-4146,-650),(-4201,-542)], [(-4240,-380),(-4347,-26)],
        [(-4375,32),(-4386,305)], [(-4385,360),(-4361,518)],
        [(-2418,-920),(-2394,-770),(-2374,-640),(-2377,-552)],
        [(-2338,-310),(-2361,-203),(-2396,-20)],
        [(-2392,85),(-2399,174),(-2394,282),(-2359,426),(-2284,563)],
    ]
    rock = grid(LineString(p).buffer(50) for p in faces)
    at = np.nonzero(island & (rock>0) & (dry<48))
    strength = (1-smooth((dry[at]-16)/30))*(1-apron[at])*setback[at]
    weight[at] *= 1-.72*strength*smooth((dry[at]-6)/10)
    stone[at] = np.maximum(stone[at], np.rint(211*strength))

    # Sovutyna: the DSM includes tree tops across the ravine. Interpolate
    # the thalweg from the upper tracks to the beach and taper into both rims.
    at = np.nonzero(island & (x>=-2650) & (x<=-2380) & (z>=-600) & (z<=-390))
    a,b = x[0,at[1]],z[at[0],0]
    stations = [-2650,-2560,-2500,-2440,-2400,-2380]
    axis = np.interp(a,stations,[-452,-463,-480,-504,-516,-520])
    floor = np.interp(a,stations,[40,30,23,17.8,15.4,14.6])
    cut = (1-smooth((np.abs(b-axis)-7)/52))*smooth((a+2650)/65)*setback[at]
    base = sample(city,a,b)
    target = 1-(floor-14.5)/np.maximum(.1,base-14.5)
    weight[at] += cut*np.maximum(0,target-weight[at])

    # The quarried bluff has a narrow bench under a steep inland face.
    # Vary its toe along the mapped scarp instead of terracing the beach.
    at = np.nonzero(island & (x>=-2396) & (x<=-2300) & (z>=-464) & (z<=-320))
    a,b = x[0,at[1]],z[at[0],0]
    rim = np.interp(b,[-464,-424,-380,-344,-320],[-2333,-2339,-2350,-2364,-2380])
    face = smooth((b+464)/40)*smooth((-320-b)/34)*smooth((a+2396)/24)
    shelf = smooth((a-rim+6+1.6*np.sin(b*.22))/10)
    weight[at] = np.maximum(weight[at],face*shelf*.93)
    stone[at] = np.maximum(stone[at],np.rint(245*face))
