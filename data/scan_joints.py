"""Finds the joints of a scan for data/scanJoints.json.

usage: scan_joints.py <pose_landmarker_heavy.task> <views> <joints.json> id...
<views> holds <id>_<0..15>.jpg: orthographic pictures of the unlit scan, 1.5 m
wide and 2 m high from the ground up, the camera going round by 22.5 degrees.
MediaPipe marks each picture and the marks are triangulated. Needs mediapipe.
"""
import sys,json,math,numpy as np,mediapipe as mp
from mediapipe.tasks import python as tasks
from mediapipe.tasks.python import vision

def joints(model,views,i):
    lm=vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=tasks.BaseOptions(model_asset_path=model)))
    seen=[]
    for k in range(16):
        r=lm.detect(mp.Image.create_from_file(f'{views}/{i}_{k}.jpg'))
        if r.pose_landmarks:seen.append((k*math.pi/8,[(p.x*1.5-.75,2-p.y*2,p.visibility) for p in r.pose_landmarks[0]]))
    out=[]
    for j in range(33):
        A=np.array([[math.cos(a),-math.sin(a)] for a,_ in seen]);b=np.array([p[j][0] for _,p in seen]);h=np.array([p[j][1] for _,p in seen])
        w0=np.array([max(p[j][2],.01)**2 for _,p in seen]);w=w0
        # a view that disagrees by more than 3 cm loses its say
        for _ in range(12):
            q=np.sqrt(w);xz=np.linalg.lstsq(A*q[:,None],b*q,rcond=None)[0];y=(h*w).sum()/w.sum()
            w=w0/(1+(np.hypot(A@xz-b,h-y)/.03)**2)
        out.append([round(float(v),4) for v in (xz[0],y,xz[1])])
    return out

if __name__=='__main__':
    model,views,path,*ids=sys.argv[1:]
    known=json.load(open(path))
    for i in ids:known[i]=joints(model,views,i)
    open(path,'w').write('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(known.items()))+'\n}\n')
