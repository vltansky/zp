"""Estimate the sand/grass transition inside the mapped beach envelopes."""
from math import sin, cos
from shapely import Point, get_parts, union_all


def strand(beach, coast):
    x, z = beach.centroid.coords[0]
    if x < -3400 and 1800 < z < 2500:
        width = 7
    elif x < -4000 and 970 < z < 1400:
        width = 16
    elif x < -4100 and -600 < z < 940:
        width = 9 if z < 450 else 13
    elif x < -2300 and -600 < z < -450:
        width = 3.6
    else:
        return None
    # Grow overlapping lobes along the *water* boundary. Intersect back
    # into the survey to keep both rocky headlands and the exact waterline.
    line = coast.intersection(beach.buffer(2))
    lobes = []
    for part in get_parts(line):
        if part.is_empty or part.length == 0: continue
        for i in range(0, int(part.length)+2, 2):
            p = part.interpolate(i)
            a,b = p.coords[0]
            r = width*(1+.25*sin(.105*a-.038*b)+.16*cos(.23*b+.08*a))+.48*sin(a*1.4+b)
            lobes.append(Point(a,b).buffer(r,quad_segs=5))
    if not lobes:
        return None
    clipped = beach.intersection(union_all(lobes))
    largest = max(get_parts(clipped),key=lambda p:p.area)
    if largest.area < clipped.area*.95 or largest.area >= beach.area*.99:
        return None
    return [[round(a,2),round(b,2)] for a,b in largest.simplify(.16).exterior.coords[:-1]]


def shared_rim(areas, sand, strands):
    """Preserve OSM vertices and interpolate only shared beach/water chords."""
    from math import ceil, hypot, pi
    from shapely import Polygon

    def pairs(ring):
        return zip(ring,ring[1:]+ring[:1])

    waters = [ring for a in areas if a['type']=='water'
              for ring in [a['p'],*a.get('holes',[])]]
    edges = {(tuple(a),tuple(b)) for ring in waters for a,b in pairs(ring)}
    originals = {tuple(a['p'][0]):a['p'] for a in areas if a['type']=='sand'}
    inserts = []
    for i,anchor in enumerate(sand):
        if anchor[1]>2500: continue
        ring = strands[i] or originals[tuple(anchor)]
        beach = Polygon(ring)
        points = []
        changes = []
        for a,b in pairs(ring):
            points.append(a)
            x,z = a
            dx,dz = b[0]-x,b[1]-z
            length = hypot(dx,dz)
            if length<9: continue
            reverse = (tuple(b),tuple(a)) in edges
            if not reverse and (tuple(a),tuple(b)) not in edges: continue
            # Extend the dry toe into the flat pool only. Preserve the
            # surveyed end points and taper the change away from them.
            nx,nz = -dz/length,dx/length
            if beach.contains(Point(x+.5*dx+.1*nx,z+.5*dz+.1*nz)):
                nx,nz = -nx,-nz
            n = ceil(length/2.25)
            arc = []
            for j in range(1,n):
                t = j/n
                u,v = x+dx*t,z+dz*t
                d = sin(t*pi)**.6*(.74+.39*sin(.34*u+.19*v)+.21*cos(.73*v-.12*u)+.09*sin(v*2+u))
                arc.append([round(u+d*nx,2),round(v+d*nz,2)])
            points.extend(arc)
            changes.append([b,a,arc[::-1]] if reverse else [a,b,arc])
        if changes and Polygon(points).is_valid:
            strands[i] = points
            inserts.extend(changes)
    return inserts
