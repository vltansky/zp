# scan_eyes.py <folder of scan_people.py> <face_landmarker.task> id...
# Finds the eyes of every fitted person, so that the game can close them.
# Looks at the head straight from the front as it will stand in the game and asks
# MediaPipe's face landmarker where the lids are. Writes <id>.eyes.json: for the
# person's right eye and left one the place, half the size and the tilt in metres of
# the standing body, the colours of the lid, and the two corners of the mouth.
import sys,json,numpy as np,trimesh
from PIL import Image
import mediapipe as mp
from mediapipe.tasks.python import vision,BaseOptions

work,model,*ids=sys.argv[1:]
side,wide=900,.3
# Corners first, then the upper and the lower lid, as the model numbers them.
lids=[((33,133),(160,159,158),(144,145,153)),((362,263),(385,386,387),(380,374,373))]
finder=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=model),num_faces=1,min_face_detection_confidence=.2))
lin=lambda c:((np.asarray(c)/255.+.055)/1.055)**2.4

def front(i):
    o=json.load(open(f'{work}/{i}.json'));X=np.array(o['position']).reshape(-1,3);uv=np.array(o['uv']).reshape(-1,2);F=np.array(o['index']).reshape(-1,3)
    tex=np.asarray(Image.open(f'{work}/{i}.png'))[...,:3];s=len(tex);top=X[:,1].max()
    F=F[X[F][:,:,1].min(1)>top-.45];step=wide/side
    gx,gy=np.meshgrid((np.arange(side)+.5-side/2)*step,top-.02-(np.arange(side)+.5)*step)
    hit,ray,tri=trimesh.Trimesh(X,F,process=False).ray.intersects_location(np.c_[gx.ravel(),gy.ravel(),np.full(gx.size,2.)],np.broadcast_to([0.,0,-1],(gx.size,3)),multiple_hits=False)
    at=(uv[F[tri]]*trimesh.triangles.points_to_barycentric(X[F[tri]],hit)[:,:,None]).sum(1)*s
    picture=np.full((side*side,3),140,np.uint8);at=np.clip(at.astype(int),0,s-1);picture[ray]=tex[at[:,1],at[:,0]]
    return picture.reshape(side,side,3),top-.02

def lid(picture,c,half,tilt):
    """The skin round an eye as a plane of colour: the middle, and how it changes
    over half an eye sideways and upwards. Brows, lashes and hair are left out."""
    y,x=np.mgrid[:side,:side];x=(x-c[0])/half;y=(c[1]-y)/half-tilt*x
    r=np.hypot(x/1.2,y/.6);ring=(r>1)&(r<1.75);q=lin(picture[ring]);A=np.c_[np.ones(len(q)),x[ring],y[ring]]
    light=q.mean(1);keep=light>np.percentile(light,25)
    for _ in range(6):
        fit=np.linalg.lstsq(A[keep],q[keep],rcond=None)[0];off=light-(A@fit).mean(1);s=max(off[keep].std(),.004);keep=(off>-1.6*s)&(off<2*s)
    # A lid is thin and lies a little deeper than the cheek.
    return fit*[[.86,.8,.79]]

for i in ids:
    picture,top=front(i)
    found=finder.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(picture))).face_landmarks
    if not found:sys.exit(f'{i}: no face found in the front view, so this person could not blink')
    P=np.array([[p.x*side,p.y*side] for p in found[0]]);eyes=[]
    for (a,b),upper,lower in lids:
        a,b=sorted((P[a],P[b]),key=lambda p:p[0]);u,l=P[list(upper)].mean(0),P[list(lower)].mean(0)
        c=np.r_[(a[0]+b[0])/2,(u[1]+l[1])/2];half=np.linalg.norm(b-a)/2;height=max((l-u)[1]/2,half*.2);tilt=-(b-a)[1]/(b-a)[0]
        skin=lid(picture,c,half,tilt)
        m=wide/side
        eyes.append(dict(at=[round((c[0]-side/2)*m,5),round(top-c[1]*m,5)],half=[round(half*m,5),round(height*m,5)],tilt=round(tilt,4),lid=skin.round(4).tolist()))
    mouth=[[round((P[k][0]-side/2)*wide/side,5),round(top-P[k][1]*wide/side,5)] for k in (61,291)]
    json.dump(dict(eyes=eyes,mouth=mouth),open(f'{work}/{i}.eyes.json','w'))
    print(i,'eyes',*[f"{e['at'][0]:.3f} {e['at'][1]:.3f}" for e in eyes],'mouth',*[f'{x:.3f} {y:.3f}' for x,y in mouth])
