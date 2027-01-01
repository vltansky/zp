"""Gives the photogrammetry people of HSRD-100 the skeleton of Sam.

Run by data/scan_people.mjs, which also packs the result. Needs numpy, scipy,
pillow, trimesh, embreex and xatlas.
usage: scan_people.py <scans> <joints.json> <poses.json> <out> id[~head[~hat]][+shirt|+coat|+hair|+trousers|+black|+gloves|+boots|+capped]...
A scan stands as it stood in the scanner. Joints come from data/scan_joints.py,
weights from heat diffusion, and the bind pose is the exact inverse of the
blend the game applies, so a person standing at ease looks like the scan.
"""
import sys,json,struct,glob,numpy as np,xatlas
from PIL import Image
from scipy import sparse,ndimage
from scipy.sparse.linalg import splu
from scipy.spatial import ConvexHull,cKDTree
from scipy.sparse.csgraph import connected_components
import trimesh
Image.MAX_IMAGE_PIXELS=None
from pathlib import Path
SAM=Path(__file__).resolve().parent.parent/'assets/sam-pedestrian.glb'
b=open(SAM,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[28+n:]
sk=g['skins'][0];ac=g['accessors'][sk['inverseBindMatrices']];bv=g['bufferViews'][ac['bufferView']]
ib=np.frombuffer(B,np.float32,ac['count']*16,bv.get('byteOffset',0)+ac.get('byteOffset',0)).reshape(-1,4,4).transpose(0,2,1).astype(float)
names=[g['nodes'][j]['name'] for j in sk['joints']];S={k:np.linalg.inv(m)[:3,3] for k,m in zip(names,ib)};IDX={k:i for i,k in enumerate(names)}
POSES=[{k:np.array(m).reshape(4,4).T for k,m in p.items()} for p in json.load(open(sys.argv[3]))]
G=POSES[0]  # Sam standing at ease; the rest are moments of his walk
I={k:(G[k]@np.r_[S[k],1])[:3] for k in S}
unit=lambda v:v/np.linalg.norm(v)
def spin(a,b):
    a,b=unit(a),unit(b);c=np.cross(a,b);d=a@b
    K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]);return np.eye(3)+K+K@K/(1+d)
def frame(x,up):  # columns: person's left, up, forward
    x=unit(x);z=unit(np.cross(x,up));return np.stack([x,np.cross(z,x),z],1)
def quat_mix(A,Bm,t):
    from scipy.spatial.transform import Rotation as R,Slerp
    return Slerp([0,1],R.from_matrix([A,Bm]))(t).as_matrix()
def obj(p):
    v=[];vt=[];f=[];ft=[]
    for l in open(p):
        if l[:2]=='v ':v.append([float(x) for x in l.split()[1:4]])
        elif l[:3]=='vt ':vt.append([float(x) for x in l.split()[1:3]])
        elif l[:2]=='f ':
            q=[x.split('/') for x in l.split()[1:4]];f.append([int(x[0])-1 for x in q]);ft.append([int(x[1])-1 for x in q])
    v=np.array(v);return np.stack([v[:,0],v[:,2],-v[:,1]],1),np.array(vt),np.array(f),np.array(ft)
def load(root,i):
    p=np.asarray(Image.open(glob.glob(f'{root}/{i}/*.png')[0]).convert('RGB'))
    return *obj(glob.glob(f'{root}/{i}/*.obj')[0]),p
def colour(p,VT,FT):
    c=VT[FT].mean(1);h,w=p.shape[:2];return p[np.clip(((1-c[:,1])*h).astype(int),0,h-1),np.clip((c[:,0]*w).astype(int),0,w-1)].astype(float)
def tidy(F,keep,rounds=6):
    """Majority over the neighbours, so that a cut by colour has a clean edge."""
    n=F.max()+1
    for _ in range(rounds):
        s=np.zeros(n);c=np.zeros(n);np.add.at(s,F.ravel(),np.repeat(keep.astype(float),3));np.add.at(c,F.ravel(),1);keep=(s/np.maximum(c,1))[F].mean(1)>.5
    return keep
def knit(rgb,size=256):
    """Ribbed wool for the scarf ring, which no scan has."""
    rng=np.random.default_rng(5);y,x=np.mgrid[:size,:size];a=x*2*np.pi/size
    rib=.5+.5*np.sin(a*20);stitch=.5+.5*np.sin(y*2*np.pi/size*26+np.abs(np.sin(a*10))*2.4)
    return np.clip(np.array(rgb)*(.52+.4*rib*(.55+.45*stitch)+rng.normal(0,.035,(size,size)))[...,None],0,255).astype(np.uint8)
def blunt(flat,faces,low):
    """A splinter of the scanner's stage, thinner than any toe, sticks out of the outline
    of a shoe seen from below: its points go back to the nearest edge of the shoe."""
    low=np.intersect1d(low,faces);cell=.0015;o=flat[faces].min((0,1))-.03;pts=(flat[faces]-o)/cell;size=np.ceil(pts.max((0,1))).astype(int)+20;print_=np.zeros(size,bool)
    for a in np.linspace(0,1,24):
        for b in np.linspace(0,1-a,max(2,int(24*(1-a)))):q=(pts[:,0]*(1-a-b)+pts[:,1]*a+pts[:,2]*b).round().astype(int);print_[q[:,0],q[:,1]]=True
    print_=ndimage.binary_fill_holes(print_);disk=np.hypot(*np.mgrid[-7:8,-7:8])<7.3
    off,(u,w)=ndimage.distance_transform_edt(~ndimage.binary_opening(print_,disk),return_indices=True)
    k=((flat[low]-o)/cell).round().astype(int).clip(0,size-1);far=off[k[:,0],k[:,1]]*cell;out=low[far>.004];k=k[far>.004]
    flat=flat.copy();flat[out]=np.c_[u[k[:,0],k[:,1]],w[k[:,0],k[:,1]]]*cell+o;return flat

def hem(v,f):
    """Draws the stepped cut of a hat into a smooth line. Every pull is followed by
    a push back, or the line would shrink up the forehead."""
    e=np.sort(np.r_[f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]],1);e,c=np.unique(e,axis=0,return_counts=True)
    w=np.zeros(len(v));w[e[c==1]]=1
    for _ in range(3):  # the rows above follow the edge less and less
        s=w.copy();np.maximum.at(s,f.ravel(),np.repeat(w[f].max(1)*.7,3));w=s
    for _ in range(40):v=soften(soften(v,f,w,1),f,-1.04*w,1)
    return v
def hat_of(root,J,i,tint):
    """The knitted hat of a scan in the frame of its head, and its picture."""
    v,t,f,ft,p=load(root,i);h=np.array(J[i]);o=(h[7]+h[8])/2;fw=h[0]-o;ex=h[7]-h[8];v=(v-o)@frame(ex,np.cross(fw,ex))
    c=v[f].mean(1);q=colour(p,t,ft);top=np.median(q[(c[:,1]>.1)&(np.hypot(c[:,0],c[:,2])<.12)],0);tone=lambda x:x/(x.sum(-1,keepdims=True)+20)
    hold=tidy(f,(c[:,1]>-.03)&(np.hypot(c[:,0],c[:,2])<.17)&(np.abs(tone(q)-tone(top)).sum(1)<.11),4);f,ft=f[hold],ft[hold]
    _,l=connected_components(sparse.coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),(len(v),)*2),directed=False)
    hold=l[f[:,0]]==np.bincount(l[f[:,0]]).argmax();f,ft=f[hold],ft[hold]
    v=hem(v,f)
    grain=p.mean(-1,keepdims=True)/max(top.mean(),1);return v,t,f,ft,np.clip(grain*tint,0,255).astype(np.uint8) if tint else p
