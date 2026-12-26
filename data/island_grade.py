"""Khortytsia, summer pool. See docs/places/dnipro-khortytsia.md."""
import numpy as np
from scipy import ndimage as nd
from shapely import LineString, Polygon, distance, points


def island_banks(grid, wet, dry, weight, stone, outcrop, setback, left, top, step, city, sample, smooth):
    # The island continues past the southern cut. Label dry land before
    # considering bridges so neither mainland inherits the island profile.
    labels, _ = nd.label(wet == 0)
    island = labels == labels[(-748-top)//step, (-2568-left)//step]
    z, x = np.ogrid[:wet.shape[0], :wet.shape[1]]
    z, x = top+z*step, left+x*step
    paths = {r['id']: LineString(r['p']) for r in city['roads']
             if r.get('id') in (333314494, 154917772, 333313986)}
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
    # The right (southern) side climbs towards the masts. Taper the
    # shorter run back into the original shoulder at either end of the gully.
    reach = smooth((a+2600)/78)*smooth((-2380-a)/54)
    run = 52-22*reach*(b>axis)
    cut = (1-smooth((np.abs(b-axis)-7)/run))*smooth((a+2650)/65)*setback[at]
    base = sample(city,a,b)
    target = 1-(floor-14.5)/np.maximum(.1,base-14.5)
    weight[at] += cut*np.maximum(0,target-weight[at])

    # The quarried bluff has a narrow bench under a steep inland face.
    # Vary its toe along the mapped scarp instead of terracing the beach.
    at = np.nonzero(island & (x>=-2396) & (x<=-2300) & (z>=-464) & (z<=-320))
    a,b = x[0,at[1]],z[at[0],0]
    rim = np.interp(b,[-464,-424,-380,-344,-320],[-2333,-2339,-2350,-2364,-2380])
    face = smooth((b+464)/40)*smooth((-320-b)/34)*smooth((a+2396)/24)
    shelf = smooth((a-rim+3.5+1.6*np.sin(b*.22))/6)
    weight[at] = np.maximum(weight[at],face*shelf*.93)
    stone[at] = np.maximum(stone[at],np.rint(245*face))

    # The cliff line also covers the grassy approach. Keep surveyed rock
    # polygons and the strand, then expose granite on the actual steep faces.
    patch = np.ix_(np.flatnonzero((z>=-500)&(z<=-290)), np.flatnonzero((x>=-2520)&(x<=-2290)))
    a,b = np.broadcast_arrays(x[:,patch[1].ravel()],z[patch[0].ravel(),:])
    base = sample(city,a,b)
    slope = np.hypot(*np.gradient(base+(14.5-base)*weight[patch],step))
    cover = smooth((dry[patch]-7)/7)*(1-smooth((slope-.28)/.46))
    cover *= smooth((a+2520)/16)*smooth((b+500)/20)*smooth((-290-b)/20)
    stone[patch] = np.minimum(stone[patch],np.rint(255-215*cover*(1-outcrop[patch])))

    # Below Generalka the grassy camp and its through path occupy a bench.
    # The rock starts behind it, not where the beach polygon meets water.
    at = np.nonzero(island & (z>1840) & (z<2470) & (x<-3450) & (dry<65))
    a,b = x[0,at[1]],z[at[0],0]
    depth = dry[at]
    width = 27+3*np.sin(.049*b)+2*np.cos(.13*a)
    offset = np.minimum(depth-width, distance(points(a,b),paths[333314494])-10)
    crest = smooth(offset/11)
    blend = smooth((b-1840)/54)*smooth((2470-b)/54)*setback[at]
    bench = .97-.06*smooth((depth-5)/21)
    weight[at] += blend*(bench*(1-crest)-weight[at])
    cliff = smooth((offset+3)/5)*(1-smooth((offset-10)/12))
    stone[at] = np.rint(stone[at]*(1-.95*blend*smooth(-offset/4)))
    stone[at] = np.maximum(stone[at],np.rint(248*blend*cliff))

    # The Naumova path follows the bottom of a narrow, tree-lined gully.
    # Keep both shoulders above it, opening towards the sandy pocket.
    at = np.nonzero(island & (x<-4210) & (z>230) & (z<430))
    a,b = x[0,at[1]],z[at[0],0]
    trail = points(a,b)
    side = np.minimum(distance(trail,paths[154917772]),distance(trail,paths[333313986]))
    blend = smooth((-4210-a)/45)*setback[at]
    valley = 1-smooth((side-5)/27)
    floor = np.interp(a,[-4370,-4340,-4320,-4304,-4284,-4250,-4210],[14.9,16.3,20.2,24,29,39,47])
    target = 1-(floor-14.5)/np.maximum(.1,sample(city,a,b)-14.5)
    weight[at] += blend*valley*np.maximum(0,target-weight[at])
    bank = smooth((side-7)/14)*(1-smooth((side-19)/16))*smooth((dry[at]-5)/9)
    bank *= .76+.22*np.sin(a*.27+b*.06)
    stone[at] = np.maximum(stone[at],np.rint(250*blend*bank))

    # The mouth and the east shore have broken shelves at the waterline.
    # Carry the mask a few metres into the water without lifting the pool.
    east = grid([LineString([(-2422,-975),(-2370,-535),(-2334,-414),(-2399,212),(-2284,563)]).buffer(96)])
    fringe = nd.distance_transform_edt(~island)*step
    at = np.nonzero((east>0) & (fringe<15) & (dry<9))
    stone[at] = np.maximum(stone[at],np.rint(198*(1-smooth((dry[at]-4)/5))))
