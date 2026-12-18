"""Rectify a row of facade modules and estimate the two common jamb edges."""
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter1d


def profile(image, region, count):
    # Points trace the outer module limits clockwise from upper left.
    # A projective transform compensates for converging parallel lines.
    quad=np.array(region[1:],dtype=float).reshape(4,2)*image.width/region[0]
    sides=np.roll(quad,-1,axis=0)-quad
    if count<3 or np.any(sides[:,0]*np.roll(sides[:,1],-1)-sides[:,1]*np.roll(sides[:,0],-1)<=0):
        raise ValueError("Expected three or more bays and a convex clockwise quadrilateral")
    if np.any(quad<0) or np.any(quad>image.size):
        raise ValueError("Facade outside image")
    matrix=[]
    for (s,t),(x,y) in zip([(0,0),(1,0),(1,1),(0,1)],quad):
        matrix.extend([[s,t,1,0,0,0,-x*s,-x*t],[0,0,0,s,t,1,-y*s,-y*t]])
    a,b,c,d,e,f,g,h=np.linalg.solve(matrix,quad.ravel())
    t,s=np.mgrid[0:1:48j,0:1:complex(count*100+1)]
    den=1+g*s+h*t
    x,y=(a*s+b*t+c)/den,(d*s+e*t+f)/den
    grey=np.asarray(image.convert('L'),dtype=float)
    patch=map_coordinates(grey,[y,x],order=1,mode='nearest')[:,:-1]
    # Ignore the middle mullions. Vertical edges persist over most of the
    # opening, unlike isolated wires or branches. Low support is a rejection.
    grad=np.abs(gaussian_filter1d(patch,2,axis=1,order=1))
    energy=np.median(grad.reshape(48,count,100),axis=0)
    scores=np.median(energy,axis=0)
    l=int(np.argmax(scores[6:36]))+6
    r=int(np.argmax(scores[64:94]))+64
    support=[]
    for edge in (l,r):
        local=np.max(energy[:,edge-5:edge+6],axis=1)
        support.append(int(np.sum(local>np.maximum(1,1.5*np.median(energy,axis=1)))))
    return dict(left=l,right=r,width=r-l,support=support,count=count,
                reliable=min(support)>=max(3,.6*count),
                contrast=round(float(np.percentile(patch,85)-np.percentile(patch,15)),1))


def projected_band(row, pose):
    # The proposed camera is normal to the wall and targets its mid-height.
    # Terrain relief and foreground objects still require a registration check.
    import math
    half = row["count"] * row["pitch"] / 2
    pitch = pose["pitch"]
    focal = 340 / math.tan(math.radians(pose["fov"] / 2))
    distance = math.hypot(row["x"]-pose["x"], row["z"]-pose["z"]) / math.cos(pitch)
    points = [1120]
    for sign in (1, -1):
        dy = sign * row["height"] * .35
        depth = distance + dy*math.sin(pitch)
        if depth <= 0:
            return None
        x = focal * half / depth
        y = 340 - focal*dy*math.cos(pitch) / depth
        if x >= 560 or not 0 < y < 680 or 2*x < 10*row["count"]:
            return None
        points.extend([560-sign*x,y,560+sign*x,y])
    return dict(reference=points, render=points, count=row["count"],
                review="Расчётный ракурс, сверить привязку")