# What the made-up winter people wear on the head and round the neck.
WOOL=dict(navy=None,grey=(74,76,80),black=(38,39,43),wine=(104,34,46),green=(52,68,58),sand=(150,132,108))
def rehead(root,J,coat,face,hat=None):
    """A man on the telephone cannot walk: his jacket is made whole from the half
    with the hanging arm, and gets the head of the same or another scan.
    `hat` is `scan:wool:scarf`, a hat of a third scan and two colours of WOOL."""
    V,VT,F,FT,p=load(root,coat);j=np.array(J[coat]);n=(j[23]-j[24])*[1,0,1];n/=np.linalg.norm(n);m=(j[23]+j[24])/2
    ear=(j[7]+j[8])/2;ms=(j[11]+j[12])/2;q=colour(p,VT,FT);c=V[F].mean(1)
    bare=(c[:,1]>ms[1]-.02)&((q.mean(1)>92)|(q[:,0]>q[:,2]*1.75))&(np.linalg.norm((c-ear)*[1,0,1],axis=1)<.2)|(c[:,1]>ear[1]-.02)
    keep=~tidy(F,bare)
    # slivers of the lining around the cut
    ed=np.sort(np.stack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),2)@[len(V),1];_,ed=np.unique(ed,return_inverse=True);ed=ed.reshape(-1,3)
    for _ in range(12):
        n_=np.bincount(ed[keep].ravel(),minlength=ed.max()+1);keep&=((n_[ed]>1).sum(1)>1)|(c[:,1]<ear[1]-.2)
    F,FT=F[keep],FT[keep]
    # cut along the middle and mirror
    # below the knees the legs are told apart by the nearer one: shoes may stand across the middle
    V=list(V);VT=list(VT);far=lambda v,ks:min(np.linalg.norm(v-(a+(b-a)*np.clip((v-a)@(b-a)/((b-a)@(b-a)),0,1))) for a,b in zip(ks,ks[1:]))
    knee=(j[25,1]+j[26,1])/2;low=lambda v:np.clip((knee+.04-v[1])/.08,0,1)
    def half(v):
        t=low(v);d=(v-m)@n
        return d if t==0 else d*(1-t)+t*(far(v,j[[26,28,32]])-far(v,j[[25,27,31]]))/2
    side=[half(v) for v in V];NF=[];NT=[];cutv={}
    for f,t in zip(F,FT):
        poly=[]
        for a in range(3):
            b=(a+1)%3;x,y=f[a],f[b];sx,sy=side[x],side[y]
            if sx>=0:poly.append((x,t[a]))
            if (sx>=0)!=(sy>=0):
                k=(min(x,y),max(x,y))
                if k not in cutv:
                    u=side[k[0]]/(side[k[0]]-side[k[1]]);w=V[k[0]]+(V[k[1]]-V[k[0]])*u;cutv[k]=len(V);V.append(w-((w-m)@n)*n if low(w)==0 else w);side.append(0.)
                u=sx/(sx-sy);VT.append(VT[t[a]]+(VT[t[b]]-VT[t[a]])*u);poly.append((cutv[k],len(VT)-1))
        for a in range(1,len(poly)-1):
            tri=[poly[0],poly[a],poly[a+1]];NF.append([x[0] for x in tri]);NT.append([x[1] for x in tri])
    V=np.array(V);VT=np.array(VT);F=np.array(NF);FT=np.array(NT);side=(V-m)@n;nv=len(V)
    twin=np.where(np.abs(side)<1e-9,np.arange(nv),np.arange(nv)+nv);V=np.r_[V,V-2*side[:,None]*n];F=np.r_[F,twin[F][:,::-1]];FT=np.r_[FT,FT[:,::-1]]
    # fur and the cut edge of a hood come out of the scanner as shards
    V=soften(V,F,np.clip((V[:,1]-(ms[1]-.01))/.05,0,1),34)
    ref=lambda x:x-2*((x-m)@n)*n
    for a in range(11,33,2):j[a+1]=ref(j[a])
    ms=(j[11]+j[12])/2
    # the head, looking straight ahead
    hv,ht,hf,hft,hp=load(root,face);h=np.array(J[face]);he=(h[7]+h[8])/2;fw=h[0]-he;ex=h[7]-h[8];A=frame(ex,np.cross(fw,ex))
    pt=np.arcsin(unit(fw)[1]);want=np.clip(pt,-.2,-.1);B0=frame(n,np.array([0,1.,0]));cx,sx=np.cos(want),np.sin(want)
    turn=B0@np.array([[1,0,0],[0,cx,sx],[0,-sx,cx]])@A.T
    at=ear-((ear-m)@n)*n
    c=(hv[hf].mean(1)-he)@A;hold=(c[:,1]>-.125+.25*np.minimum(c[:,2],.0))&(np.hypot(c[:,0],c[:,2]-.01)<np.where(c[:,1]<-.1,.085,.16))
    q=colour(hp,ht,hft);hold&=(c[:,1]>-.07)|(q[:,0]>q[:,2]*1.2);hold=tidy(hf,hold,2);hf,hft=hf[hold],hft[hold]
    ring=None;scarf='black'
    if hat:
        i,wool,scarf=hat.split(':');av,at_,af,aft,ap=hat_of(root,J,i,WOOL[wool]);own=(hv-he)@A
        # sized by the breadth of the two heads at the temples, a little loose
        wide=lambda x:np.subtract(*np.percentile(x[(np.abs(x[:,1]-.05)<.02)&(np.abs(x[:,2])<.05)&(np.abs(x[:,0])<.13)][:,0],[97,3]))
        fit=np.clip(wide(own[np.unique(hf)])/max(wide(av[np.unique(af)]),.1)*1.04,.94,1.14);av=av*[fit,1.,fit]
        # no hair may come through the wool
        shell=trimesh.Trimesh(av,af,process=False);o=np.array([0,.03,0]);d=own-o;L=np.linalg.norm(d,axis=1);hit=np.zeros(len(own),bool)
        loc,ir,_=shell.ray.intersects_location(np.broadcast_to(o,own.shape),d/L[:,None],multiple_hits=False);hit[ir]=True
        room=np.full(len(own),9.);room[ir]=np.linalg.norm(loc-o,axis=1);out_=hit&(L>room-.004)&(own[:,1]>.0);own[out_]=o+d[out_]/L[out_,None]*(room[out_,None]-.006);hv=own@A.T+he
        gone=(hit&(own[:,1]>.1))[hf].all(1);hf,hft=hf[~gone],hft[~gone];ring=(av@A.T+he,at_,af,aft,ap)
    if ring:ring=((ring[0]-he)@turn.T+at,*ring[1:])
    hv=(hv-he)@turn.T+at;h=(h-he)@turn.T+at;j[:11]=h[:11]
    # a scarf closes the gap between the neck and the jacket; a man in a cap of hair gets a narrow collar
    big=bool(hat);k_=48;a=np.arange(k_+1)*2*np.pi/k_;wave=.004*np.sin(3*a+.7)+.003*np.sin(5*a)
    rings=[(.062,-.078),(.076,-.07),(.089,-.083),(.094,-.103),(.088,-.122),(.098,-.138),(.1,-.158),(.084,-.18)] if big else [(.064,-.085),(.07,-.08),(.073,-.1),(.07,-.135),(.06,-.17)]
    tube=np.concatenate([np.stack([np.sin(a)*(r+wave*big)*.97,y+(.014*big-.012*(l==0))*-np.cos(a)+wave*big*(l%2*2-1),np.cos(a)*(r+wave*big)+.01-.002*l],1) for l,(r,y) in enumerate(rings)])@B0.T+at
    tf=np.array([t for l in range(len(rings)-1) for x in range(k_) for t in((l*(k_+1)+x,(l+1)*(k_+1)+x,(l+1)*(k_+1)+x+1),(l*(k_+1)+x,(l+1)*(k_+1)+x+1,l*(k_+1)+x+1))])
    tu=np.stack([np.tile(np.linspace(.004,.996,k_+1),len(rings)),np.repeat(np.linspace(.99,.01,len(rings)),k_+1)],1)
    # all pictures side by side
    bits=[(V,VT,F,FT,p),(hv,ht,hf,hft,hp),(tube,tu,tf,tf,knit(WOOL[scarf]))]+([ring] if ring else [])
    H=max(x[4].shape[0] for x in bits);w=sum(x[4].shape[1] for x in bits);tex=np.zeros((H,w,3),np.uint8);x0=nv=nt=0;out=[[],[],[],[]]
    for v_,t_,f_,g_,p_ in bits:
        h_,w_=p_.shape[:2];tex[H-h_:,x0:x0+w_]=p_;out[0].append(v_);out[1].append(np.asarray(t_)*[w_/w,h_/H]+[x0/w,0]);out[2].append(f_+nv);out[3].append(g_+nt);x0+=w_;nv+=len(v_);nt+=len(t_)
    return *(np.concatenate(x) for x in out),tex,j,[sum(x[4].shape[1] for x in bits[:k])/w for k in(1,2,3)]
def soften(X,F,w,rounds):
    """Draws the points towards their neighbours, as far as `w` allows; the edge of a hole only along itself."""
    e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];k=np.sort(e,1);_,i,c=np.unique(k,axis=0,return_inverse=True,return_counts=True);rim=e[c[i.ravel()]==1];on=np.zeros(len(X),bool);on[rim]=True
    pair=np.r_[e[~on[e].any(1)],e[~on[e[:,0]]&on[e[:,1]]],rim];A=sparse.coo_matrix((np.ones(len(pair)),(pair[:,0],pair[:,1])),(len(X),)*2);B=sparse.coo_matrix((np.ones(len(rim)),(rim[:,1],rim[:,0])),(len(X),)*2);A=(A+B).tocsr();A.data[:]=1
    n=np.asarray(A.sum(1)).ravel();w=(w*(n>0)*.5)[:,None]
    for _ in range(rounds):X=X+w*((A@X)/np.maximum(n,1)[:,None]-X)
    return X
def crumbs(V,F,least=150):
    _,lab=connected_components(sparse.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(len(V),len(V))),directed=False)
    return np.bincount(lab[F[:,0]])[lab[F[:,0]]]>least
def rims(F):
    """Closed chains of the edges that have a face on one side only, wound like the patch that closes them."""
    e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];have=set(map(tuple,e.tolist()));step={}
    for a,b in have:
        if (b,a) not in have:step.setdefault(b,[]).append(a)
    while step:
        at=next(iter(step));path=[at];seen={at:0}
        while at in step:
            to=step[at].pop();
            if not step[at]:del step[at]
            at=to
            if at in seen:
                k=seen[at];yield path[k:]
                for x in path[k+1:]:del seen[x]
                path=path[:k+1]
            else:seen[at]=len(path);path.append(at)
def run(root,J,out,i,looks,size=1024):
    wool=[0,9,9]  # where the pictures of the head, the scarf and the hat begin
    if '~' in i:V,VT,F,FT,src,j,wool=rehead(root,J,*i.split('~'))
    else:V,VT,F,FT,src=load(root,i);j=np.array(J[i])
    # stage plates and crumbs
    N=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    low=V[:,1].min();keep=~((V[F][:,:,1].max(1)<low+.02)&(N[:,1]>.8))
    F,FT=F[keep],FT[keep]
    keep=crumbs(V,F);F,FT=F[keep],FT[keep]
    used,inv=np.unique(F,return_inverse=True);V=V[used];F=inv.reshape(-1,3)
    # the scanner sees hair as a crumpled shell: it is smoothed where the colour is that of the locks
    lab=lambda p:np.stack([p.mean(-1)*.8,(p[...,0]-p[...,1])*2,(p[...,1]-p[...,2])*2],-1)
    skull=(j[7]+j[8])/2;ex=j[7]-j[8];seen=(V[F].mean(1)-skull)@frame(ex,np.cross(j[0]-skull,ex));q=colour(src,VT,FT);x=VT[FT].mean(1)[:,0];own=(x>=wool[0])&(x<wool[1])
    back=own&(seen[:,2]<-.01)&(np.hypot(seen[:,0],seen[:,2])<.13)&((seen[:,1]>.03) if not({'capped'}&set(looks) or '~' in i) else (seen[:,1]<.0)&(seen[:,1]>-.1))
    lock=np.median(q[back],0);face_=np.median(q[own&(seen[:,2]>.07)&(np.abs(seen[:,1]+.02)<.03)],0);near_=lambda p:((lab(p)-lab(lock))**2*[.5,1,1]).sum(-1)
    wild=own&(near_(q)<.7*((lab(q)-lab(face_))**2*[.5,1,1]).sum(-1))&(near_(q)<45**2)&(seen[:,1]>-.5)&(np.hypot(seen[:,0],seen[:,2])<.24)&((seen[:,2]<.06)|(seen[:,1]>.05))
    fur=np.zeros(len(V));n_=np.zeros(len(V));np.add.at(fur,F.ravel(),np.repeat(wild.astype(float),3));np.add.at(n_,F.ravel(),1);fur=np.where(n_>0,fur/np.maximum(n_,1),0);fur=np.where(fur>.6,fur,0);V=soften(V,F,fur,5)
    # source joints, using Sam's own offsets between joints and hips or shoulders
    P=dict(ear=(j[7]+j[8])/2,nose=j[0])
    for s,k in(('l',0),('r',1)):
        P|={f'upperarm_{s}':j[11+k],f'lowerarm_{s}':j[13+k],f'hand_{s}':j[15+k],f'thigh_{s}':j[23+k],f'calf_{s}':j[25+k],f'foot_{s}':j[27+k],f'toe_{s}':j[31+k],f'index_{s}':j[19+k],f'pinky_{s}':j[17+k]}
    left=1 if S['thigh_l'][0]>S['thigh_r'][0] else -1;assert left==1
    hipx=P['thigh_l']-P['thigh_r'];shx=P['upperarm_l']-P['upperarm_r'];mh=(P['thigh_l']+P['thigh_r'])/2;ms=(P['upperarm_l']+P['upperarm_r'])/2
    leg=lambda A:sum(np.linalg.norm(A[f'thigh_{s}']-A[f'calf_{s}'])+np.linalg.norm(A[f'calf_{s}']-A[f'foot_{s}']) for s in'lr')
    scale=leg(S)/leg(P)*.92
    up=np.array([0,1.,0]);hipx=hipx*[1,.3,1];fp=frame(hipx,up);fc=frame(shx*[1,.4,1],ms-mh)
    Smh=(S['thigh_l']+S['thigh_r'])/2;Sms=(S['upperarm_l']+S['upperarm_r'])/2
    P['pelvis']=mh+fp@(S['pelvis']-Smh)/scale;P['neck_01']=ms+fc@(S['neck_01']-Sms)/scale
    a,c=S['pelvis'],S['neck_01'];trunk=np.linalg.norm(c-a)/(np.linalg.norm(P['neck_01']-P['pelvis'])*scale)
    R={'pelvis':fp.T,'neck_01':fc.T};aim={k:S[k].copy() for k in S}
    keep_=max(trunk,min(.96,(1+trunk)/2+.02) if trunk<1 else trunk);grow=keep_/trunk;trunk=keep_
    lift=lambda k:a+(S[k]-a)*[1,grow,1]
    for k in('spine_01','spine_02','spine_03','neck_01'):aim[k]=lift(k)
    for k in('spine_01','spine_02','spine_03'):
        t=(S[k]-a)[1]/(c-a)[1];off=S[k]-(a+(c-a)*t);R[k]=quat_mix(fp,fc,min(1,t*1.15)).T
        P[k]=P['pelvis']+(P['neck_01']-P['pelvis'])*t+R[k].T@off/scale
    fw=P['nose']-P['ear'];earx=j[7]-j[8];fh=frame(earx,np.cross(fw,earx));pitch=np.arcsin(unit(fw)[1])
    want=np.clip(pitch,-.30,-.12);cx,sx=np.cos(want),np.sin(want);tilt=np.array([[1,0,0],[0,cx,sx],[0,-sx,cx]])
    R['head']=tilt@fh.T
    P['head']=P['neck_01']+(P['ear']-P['neck_01'])*.6;aim['head']=aim['neck_01']+np.array([0,np.linalg.norm(P['head']-P['neck_01'])*scale,.012])
    F4={}
    def put(k,rot,stretch=np.eye(3)):
        M=np.eye(4);M[:3,:3]=rot@stretch*scale;M[:3,3]=aim[k]-M[:3,:3]@P[k];F4[k]=M
    st=lambda d,l:np.eye(3)+(l-1)*np.outer(d,d)
    tr=st(unit(P['neck_01']-P['pelvis']),trunk)
    for k in('pelvis','spine_01','spine_02','spine_03'):put(k,R[k],tr)
    put('neck_01',R['neck_01']);put('head',R['head'])
    seg={'pelvis':('pelvis','spine_01'),'spine_01':('spine_01','spine_02'),'spine_02':('spine_02','spine_03'),'spine_03':('spine_03','neck_01'),'neck_01':('neck_01','head')}
    pts={'pelvis2':0};segs=[(k,P[x],P[y]) for k,(x,y) in seg.items()]+[('head',P['head'],P['head']+(P['ear']-P['neck_01'])*1.1),('pelvis',P['thigh_l'],P['thigh_r'])]
    # limbs are fitted at ease, where the arms hang as they did in the scanner
    def ease(k,rot,at,stretch=np.eye(3)):
        M=np.eye(4);M[:3,:3]=rot@stretch*scale;M[:3,3]=at-M[:3,:3]@P[k];F4[k]=np.linalg.inv(G[k])@M
    chest=G['spine_03']@F4['spine_03'];rc=G['spine_03'][:3,:3]@R['spine_03'];rp=G['pelvis'][:3,:3]@R['pelvis']
    for s in'lr':
        U,L,H=(f'{q}_{s}' for q in('upperarm','lowerarm','hand'));T,C,O=(f'{q}_{s}' for q in('thigh','calf','foot'))
        P['clavicle_'+s]=P['spine_03']+(P['neck_01']-P['spine_03'])*.7+(P[U]-P['neck_01'])*.2
        F4['clavicle_'+s]=np.linalg.inv(G['clavicle_'+s])@chest
        at=(chest@np.r_[P[U],1])[:3];drop=at-I[U]
        for k,n,r0,o in((U,L,rc,drop),(L,H,rc,drop),(T,C,rp,0),(C,O,rp,0)):
            d0,d1=P[n]-P[k],I[n]-I[k];rot=spin(r0@d0,d1)@r0;ease(k,rot,I[k]+o,st(unit(d0),np.linalg.norm(d1)/(np.linalg.norm(d0)*scale)))
        hd=(P[f'index_{s}']+P[f'pinky_{s}'])/2-P[H];rot_a=spin(rc@(P[H]-P[L]),I[H]-I[L])@rc
        # a wrist cocked in the scanner hangs as Sam's does, or the hand would stay cocked in the air when it waves
        hd_=(I[f'index_01_{s}']+I[f'pinky_01_{s}'])/2-I[H];ac=lambda i,p,h:frame(i-p,h)
        turn_=ac(I[f'index_01_{s}'],I[f'pinky_01_{s}'],hd_)@ac(rot_a@P[f'index_{s}'],rot_a@P[f'pinky_{s}'],rot_a@hd).T
        w_=np.arccos(np.clip((np.trace(turn_)-1)/2,-1,1));ease(H,quat_mix(np.eye(3),turn_,min(.8,.7/max(w_,.01)))@rot_a,I[H]+drop)
        P['ball_'+s]=P[O]+(P[f'toe_{s}']-P[O])*.62
        segs+=[('clavicle_'+s,P['clavicle_'+s],P[U]+(P['clavicle_'+s]-P[U])*.35),(U,P[U],P[L]),(L,P[L],P[H]),(H,P[H],P[H]+hd*1.6),(T,P[T],P[C]),(C,P[C],P[O]),(O,P[O],P['ball_'+s]),('ball_'+s,P['ball_'+s],P[f'toe_{s}'])]
    # the scanner glued hanging hands to the hem or the thigh: bare skin is cut from the cloth round it
    q=colour(src,VT,FT);belly=np.linalg.norm(V[F].mean(1)-(P['spine_02']+P['spine_03'])/2,axis=1)*scale<.28;knees=sum(np.linalg.norm(V[F].mean(1)-(P['thigh_'+s]+P['calf_'+s])/2,axis=1)*scale<.16 for s in'lr')>0
    off=lambda m_:((lab(q)-lab(np.median(q[m_],0)))**2*[.3,1,1]).sum(1)
    far_=((lab(q)-lab(face_))**2*[.3,1,1]).sum(1);other=np.minimum(off(belly),off(knees));bare_=(far_<other).astype(float);skin_v=np.zeros(len(V));n_=np.zeros(len(V));np.add.at(skin_v,F.ravel(),np.repeat(bare_,3));np.add.at(n_,F.ravel(),1);skin_v/=np.maximum(n_,1)
    G_=sparse.coo_matrix((np.ones(len(F)*6),(np.r_[F[:,0],F[:,1],F[:,2],F[:,1],F[:,2],F[:,0]],np.r_[F[:,1],F[:,2],F[:,0],F[:,0],F[:,1],F[:,2]])),(len(V),)*2).tocsr();G_=sparse.diags(1/np.maximum(np.asarray(G_.sum(1)).ravel(),1))@G_
    for _ in range(6):skin_v=G_@skin_v
    if '~' not in i and not{'gloves','coat'}&set(looks):
        glued=np.zeros(len(F),bool);c=V[F].mean(1);is_=skin_v>.45
        for s in'lr':
            h_=P['hand_'+s];d=unit(h_-P['lowerarm_'+s]);tip=h_+d*.2/scale;t=np.clip(((c-h_)@d)/(.2/scale),0,1)
            glued|=((c-h_)@d*scale>.025)&(np.linalg.norm(c-h_-t[:,None]*(tip-h_),axis=1)*scale<.13)
        glued&=is_[F].any(1)&~is_[F].all(1);F,FT=F[~glued],FT[~glued];keep=crumbs(V,F,60);F,FT=F[keep],FT[keep]
    q=colour(src,VT,FT);belly_=np.linalg.norm(V[F].mean(1)-P['spine_03'],axis=1)*scale<.25;knees=sum(np.linalg.norm(V[F].mean(1)-(P['thigh_'+s]+P['calf_'+s])/2,axis=1)*scale<.16 for s in'lr')>0;far_=((lab(q)-lab(face_))**2*[.3,1,1]).sum(1)
    top_,legs_=[lab(np.median(q[m_],0)) for m_ in(belly_,knees)]
    # heat weights with visibility (Baran and Popovic 2007)
    m=trimesh.Trimesh(V,F,process=False);VN=np.array(m.vertex_normals);VN=soften(VN,F,fur,10);VN/=np.linalg.norm(VN,axis=1)[:,None]+1e-12;D=np.zeros((len(V),len(segs)));along=np.zeros_like(D);Q=np.zeros((len(V),len(segs),3))
    for k,(_,x,y) in enumerate(segs):
        d=y-x;t=np.clip(((V-x)@d)/(d@d),0,1);Q[:,k]=x+t[:,None]*d;along[:,k]=t;D[:,k]=np.linalg.norm(V-Q[:,k],axis=1)
    order=np.argsort(D,1)[:,:5];ray=m.ray;vis=np.zeros_like(D,bool)
    for r in range(5):
        k=order[:,r];o=V-VN*.004;d=Q[np.arange(len(V)),k]-o;L=np.linalg.norm(d,axis=1)
        loc,ir,_=ray.intersects_location(o,d,multiple_hits=False);hit=np.full(len(V),np.inf);hit[ir]=np.linalg.norm(loc-o[ir],axis=1);vis[np.arange(len(V)),k]=hit>L*.97
    DV=np.where(vis,D,D*3+.05)
    if '~' not in i and not{'gloves','coat'}&set(looks):  # cloth beside a hanging hand does not follow it
        for k,(b_,_,_) in enumerate(segs):
            if b_[:5]=='hand_':DV[:,k]+=.3*(skin_v<.3)
        # nor does the hip of the jeans follow a cuff of another colour
        for s in'lr':
            # by hue alone, as the cloth behind an arm lies in its shade
            arm=np.linalg.norm(V[F].mean(1)-(P['lowerarm_'+s]+P['hand_'+s])/2,axis=1)*scale<.07;hue=lambda m_:((lab(q)-lab(np.median(q[m_],0)))[:,1:]**2).sum(1);gap_=((lab(np.median(q[arm],0))-lab(np.median(q[knees],0)))[1:]**2).sum()
            jean=((hue(knees)<hue(arm))&(hue(knees)<hue(belly_))).astype(float);jv=np.zeros(len(V));np.add.at(jv,F.ravel(),np.repeat(jean,3));jv/=np.maximum(np.bincount(F.ravel(),minlength=len(V)),1)
            for _ in range(3):jv=G_@jv
            if gap_>200:
                for k,(b_,_,_) in enumerate(segs):
                    if b_ in('lowerarm_'+s,'hand_'+s):DV[:,k]+=.3*((jv>.5)&(skin_v<.3))  # brown skin is nearer to black jeans than to a white cuff
    # Folded forearms lie on the belly of a shirt. Under short sleeves the forearm is bare
    # skin, so the cloth there is the shirt's own, or it opens like a shelf with the arms.
    for s in'lr':
        k=[x[0] for x in segs].index('lowerarm_'+s);bare=(D[:,k]*scale<.05)&(along[:,k]>.3)&(along[:,k]<.9)
        if'coat' not in looks and bare.any() and np.median(skin_v[bare])>.5:
            DV[:,k]+=.3*(skin_v<.3)
    # An arm is half as thick as the chest beside it. By plain distance the flank
    # belongs to the arm, and a raised hand pulls the shirt up like a wing.
    for k,(b_,_,_) in enumerate(segs):
        if b_[:8] in('upperarm','lowerarm'):DV[:,k]*=1.15+.85*np.clip(along[:,k]/.3,0,1) if b_[0]=='u' else 1.7
    # The inner side of a shoe is hidden from its own bone by the shade between the feet,
    # but sees the other one: which foot it belongs to is told by plain distance.
    shin=[[k for k,(b_,_,_) in enumerate(segs) if b_[:5] in('calf_','foot_','ball_') and b_[-1]==y] for y in'lr'];own=np.stack([D[:,k].min(1) for k in shin],1).argmin(1)
    # A mirrored shoe may pass through its twin, so a shin that is one piece goes to one foot whole.
    under=V[:,1]<(P['calf_l'][1]+P['calf_r'][1])/2-.05/scale;f=F[under[F].all(1)];_,piece=connected_components(sparse.coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),(len(V),)*2),directed=False)
    lean=(np.bincount(piece,own)/np.bincount(piece))[piece];own=np.where(under&(lean<.25),0,np.where(under&(lean>.75),1,own))
    for y in(0,1):DV[np.ix_(own!=y,shin[y])]+=9.
    near=DV.argmin(1);dmin=np.minimum(DV[np.arange(len(V)),near],D[np.arange(len(V)),near]);below=along[np.arange(len(V)),near]>.33
    # A forearm and a hip meet only where the scanner glued them. The skin is cut
    # there before the heat spreads, or the hip would swing along with the hand. A mirrored coat has no such glue.
    # So is the sleeve below the armpit from the flank.
    kin=np.array([1 if b_[:5] in('lower','hand_') else 3 if b_[:5]=='upper' else 2 if b_[:6] in('pelvis','spine_') or b_[:5]=='thigh' else 0 for b_,_,_ in segs])[near];kin[kin==3]=np.where(below,1,0)[kin==3]
    # Two shoes side by side are always glued, whoever wears them.
    paw=np.array([0 if b_[:5] not in('calf_','foot_','ball_') else 1 if b_[-1]=='l' else 2 for b_,_,_ in segs])[near]
    keep=(~((kin[F]==1).any(1)&(kin[F]==2).any(1))|('~' in i))&~((paw[F]==1).any(1)&(paw[F]==2).any(1));F,FT=F[keep],FT[keep];keep=crumbs(V,F,60);F,FT=F[keep],FT[keep];m=trimesh.Trimesh(V,F,process=False)
    e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];opp=np.r_[F[:,2],F[:,0],F[:,1]]
    u=V[e[:,0]]-V[opp];w=V[e[:,1]]-V[opp];cot=np.clip((u*w).sum(1)/(np.linalg.norm(np.cross(u,w),axis=1)+1e-12),.05,8)/2
    L=sparse.coo_matrix((np.r_[cot,cot],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(V),)*2).tocsr();L=sparse.diags(np.asarray(L.sum(1)).ravel())-L
    area=np.zeros(len(V));np.add.at(area,F.ravel(),np.repeat(m.area_faces/3,3));H=area/np.maximum(dmin,.02)**2
    lu=splu((L+sparse.diags(H+1e-9)).tocsc());bones=sorted({s[0] for s in segs});W=np.zeros((len(V),len(bones)))
    for k,(bn,_,_) in enumerate(segs):W[:,bones.index(bn)]+=lu.solve(H*(near==k))
    # A belly lies as near to the thighs and the collarbones as to the spine behind it,
    # and would be pulled out as a shelf by a squat or a raised arm. The trunk answers to
    # the spine alone, by height; thighs begin at the hips, arms outside the shoulder joints.
    W=np.clip(W,0,None);up_=unit(P['neck_01']-P['pelvis']);high=(V-P['pelvis'])@up_*scale;level=lambda k:(P[k]-P['pelvis'])@up_*scale;gentle=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1));column=['pelvis','spine_01','spine_02','spine_03'];mass_=W[:,[bones.index(k) for k in column]].sum(1)
    for s in'lr':
        girdle=P['upperarm_'+s]-P['upperarm_'+('r' if s=='l' else 'l')];broad=np.linalg.norm(girdle)*scale;aside=(V-(P['upperarm_l']+P['upperarm_r'])/2)@unit(girdle)*scale;low_=level('upperarm_'+s)-high
        for k,share_ in(('thigh_',gentle((high-level('thigh_'+s)-.02)/.12)),('clavicle_',.9*gentle((low_-.02)/.11)),('upperarm_',gentle((broad/2-aside)/.1)*gentle((low_-.04)/.1))):
            k=bones.index(k+s);mass_+=W[:,k]*share_;W[:,k]*=1-share_
    stair=[np.ones(len(V)),*[gentle((high-level(k))/.12+.5) for k in column[1:]],np.zeros(len(V))]
    for k,link in enumerate(column):W[:,bones.index(link)]=mass_*np.clip(stair[k]-stair[k+1],0,None)
    cut=np.sort(W,1)[:,-4][:,None];W[W<cut]=0;W[W<.02]=0;W[W.sum(1)==0,bones.index('pelvis')]=1;W/=W.sum(1,keepdims=True)
    # `ironed` light trousers show the folds under a shirt tail, and their baked shade, as a stain once the person squats: they are ironed out
    fork_v=('ironed' in looks)*np.clip(4-3*np.linalg.norm(((V-(P['thigh_l']+P['thigh_r'])/2)@fp*scale+[0,.1,0])*[1,1.1,.5]/.1,axis=1),0,1)*(W[:,[bones.index(x) for x in('pelvis','thigh_l','thigh_r')]].sum(1)>.6)
    if fork_v.any():
        for _ in range(40):V=V+(G_@V-V)*fork_v[:,None];VN=VN+(G_@VN-VN)*fork_v[:,None]
        VN/=np.linalg.norm(VN,axis=1)[:,None]+1e-12
    plate=np.zeros(len(F),bool);sole=np.full(len(V),9.)
    # each foot keeps its shape and rests its sole on the ground
    for s in'lr':
        O='foot_'+s;yaw=lambda d:np.arctan2(d[0],d[2])
        own_=W[:,bones.index(O)]+W[:,bones.index('ball_'+s)]>.6;d=fp.T@(P[f'toe_{s}']-P[O]);t=yaw(I['ball_'+s]-I[O])-yaw(d);c0,s0=np.cos(t),np.sin(t)
        turn=np.array([[c0,0,s0],[0,1,0],[-s0,0,c0]])@fp.T;p=(V[own_]-P[O])@turn.T*scale;head=yaw(I['ball_'+s]-I[O]);ax=np.array([np.cos(head),0,-np.sin(head)]);fw_=np.array([np.sin(head),0,np.cos(head)]);best_=(-1,)
        for q in np.radians(np.arange(-60,61,1.5)):
            K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);Q_=np.eye(3)+np.sin(q)*K+(1-np.cos(q))*K@K;z=p@Q_.T;lo_=np.percentile(z[:,1],1.5);band=z[z[:,1]<lo_+.012]@fw_;ext=np.percentile(band,95)-np.percentile(band,5)
            if (z[:,1]-lo_).mean()<.09 and ext>best_[0]:best_=(ext,Q_,-lo_,q)
        _,Q_,h_,q=best_;gap=((V-P[O])@(Q_@turn).T*scale)[:,1]+h_
        # the back of a heel lies as near to the shin as to the foot, and a heel that is half shin sinks and frays
        C='calf_'+s;k=np.clip((.1-gap)/.04,0,1)*(W[:,bones.index(C)]+W[:,bones.index(O)]+W[:,bones.index('ball_'+s)]>.9);W[:,bones.index(O)]+=k*W[:,bones.index(C)];W[:,bones.index(C)]*=1-k
        own_=W[:,bones.index(O)]+W[:,bones.index('ball_'+s)]>.6;plate|=(own_&(gap<.014))[F].all(1);sole[own_]=np.minimum(sole[own_],gap[own_]);rot=Q_@turn;f_=np.clip(I[O][1]/h_,.8,1.15);at=I[O].copy();at[1]=h_*f_
        ease(O,rot,at,st(rot.T@np.array([0,1.,0]),f_));F4['ball_'+s]=np.linalg.inv(G['ball_'+s])@G[O]@F4[O]
        # the scanner stage clings round the sole: what sticks out beyond the shoe above it is drawn in
        axes=(Q_@turn)[[0,2]];flat=(V-P[O])@axes.T*scale
        flat=blunt(flat,F[(own_&(gap<.09))[F].all(1)],np.flatnonzero(own_&(gap<.05)));V+=(flat-(V-P[O])@axes.T*scale)@axes/scale
        edge=np.where(own_&(gap<.016))[0];hull=ConvexHull(flat[own_&(gap>.016)&(gap<.09)]).equations;z=flat[edge]
        for _ in range(6):
            d=z@hull[:,:2].T+hull[:,2];w=d.argmax(1);z=z-np.maximum(d.max(1)-.005,0)[:,None]*hull[w,:2]
        V[edge]+=(z-flat[edge])@axes/scale
    fn=m.face_normals;plate&=fn[:,1]>.55;plate|=(sole[F]<-.012).any(1);F,FT=F[~plate],FT[~plate]
    whole=set(np.unique(np.concatenate([[-1],*[x for x in rims(F)]])).tolist()) if '~' in i else set()
    # back to the bind pose: the exact inverse of the blend that the game applies
    IM=np.stack([np.linalg.inv(F4[k]) for k in bones]);M=np.linalg.inv(np.einsum('vb,bij->vij',W,IM))
    X=np.einsum('vij,vj->vi',M[:,:3,:3],V)+M[:,:3,3]
    # the scanner joined a sleeve to the coat and a shoe to its neighbour: such
    # skin stretches like chewing gum as soon as the person moves, so it is cut
    E=np.stack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1);span=lambda Y:np.linalg.norm(Y[E[...,0]]-Y[E[...,1]],axis=2);l0=span(V)*scale;torn=np.zeros(len(F),bool);arm_=sum(W[:,bones.index(x+y)] for x in('lowerarm_','hand_','foot_','calf_') for y in'lr')[F].max(1)>.35;hand_=(W[:,bones.index('hand_l')]+W[:,bones.index('hand_r')])[F].max(1)>.3
    for k,p in enumerate(POSES):
        Y=np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',W,np.stack([p[b] for b in bones]))[:,:3],np.c_[X,np.ones(len(X))]);l=span(Y)
        torn|=((l>l0*np.where(arm_,2.4,4.5)[:,None]+.006)&(l>.03)).any(1)|(k>0)&(hand_&((l>l0*1.7+.004)&(l>.012)).any(1))
    torn|=~np.isfinite(X[F]).all((1,2))|(X[F][:,:,1].min(1)<-.05)
    F,FT=F[~torn],FT[~torn];keep=crumbs(V,F,60);F,FT=F[keep],FT[keep]
    # a cut leaves a hole: it is darned with one plain colour from its own rim
    moved=[np.einsum('vij,vj->vi',np.einsum('vb,bij->vij',W,np.stack([p[b] for b in bones]))[:,:3],np.c_[X,np.ones(len(X))]) for p in POSES[1:]]
    nv=len(V);add=[];nf=[];nt=[];corner={}
    for a,b in zip(F.ravel().tolist(),FT.ravel().tolist()):corner.setdefault(a,b)
    # a hand torn off a thigh leaves one rim on both, and a patch would join them again
    limb=sum(W[:,bones.index(x+y)] for x in('upperarm_','lowerarm_','hand_') for y in'lr')>.5
    side_=limb;paws=np.stack([sum(W[:,bones.index(x+y)] for x in('calf_','foot_','ball_')) for y in'lr'],1)
    def parts_of(rim):
        """One rim round the cut of a hand and of the cloth beside it is closed on either side."""
        on=side_[rim];left,right=paws[rim,0]>.5,paws[rim,1]>.5
        if left.any() and right.any():return []
        if on.all() or not on.any():return [rim]
        k=np.flatnonzero(on!=np.roll(on,1))[0];rim=np.roll(rim,-k);on=side_[rim];return [rim[on],rim[~on]] if whole else np.split(rim,np.flatnonzero(on[1:]!=on[:-1])+1)
    for rim in [np.array(x) for r in rims(F) for x in parts_of(np.array(r))]:
        if len(rim)<3:continue
        q=V[rim];around=np.linalg.norm(q-np.roll(q,1,0),axis=1).sum()*scale
        if around>2.6 or sum(x in whole for x in rim.tolist())>len(rim)*.5:continue
        reach=lambda Y:np.linalg.norm(Y[rim]-Y[rim].mean(0),axis=1).max()
        if not whole and side_[rim].any() and not side_[rim].all() and max(map(reach,moved))>1.35*reach(V)*scale+.01:continue
        t=np.array([corner[x] for x in rim.tolist()]);c=src[np.clip(((1-VT[t,1])*src.shape[0]).astype(int),0,src.shape[0]-1),np.clip((VT[t,0]*src.shape[1]).astype(int),0,src.shape[1]-1)].astype(float)
        # the rim of a slit sleeve also runs round the hand and along the hip: neither is the sleeve
        cloth=skin_v[rim]<.3;every,every_t=c,t
        if side_[rim].mean()>.5:cloth&=((lab(c)-top_)**2).sum(1)<((lab(c)-legs_)**2).sum(1)
        if cloth.sum()>max(3,.25*len(rim)):c,t=c[cloth],t[cloth]
        want_=np.median(c,0);lit=c.mean(1);want_=want_*max(1,np.percentile(lit,80)/max(want_.mean(),1));t=t[np.abs(c-want_).sum(1).argmin()]  # the rim lay in the shade of the arm
        # a hole that runs over the hem is half coat, half trousers: every wedge takes the cloth it starts from
        down=((lab(every)-legs_)**2).sum(1)<((lab(every)-top_)**2).sum(1);down=ndimage.uniform_filter1d(down.astype(float),5,mode='wrap')>.5;of=np.broadcast_to(t,(len(rim),))
        if side_[rim].mean()<.5 and .15<down.mean()<.85:of=np.where(down,*[every_t[m_][np.abs(every[m_]-np.median(every[m_],0)).sum(1).argmin()] for m_ in(down,~down)])
        if 'long' in looks and not side_[rim].all():
            # long hair hangs over the cut: its wedges stay hair down to where the coat shows
            hair=ndimage.uniform_filter1d((every.mean(1)<.45*want_.mean()).astype(float),7,mode='wrap')>.2
            if hair.sum()>3:of=np.where(hair,every_t[hair][np.abs(every[hair]-np.median(every[hair],0)).sum(1).argmin()],of)
        mid=q.mean(0);nn=VN[rim].mean(0);size_=np.linalg.norm(q-mid,axis=1).mean()
        # the patch bulges a little, as the cloth round it does
        # where distant bones meet on one rim their blend has no honest inverse: the centre follows its nearest neighbour
        w_=W[rim].mean(0);x_=(np.linalg.inv(np.einsum('b,bij->ij',w_,IM))@np.r_[mid,1])[:3]
        if np.linalg.norm(x_-X[rim].mean(0))>.05+size_*scale:w_=W[rim[np.linalg.norm(q-mid,axis=1).argmin()]]
        add.append((mid+nn*size_*.12,nn/(np.linalg.norm(nn)+1e-9),w_,np.median(sole[rim])));k=nv+len(add)-1
        for a,b,t in zip(rim,np.roll(rim,-1),of):nf.append((a,b,k));nt.append((t,t,t))
    woven=len(F)
    if add:
        v_,n_,w_,s_=map(np.array,zip(*add));fur=np.r_[fur,np.zeros(len(v_))];fork_v=np.r_[fork_v,np.zeros(len(v_))];V=np.r_[V,v_];VN=np.r_[VN,n_];W=np.r_[W,w_];sole=np.r_[sole,s_];F=np.r_[F,np.array(nf)];FT=np.r_[FT,np.array(nt)]
        cut=np.sort(W,1)[:,-4][:,None];W=np.where(W<cut,0,W);W/=W.sum(1,keepdims=True)
        M=np.linalg.inv(np.einsum('vb,bij->vij',W,IM));X=np.einsum('vij,vj->vi',M[:,:3,:3],V)+M[:,:3,3]
    # Two hinges across the fingers, at the knuckles and at the middle joints, so that a hand
    # curled in the scanner opens to wave. At ease they stand as the scanner saw them.
    joints=bones+[f'middle_0{n}_{s}' for s in'lr' for n in(1,2)];WJ=np.c_[W,np.zeros((len(W),4))]
    for s in'lr':
        H='hand_'+s;hd=(P['index_'+s]+P['pinky_'+s])/2-P[H];t=(V-P[H])@hd/(hd@hd);w=W[:,bones.index(H)]
        a_,b_=(np.clip((t-lo)/.25,0,1) for lo in(.95,1.4))
        for k,v in((H,w*(1-a_)),(f'middle_01_{s}',w*a_*(1-b_)),(f'middle_02_{s}',w*a_*b_)):WJ[:,joints.index(k)]=v
        for n in(1,2):F4[f'middle_0{n}_{s}']=np.linalg.inv(G[f'middle_0{n}_{s}'])@G[H]@F4[H]
    cut=np.sort(WJ,1)[:,-4][:,None];WJ=np.where(WJ<cut,0,WJ);WJ/=WJ.sum(1,keepdims=True)
    M=np.linalg.inv(np.einsum('vb,bij->vij',WJ,np.stack([np.linalg.inv(F4[k]) for k in joints])));X=np.einsum('vij,vj->vi',M[:,:3,:3],V)+M[:,:3,3]
    # the normal that the same blend turns back into the scanned one at ease
    GB=np.einsum('vb,bij->vij',WJ,np.stack([G[k][:3,:3] for k in joints]));A_=GB@M[:,:3,:3];nn=np.einsum('vji,vj->vi',np.linalg.inv(A_),VN);nn/=np.linalg.norm(nn,axis=1)[:,None]
    NN=np.einsum('vij,vj->vi',np.linalg.inv(GB),nn);NN/=np.linalg.norm(NN,axis=1)[:,None]
    # charts, with the head three times finer
    hb=W[:,bones.index('head')];hands=W[:,bones.index('hand_l')]+W[:,bones.index('hand_r')]
    fh_=hb[F].mean(1)>.5;fd=hands[F].mean(1)>.5
    parts=[]
    for mask in(fh_,fd&~fh_,~fh_&~fd):
        fi=np.where(mask)[0]
        if not len(fi):continue
        parts.append((fi,np.unique(F[fi])))
    co=xatlas.ChartOptions();co.max_cost=6;po=xatlas.PackOptions();po.resolution=size;po.padding=3;po.bilinear=True;po.create_image=False
    lo,hi=100.,1600.
    for _ in range(9):
        po.texels_per_unit=(lo+hi)/2
        at2=xatlas.Atlas()
        for (fi,uq),mul in zip(parts,(2.1,1.25,1.) if len(parts)==3 else (2.1,1.)):
            iv=np.searchsorted(uq,F[fi]);at2.add_mesh((V[uq]*mul).astype(np.float32),iv.astype(np.uint32),VN[uq].astype(np.float32))
        at2.generate(co,po)
        if at2.atlas_count==1 and max(at2.width,at2.height)<=size:lo=po.texels_per_unit;best=at2
        else:hi=po.texels_per_unit
    src=src.astype(np.float32);sh,sw=src.shape[:2]
    if len(parts)==3:
        c=VT[FT[parts[1][0]]].mean(1);q=src[np.clip(((1-c[:,1])*sh).astype(int),0,sh-1),np.clip((c[:,0]*sw).astype(int),0,sw-1)];q=q[(q[:,0]>q[:,1]*1.08)|(q[:,2]>q[:,1]*.75)];palm=np.median(q,0)
    # A darn in one plain colour is a patch of paint on striped or creased cloth. It takes
    # the cloth beside the hole, or from the far side of a sleeve, where the two rims agree best.
    dice=np.random.default_rng(5);corners=V[F[:woven]];area=np.linalg.norm(np.cross(corners[:,1]-corners[:,0],corners[:,2]-corners[:,0]),axis=1);pick=dice.choice(woven,450000,p=area/area.sum());bary=dice.dirichlet([1,1,1],len(pick))
    spot=np.einsum('ij,ijk->ik',bary,corners[pick]);c=np.einsum('ij,ijk->ik',bary,VT[FT[pick]]);hue=src[np.clip(((1-c[:,1])*sh).astype(int),0,sh-1),np.clip((c[:,0]*sw).astype(int),0,sw-1)]
    onarm=sum(W[:,bones.index(x+y)] for x in('upperarm_','lowerarm_','hand_') for y in'lr')>.5;spot_arm=onarm[F[pick]].sum(1)>1;cloths=[(cKDTree(spot[k_]),hue[k_]) for k_ in(~spot_arm,spot_arm)]
    def woven_at(arm,q,n=3):
        d,k_=cloths[arm][0].query(q,n);near__=1/(d+1e-4)
        return (cloths[arm][1][k_]*near__[...,None]).sum(1)/near__.sum(1)[:,None],d[:,0]*scale
    donor={}
    for k_,t_ in np.unique(np.c_[F[woven:,2],FT[woven:,0]],axis=0):  # a hole over the hem has two cloths
        rim=F[woven:][(F[woven:,2]==k_)&(FT[woven:,0]==t_),0];mid=V[k_];arm=int(onarm[rim].mean()>.5);rad=np.linalg.norm(V[rim]-mid,axis=1).max();n_=VN[k_];u_=np.cross(n_,[0,1,0]);u_/=np.linalg.norm(u_)+1e-9;v_=np.cross(n_,u_)
        ring=np.r_[V[rim],mid+(V[rim]-mid)*.6,mid+(V[rim]-mid)*.25];own_,_=woven_at(arm,V[rim],8);own_=lab(own_);usual=np.median(own_,0);u=VT[t_];plain=lab(src[int(np.clip((1-u[1])*sh,0,sh-1)),int(np.clip(u[0]*sw,0,sw-1))]);best_=(1e9,None)
        for off in [*((np.cos(a)*u_+np.sin(a)*v_)*rad*g for a in np.arange(12)*np.pi/6 for g in(1.15,1.6,2.1)),*(-n_*g/scale for g in(.05,.08,.12)[:3*arm])]:
            seen,far=woven_at(arm,ring+off);seen=lab(seen);skin__=((seen-lab(face_))**2).sum(1)<((seen-usual)**2).sum(1)
            cost=np.abs(seen[:len(rim)]-own_).sum(1).mean()+.5*np.abs(np.median(seen,0)-usual).sum()+900*far.mean()+80*skin__.mean()+.5*np.abs(np.median(seen,0)-plain).sum()
            if cost<best_[0]:best_=(cost,off)
        if best_[0]<190:donor[int(k_),int(t_)]=(arm,best_[1])
    # what the game may dye: a plain shirt, and grey hair above the ears
    def tone(faces,q=None):
        c=VT[FT[faces]].mean(1);p=src[np.clip(((1-c[:,1])*sh).astype(int),0,sh-1),np.clip((c[:,0]*sw).astype(int),0,sw-1)]
        return p if q is None else np.median(p,0)
    share=lambda *k:sum(W[:,bones.index(x)] for x in k)[F].mean(1)
    trunk_=share('spine_02','spine_03','clavicle_l','clavicle_r')>.6;thigh_=share('thigh_l','thigh_r')>.8;low_=share('calf_l','calf_r','foot_l','foot_r','head','neck_01','ball_l','ball_r')>.5
    facing=(V[F].mean(1)-P['ear'])@fh;hairy=fh_&((facing[:,1]>np.interp(facing[:,2],[.03,.055],[.045,.088]))|((facing[:,2]<np.where(facing[:,1]<-.05,-.045,0.))&(facing[:,1]>-.12)))
    nape_=(share('head')>.14)&(facing[:,2]<-.025)&(facing[:,1]<.045)&(facing[:,1]>-.12);hairy|=nape_
    skin_=tone(np.where(fh_&(facing[:,2]>.07)&(np.abs(facing[:,1]+.02)<.03))[0],1);cloth=tone(np.where(trunk_)[0],1);denim=tone(np.where(thigh_)[0],1);marks=np.array([lab(cloth),lab(denim),lab(skin_)])
    crown=tone(np.where(fh_&(facing[:,1]>.03)&(facing[:,2]<0))[0],1);locks=np.array([lab(crown),lab(skin_)])
    # an eyebrow is as dark as hair: only what hangs together with the crown is hair
    lone_=np.zeros(len(F),bool)
    if 'hair' in looks:
        seen_=((lab(tone(np.arange(len(F))))[:,None]-locks)**2*[.35,1,1]).sum(2);like=np.where(hairy&(seen_[:,0]<seen_[:,1]*1.3))[0];_,same=np.unique(V.round(5),axis=0,return_inverse=True);same=same.ravel();c_=F[like];c_=same[c_]
        g_=sparse.coo_matrix((np.ones(2*len(c_)),(np.r_[c_[:,0],c_[:,1]],np.r_[c_[:,1],c_[:,2]])),(len(V),)*2);_,isle=connected_components(g_,directed=False);isle=isle[c_[:,0]];keep=np.bincount(isle).argmax()
        lone=like[isle!=keep];lone_[lone[facing[lone,2]>0]]=True
    at_=VT[FT].mean(1)[:,0];hat_=at_>=wool[2];scarf_=(at_>=wool[1])&~hat_;leg_=share('thigh_l','thigh_r','calf_l','calf_r')>.5
    if hat_.any():crown=tone(np.where(hat_)[0],1)
    strand=np.random.default_rng(3).normal(0,1,(3,4096));strand=np.stack([ndimage.gaussian_filter1d(x,g,mode='wrap') for x,g in zip(strand,(1.2,3.,9.))]);strand/=strand.std(1)[:,None]
    dye='shirt' in looks;grey='hair' in looks;coat='coat' in looks
    if coat:  # a jacket is told by its sleeves, a scarf or long hair may cover the chest
        cloth=tone(np.where(share('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r')>.9)[0],1);marks=np.array([lab(cloth),lab(denim),lab(skin_),lab(skin_)*[.35,1,1],*([lab(crown)] if 'capped' not in looks and np.abs(lab(crown)-lab(cloth)).sum()>60 else [])])
    part=lambda *k:sum(W[:,bones.index(x)] for x in k);shoe=lab(tone(np.where(share('ball_l','ball_r')>.6)[0],1));apart=((shoe-lab(denim))**2).sum()>30**2;limbs=np.stack([hands,part('thigh_l','thigh_r','calf_l','calf_r'),part('foot_l','foot_r','ball_l','ball_r')],1)
    # the back of a hand: the bright and least red part of it. The face is sampled beside the mouth and is pinker
    hands_=tone(np.where(hands[F].mean(1)>.9)[0]);hands_=hands_[hands_.mean(1)>np.median(hands_.mean(1))];hand_=np.median(hands_[np.argsort(hands_[:,0]/(hands_[:,1]+4))[:max(len(hands_)//2,1)]],0) if len(hands_) else skin_
    sleeve_=share('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r')>.5
    hood_=(at_<wool[0])&(V[F].mean(1)[:,1]>(P['upperarm_l'][1]+P['upperarm_r'][1])/2-.06/scale)&~sleeve_
    big=size*2;cut=np.full((big,big),255,np.float32);img=np.zeros((big,big,3),np.float32);cov=np.zeros((big,big),bool)
    vs=[];uvs=[];fs=[];base=0;stain=np.zeros((big,big),bool);facing_=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);facing_/=np.linalg.norm(facing_,axis=1)[:,None]+1e-12
    below_=leg_&(V[F].mean(1)[:,1]<(P['thigh_l'][1]+P['thigh_r'][1])/2-.07/scale)
    deep_=leg_&(V[F].mean(1)[:,1]<(P['thigh_l'][1]+P['thigh_r'][1])/2-.1/scale)  # no jacket hangs in the crotch
    foot_=share('foot_l','foot_r','ball_l','ball_r')>.5
    wrist=(share('pelvis','spine_01','thigh_l','thigh_r')>.5)&(np.abs(V[F].mean(1)[:,1]-(P['hand_l'][1]+P['hand_r'][1])/2)<.3/scale)
    for mi,(fi,uq) in enumerate(parts):
        vm,idx,uv=best[mi]
        if uv.max()<=1.001:px=uv*[best.width,best.height]
        else:px=uv
        px=px*2;su=VT[FT[fi]]
        # the texture corners of each new triangle, matched by vertex
        for f in range(len(idx)):
            t=px[idx[f]];orig=vm[idx[f]];s=np.array([su[f][np.where(np.searchsorted(uq,F[fi[f]])==o)[0][0]] for o in orig])*[sw,-sh]+[0,sh]
            x0,y0=np.floor(t.min(0)-1.5).astype(int);x1,y1=np.ceil(t.max(0)+1.5).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,big);y1=min(y1,big)
            gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);A=np.array([t[1]-t[0],t[2]-t[0]]).T;det=np.linalg.det(A)
            if abs(det)<1e-9:continue
            uvw=np.linalg.inv(A)@np.stack([gx.ravel()-t[0,0],gy.ravel()-t[0,1]]);l1,l2=uvw;eps=1.2/np.sqrt(abs(det)+1);ins=(l1>-eps)&(l2>-eps)&(l1+l2<1+eps)
            if not ins.any():continue
            c=s[0]+np.outer(l1[ins],s[1]-s[0])+np.outer(l2[ins],s[2]-s[0]);ix=(gx.ravel()[ins]).astype(int);iy=(gy.ravel()[ins]).astype(int)
            core=(l1[ins]>=0)&(l2[ins]>=0)&(l1[ins]+l2[ins]<=1);ok=core|~cov[iy,ix]
            cx_=np.clip(c[ok,0]-.5,0,sw-1.01);cy_=np.clip(c[ok,1]-.5,0,sh-1.01);ax=cx_.astype(int);ay=cy_.astype(int);fx=(cx_-ax)[:,None];fy=(cy_-ay)[:,None]
            px_=(src[ay,ax]*(1-fx)+src[ay,ax+1]*fx)*(1-fy)+(src[ay+1,ax]*(1-fx)+src[ay+1,ax+1]*fx)*fy
            if mi==1 and len(parts)==3:
                ball=(px_[:,2]<px_[:,1]*.62)&(px_[:,0]<px_[:,1]*1.12)&(px_[:,1]>70);px_[ball]=palm
            face=fi[f];tag=255.
            if face>=woven and (int(F[face,2]),int(FT[face,0])) in donor:
                arm,off=donor[int(F[face,2]),int(FT[face,0])];tri=V[uq[orig]];px_=woven_at(arm,(tri[0]+np.outer(l1[ins],tri[1]-tri[0])+np.outer(l2[ins],tri[2]-tri[0]))[ok]+off)[0]
            # by the pixel and not by the triangle, or the edge of a glove and of a boot is a saw
            o_=limbs[uq[orig]];fist,leg,foot=((o_[0]+np.outer(l1[ins],o_[1]-o_[0])+np.outer(l2[ins],o_[2]-o_[0]))[ok]>.5).T
            # trousers that fall over a shoe move with the foot and are still trousers
            if apart:over=foot&(((lab(px_)-lab(denim))**2).sum(1)<((lab(px_)-shoe)**2).sum(1));leg=leg|over;foot=foot&~over
            if fur[F[face]].max()>0:
                # locks: threads that run down the head, and no highlight of the scanner's lamps
                tri=V[F[fi[f]]][[np.where(np.searchsorted(uq,F[fi[f]])==o_)[0][0] for o_ in orig]];at=(tri[0]+np.outer(l1[ins],tri[1]-tri[0])+np.outer(l2[ins],tri[2]-tri[0]))[ok]-skull;at=at@fh
                turn_=np.arctan2(at[:,0],-at[:,2]-.02)/(2*np.pi)+.005*np.sin(at[:,1]*23+at[:,0]*40)+.003*np.sin(at[:,1]*61-at[:,0]*70);rise=(turn_[:,None]*[1900,800,260]+[0,900,2100]).astype(int)%4096
                k=1+np.clip(strand[[0,1,2],rise]@[.13,.11,.09],-.34,.34);m_=px_.mean(1)/max(lock.mean(),1);flat_=np.where(m_>0,np.maximum(m_,.02)**-.45,1);hw=np.clip(fur[F[face]].mean()*1.2,0,1)*(near_(px_)<.8*((lab(px_)-lab(face_))**2*[.5,1,1]).sum(-1))
                # the lamps above bleach the crown past any likeness to hair: there the place decides, and the hue keeps a ribbon out
                hue=(((px_/(px_.mean(1,keepdims=True)+12)-lock/(lock.mean()+12)))**2).sum(1)<.35**2;top=np.clip(np.maximum((at[:,1]-np.interp(at[:,2],[0,.06],[.045,.1]))/.03,(.0-at[:,2])/.03),0,1)*hue*(fur[F[face]].mean()>.3)
                hw=np.maximum(hw,top);flat_=np.where(m_>1,m_**-(.45+.4*hw),flat_);k=1+(k-1)*(1+.5*top)*np.clip((np.hypot(at[:,0],at[:,2]+.02)-.012)/.05,0,1)  # threads meet at the crown and would draw a star there
                px_=px_*(1+hw*(np.clip(flat_,.2,1.7)*k-1))[:,None];px_=px_*(1-.5*top[:,None])+.5*top[:,None]*lock*(px_.mean(1,keepdims=True)/max(lock.mean(),1))
            fork=fork_v[F[face]].mean()
            if fork>0:px_=px_*(1-fork)+fork*denim*(1+.25*np.clip(px_.mean(1,keepdims=True)/denim.mean()-1,-.4,.2))
            if fist.any() and 'gloves' not in looks:  # a palm flushed by the scanner's lamps against the face
                raw=np.clip(px_[:,0]-px_[:,1]-1.1*(skin_[0]-skin_[1]),0,None)*(fist&(px_[:,0]>px_[:,2]*1.15));px_=px_+raw[:,None]*[-.6,.3,.3]
                # the scanner saw a closed fist: the shade inside it is red and would look like blood on an open palm
                lit=px_.mean(1)/hand_.mean();redder=px_[:,0]/(px_[:,1]+4)/(hand_[0]/(hand_[1]+4))-1;shade=np.maximum(np.clip((.9-lit)/.35,0,1),np.clip((redder-.05)/.1,0,1))*(fist&(redder>-.1)&(px_[:,0]>px_[:,2]*1.1))
                px_=px_+(.92*shade)[:,None]*(hand_*(.55+.42*np.clip(lit,0,1.05))[:,None]-px_)
            if 'gloves' in looks:px_=np.where(fist[:,None],px_.mean(1,keepdims=True)*.2+np.array([20.,20,22]),px_)
            if 'black' in looks:px_=np.where(((leg|foot)&(px_.max(1)>np.median(denim)+30))[:,None],denim,px_)
            if 'boots' in looks:foot=foot|leg&low_[face]&(((lab(px_)-lab(skin_))**2*[.2,1,1]).sum(1)<((lab(px_)-lab(denim))**2*[.2,1,1]).sum(1)*.7)  # no bare ankle in the snow
            if 'boots' in looks:px_=np.where(foot[:,None],px_.mean(1,keepdims=True)*.3+np.array([16.,14,13]),px_)
            if (sole[F[face]]<.014).all() and facing_[face,1]<-.5:px_=px_*.15+np.array([34.,32,30])  # stage paint on the sole
            if hood_[face]:  # the hair that hung into the hood coloured it, and no dye may stop at the edge of a stain
                worn=px_.mean(1,keepdims=True)/max(cloth.mean(),1);px_=cloth*np.clip(worn,.3,1.5)
            if coat and wrist[face]:  # the other hand left its colour where it touched the coat
                bare=(px_[:,0]>px_[:,2]*1.5)&(((lab(px_)-lab(skin_))**2).sum(1)<((lab(px_)-lab(cloth))**2).sum(1)*.8);stain[iy[ok][bare],ix[ok][bare]]=True
            if hat_[face]:tag=60.
            elif scarf_[face]:tag=255.
            elif 'trousers' in looks and (leg_[face] or foot_[face]):
                near=(((lab(px_)[:,None]-marks[:3])**2).sum(2)).argmin(1);near=np.where((near==0)&(below_[face] if 'short' in looks else 'long' not in looks and deep_[face]),1,near);tag=np.where(foot,255.,np.where(near==1,150.,np.where((near==0)&(coat or dye)&~foot_[face],60.,255.)))
            elif grey and (fh_[face] or nape_[face]):
                # by the pixel: how far inside the hair it lies, how much it looks like hair, and a strand more or less
                tri=V[uq[orig]];spot=((tri[0]+np.outer(l1[ins],tri[1]-tri[0])+np.outer(l2[ins],tri[2]-tri[0]))[ok]-P['ear'])@fh;y_,z_=spot[:,1],spot[:,2]
                front=np.interp(z_,[.005,.03,.055],[-.005,.03,.082]);behind=np.where((z_<np.interp(y_,[-.05,0],[-.045,-.005]))&(y_>-.12),.02,-.02)
                inside=np.maximum(np.clip((y_-front)/.012,-1,1),behind/.02)
                away=((lab(px_)[:,None]-np.r_[locks,[lab(cloth)]])**2*[.35,1,1]).sum(2);edge=away[:,0]/(away[:,1]+1e-6)/np.interp(z_,[.05,.085],[1.5,.7])
                edge=np.where((y_>.095)&(z_<.01),edge*.15,edge)
                turn_=np.arctan2(spot[:,0],-z_-.02)/(2*np.pi);comb=strand[1,(turn_*700).astype(int)%4096]
                tag=60+195*np.clip((edge-.6+.1*comb)/.8+np.clip(.35-inside,0,2),0,1)
                if nape_[face]:tag=np.where((y_<-.03)&(away[:,2]<away[:,0]),255.,tag)
                if lone_[face]:tag=255.
            elif hood_[face]:tag=60.
            elif coat and not fd[face] and (sleeve_[face] or 'short' in looks and not fh_[face] and not low_[face] and not leg_[face]):tag=60.  # no shade or light on a sleeve makes it anything else
            elif coat and not fh_[face] and not low_[face] and not fd[face]:
                tag=np.where((((lab(px_)[:,None]-marks)**2).sum(2)).argmin(1)==0,60.,255.)
            elif dye and below_[face]:tag=255.  # worn jeans pale to the grey of a shirt
            elif dye and not fh_[face] and not low_[face] and not fd[face]:
                away=((lab(px_)[:,None]-marks)**2).sum(2);tag=np.where(away.argmin(1)==0,60.,255.) if not trunk_[face] else np.where(away[:,2]<away[:,0]*.4,255.,60.)
            if dye and not grey and trunk_[face] and not hat_[face]:tag=np.where((near_(px_)<40**2)&(near_(px_)<((lab(px_)-marks[0])**2*[.5,1,1]).sum(1)),255.,tag)
            if fur[F[face]].max()>.3 and not grey and not hat_.any():tag=255.
            # hair that keeps its colour has a tag of its own: the game frays its outline
            if not grey and not hat_[face] and not hood_[face] and not scarf_[face] and fur[F[face]].max()>.3:tag=np.where(hw>.5,235.,tag)
            if coat:tag=np.where((fist if 'gloves' in looks else False)|(foot if 'boots' in looks else False),255.,np.where(fd[face]&~fist,60.,tag) if 'gloves' in looks else tag)
            img[iy[ok],ix[ok]]=px_;cut[iy[ok],ix[ok]]=tag;cov[iy[core],ix[core]]=True
        vs.append(uq[vm]);uvs.append(px/big);fs.append(idx+base);base+=len(vm)
    # spill the colour over the gaps so that small mip levels stay clean
    stain=ndimage.binary_dilation(ndimage.binary_opening(stain,iterations=1),iterations=5)&cov;filled=img.any(2)&~stain;ii=ndimage.distance_transform_edt(~filled,return_distances=False,return_indices=True);img=img[ii[0],ii[1]];cut=cut[ii[0],ii[1]]
    # black cloth still returns some light: the scanner's blacks are deeper than any dye
    img+=24*np.exp(-img.mean(2,keepdims=True)/24)
    cut=ndimage.gaussian_filter(ndimage.median_filter(cut,9),1.5);img=img.reshape(size,2,size,2,3).mean((1,3));cut=cut.reshape(size,2,size,2).mean((1,3));vs=np.concatenate(vs);uv=np.concatenate(uvs);f=np.concatenate(fs)
    Image.fromarray(np.clip(np.dstack([img,cut]),0,255).astype(np.uint8)).save(f'{out}/{i}.png')
    jj=np.zeros((len(vs),4),int);ww=np.zeros((len(vs),4))
    o4=np.argsort(-WJ[vs],1)[:,:4];ww=np.take_along_axis(WJ[vs],o4,1);jj=np.array([IDX[k] for k in joints])[o4];jj[ww==0]=0
    lin=lambda p:np.where((p/255)<=.04045,p/255/12.92,((p/255+.055)/1.055)**2.4).round(3).tolist()
    json.dump(dict(name=i,looks=dict(shirt=lin(cloth),legs=lin(denim),hair=lin(crown),hat=bool(hat_.any())),position=X[vs].round(5).ravel().tolist(),normal=NN[vs].round(4).ravel().tolist(),uv=uv.round(6).ravel().tolist(),joint=jj.ravel().tolist(),weight=ww.round(4).ravel().tolist(),index=f.ravel().tolist()),open(f'{out}/{i}.json','w'))
    print(i,'v',len(vs),'t',len(f),'scale',round(scale,3),'trunk',round(trunk,3),'y',X[:,1].min().round(3),X[:,1].max().round(3),'texels/m',round(lo),flush=True)
if __name__=='__main__':
    root,jf,_,out,*ids=sys.argv[1:];J=json.load(open(jf))
    for i in ids:
        i,*looks=i.split('+');run(root,J,out,i,looks)
