"""The first half of data/footballer.mjs: see there for the sources and how to run it."""
import json,sys,os
import numpy as np
from PIL import Image,ImageFilter
root,out=sys.argv[1:3]
SYS=root+'/system/';TG=root+'/makehuman/makehuman/data/targets/'
def obj(path):
    V,VT,F,G,g=[],[],[],[],''
    for l in open(path,encoding='utf8',errors='ignore'):
        s=l.split()
        if not s:continue
        if s[0]=='v':V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':VT.append([float(x) for x in s[1:3]])
        elif s[0]=='g':g=' '.join(s[1:])
        elif s[0]=='f':
            c=[[int(y) if y else 0 for y in x.split('/')[:2]] for x in s[1:]]
            for k in range(1,len(c)-1):F.append([c[0],c[k],c[k+1]]);G.append(g)
    return np.array(V),np.array(VT),np.array(F)-1,np.array(G)
B,BT,BF,BG=obj(root+'/makehuman/makehuman/data/3dobjs/base.obj')
def target(name,w):
    for l in open(TG+name+'.target'):
        s=l.split()
        if len(s)==4 and s[0][0]!='#':B[int(s[0])]+=w*np.array([float(x) for x in s[1:]])
m='macrodetails/'
target(m+'caucasian-male-young',1)
for mus,wt,k in(('maxmuscle','averageweight',.5),('averagemuscle','averageweight',.3),('averagemuscle','minweight',.2)):
    target(f'{m}universal-male-young-{mus}-{wt}',k)
    target(f'{m}proportions/male-young-{mus}-{wt}-idealproportions',.7*k)
J={}
for g in set(BG):
    if g.startswith('joint-'):J[g[6:]]=B[np.unique(BF[BG==g][:,:,0])].mean(0)
W0=json.load(open(root+'/mpfb2/src/mpfb/data/rigs/standard/weights.game_engine.json'))['weights']
names=['pelvis','waist','chest','neck','head']+[f'{b}_{s}' for s in'lr' for b in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]
share={'pelvis':{'pelvis':1},'Root':{'pelvis':1},'spine_01':{'waist':1},'spine_02':{'waist':.4,'chest':.6},'spine_03':{'chest':1},'neck_01':{'neck':1},'head':{'head':1}}
for s in'lr':
    for b in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot'):share[b+'_'+s]={b+'_'+s:1}
    share['ball_'+s]={'foot_'+s:1}
    for f in('index','middle','ring','pinky','thumb'):
        for k in'123':share[f'{f}_0{k}_{s}']={'hand_'+s:1}
W=np.zeros((len(B),len(names)))
for bone,l in W0.items():
    if not l:continue
    a=np.array(l);i=a[:,0].astype(int)
    for n,k in share[bone].items():W[i,names.index(n)]+=a[:,1]*k
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def turn(axis,a):
    x,y,z=axis/np.linalg.norm(axis);c,s=np.cos(a),np.sin(a);K=np.array([[0,-z,y],[z,0,-x],[-y,x,0]]);return np.eye(3)+s*K+(1-c)*K@K
# Hands at rest: the fingers curl, more at each joint, the little finger most.
unit=lambda v:v/np.linalg.norm(v)
for s in'lr':
    wr=J[s+'-hand'];across=unit(J[s+'-finger-2-1']-J[s+'-finger-5-1'])
    for fi,f in enumerate(('thumb','index','middle','ring','pinky')):
        js=[J.get(f'{s}-finger-{fi+1}-{k}') for k in(1,2,3,4)]
        d=unit(js[3]-js[0]);palm=unit(np.cross(across,unit(J[s+'-finger-3-1']-wr)))
        if palm[1]>0:palm=-palm
        ax=np.cross(d,palm)
        angle=np.radians([[8,10,10],[18,26,16],[24,30,18],[28,34,20],[32,36,20]][fi])
        M=[np.eye(3)]*3;T=[np.zeros(3)]*3;R=np.eye(3);t=np.zeros(3)
        for k in range(3):
            r=turn(ax,angle[k]);p=js[k];R2=R@r;t=R@(p-r@p)+t;R=R2;M[k]=R.copy();T[k]=t.copy()
        w=np.zeros((len(B),3))
        for k in range(3):
            a=np.array(W0[f'{f}_0{k+1}_{s}']);w[a[:,0].astype(int),k]=a[:,1]
        d_=sum(w[:,k:k+1]*(B@M[k].T+T[k]-B) for k in range(3));B+=d_
S=.1;ground=None
def clothes(folder,name):
    A=[];sc={}
    mode=False
    for l in open(SYS+f'{folder}/{name}.mhclo',encoding='utf8'):
        s=l.split()
        if not s or s[0][0]=='#':continue
        if s[0] in('x_scale','y_scale','z_scale'):sc[s[0][0]]=(int(s[1]),int(s[2]),float(s[3]))
        elif s[0]=='verts':mode=True
        elif s[0]=='delete_verts':break
        elif mode and(s[0][0].isdigit()):
            if len(s)>=9:A.append([int(s[0]),int(s[1]),int(s[2])]+[float(x) for x in s[3:9]])
            elif len(s)==1:A.append([int(s[0])]*3+[1,0,0,0,0,0])

    A=np.array(A);i=A[:,:3].astype(int);b=A[:,3:6]
    k=np.array([abs(B[sc[c][0],q]-B[sc[c][1],q])/sc[c][2] for q,c in enumerate('xyz')]) if len(sc)==3 else np.ones(3)
    V=(B[i]*b[...,None]).sum(1)+A[:,6:9]*k
    w=(W[i]*b[...,None]).sum(1).clip(0);w/=w.sum(1,keepdims=True)
    _,VT,F,G=obj(SYS+f'{folder}/{name}.obj')
    return V,VT,F,w
parts=[]
skin,jersey,shorts,socks,boots,eyes,brow,hair=range(8)  # further haircuts follow
hairs=('short02','short01','short04')
def normals(V,F):
    n=np.zeros_like(V);f=F[:,:,0];c=np.cross(V[f[:,1]]-V[f[:,0]],V[f[:,2]]-V[f[:,0]])
    for k in range(3):np.add.at(n,f[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def add(V,VT,F,w,part,box):
    """box: where this texture sits on the sheet, in its 0..1 from the top left."""
    N=normals(V,F);u,inv=np.unique(F.reshape(-1,2),axis=0,return_inverse=True)
    uv=VT[u[:,1]];uv=np.stack([box[0]+uv[:,0]*box[2],box[1]+(1-uv[:,1])*box[3]],1)
    parts.append((V[u[:,0]]*S,N[u[:,0]],uv,w[u[:,0]],np.full(len(u),part),inv.reshape(-1,3)))
def clip(V,VT,F,w,height,above):
    """Cuts a surface straight at a height, or at any scalar given per vertex."""
    h=height(V)*(1 if above else -1)
    V,VT,w,h=list(V),list(VT),list(w),list(h);new={};res=[]
    def mid(a,b):
        key=tuple(sorted((tuple(a),tuple(b))))
        if key not in new:
            t=h[a[0]]/(h[a[0]]-h[b[0]]);V.append(V[a[0]]*(1-t)+V[b[0]]*t);VT.append(VT[a[1]]*(1-t)+VT[b[1]]*t);w.append(w[a[0]]*(1-t)+w[b[0]]*t);h.append(0.)
            new[key]=[len(V)-1,len(VT)-1]
        return new[key]
    for f in F.tolist():
        poly=[]
        for k in range(3):
            a,b=f[k],f[(k+1)%3]
            if h[a[0]]>=0:poly.append(a)
            if(h[a[0]]>0)!=(h[b[0]]>0) and h[a[0]]!=0 and h[b[0]]!=0:poly.append(mid(a,b))
        for k in range(1,len(poly)-1):res.append([poly[0],poly[k],poly[k+1]])
    return np.array(V),np.array(VT),np.array(res),np.array(w)
def components(F,n):
    p=np.arange(n)
    f=F[:,:,0]
    while True:
        q=p.copy();lo=p[f].min(1)
        for k in range(3):np.minimum.at(q,f[:,k],lo)
        q=q[q]
        if(q==p).all():return p
        p=q
smooth_=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smoothing(V,F,rounds,lam=.5,keep=None):
    e=np.unique(np.sort(np.concatenate([F[:,[0,1],0],F[:,[1,2],0],F[:,[2,0],0]]),1),axis=0);V=V.copy()
    deg=np.zeros(len(V));np.add.at(deg,e[:,0],1);np.add.at(deg,e[:,1],1)
    for _ in range(rounds):
        a=np.zeros_like(V);np.add.at(a,e[:,0],V[e[:,1]]);np.add.at(a,e[:,1],V[e[:,0]])
        d=a/np.maximum(deg,1)[:,None]-V
        V+=lam*d*(1 if keep is None else keep[:,None])
    return V
boxes={'skin':(0,0,.75,.75),'cloth':(.75,0,.25,.25),'boot':(.75,.25,.25,.25),'hair0':(.75,.5,.25,.25),'hair1':(.75,.75,.25,.25),'hair2':(.5,.75,.25,.25)}
eyebox=(.95,.12,.05,.05);browbox=(.95,.18,.05,.05)
# --- the shirt and the shorts, out of a T-shirt and jeans
V,VT,F,w=clothes('clothes/male_casualsuit06','male_casualsuit06')
comp=components(F,len(V));tops={c:V[comp==c][:,1].max() for c in np.unique(comp) if(comp==c).sum()>30}
print('pieces',{int(c):(int((comp==c).sum()),round(float(V[comp==c][:,1].min()),1),round(float(t),1)) for c,t in tops.items()})
knee=(J['l-knee']+J['r-knee'])/2;hip=(J['l-upper-leg']+J['r-upper-leg'])/2
neckline=max(tops.values());isShirt=np.isin(comp,[c for c,t in tops.items() if V[comp==c][:,1].mean()>hip[1]])
FS=F[isShirt[F[:,0,0]]];FJ=F[~isShirt[F[:,0,0]]]
n=normals(V,FS);X=V.copy()
chest=J['spine-2'][1] if 'spine-2' in J else hip[1]+3
low_=V[FS[:,:,0]][:,:,1].min()
# The rolled hem of a T-shirt is ironed out: a football shirt hangs straight.
X+=n*(.03+.07*smooth_(chest+1.5,hip[1],V[:,1]))[:,None]
X=smoothing(X,FS,14,.5,keep=smooth_(low_+1.3,low_+.5,V[:,1]))
# Sleeves stand off the arm like those of a loose shirt.
sleeve=w[:,[names.index('upperarm_'+s) for s in'lr']].sum(1);X+=n*(.05*smooth_(.5,1,sleeve))[:,None]
add(X,VT,FS,w,jersey,boxes['cloth'])
hem=knee[1]+.75
V2=V+normals(V,FJ)*.03
Vj,VTj,Fj,wj=clip(V2,VT,FJ,w,lambda p:p[:,1]-hem,True)
crotch=hip[1]-.9
Y=Vj.copy()
for s,sg in(('l',1),('r',-1)):
    side=Vj[:,0]*sg>0;a,b=J[s+'-upper-leg'],J[s+'-knee']
    t=np.clip((a[1]-Vj[:,1])/(a[1]-b[1]),0,1.2)[:,None];ax=a+(b-a)*t;d=Vj-ax;d[:,1]=0;r=np.linalg.norm(d,axis=1)
    drop=smooth_(crotch+.9,hem,Vj[:,1])
    ring=r.copy()
    for y in np.linspace(hem,crotch,24):
        q=side&(abs(Vj[:,1]-y)<.25)
        if q.any():ring[q]=.45*r[q]+.55*np.percentile(r[q],80)
    nr=r*(1-drop)+(np.maximum(ring,r)*1.2+.06)*drop
    Y[side]=(Vj+d/np.maximum(r,1e-6)[:,None]*(nr-r)[:,None])[side]
    inner=side&(Vj[:,1]<crotch+.3);Y[inner,0]=sg*np.maximum(Y[inner,0]*sg,.05)
Y=smoothing(Y,Fj,5,.5,keep=smooth_(hip[1]+.6,crotch,Vj[:,1])*(Vj[:,1]>hem+.01))
# Loose legs follow the thigh alone.
q=names.index
for s in'lr':
    c=wj[:,q('calf_'+s)].copy();wj[:,q('calf_'+s)]=0;wj[:,q('thigh_'+s)]+=c
add(Y,VTj,Fj,wj,shorts,boxes['cloth'])
# --- boots with their own piece of sock
V,VT,F,w=clothes('clothes/shoes06','shoes06')
ground=V[:,1].min()
cuff=(VT[F[:,:,1]][:,:,0].min(1)>.74)&(VT[F[:,:,1]][:,:,1].max(1)<.17)
add(V,VT,F[~cuff],w,boots,boxes['boot']);add(V,VT,F[cuff],w,socks,boxes['boot'])
# --- the body that shows
body=BF[BG=='body'];ank=(J['l-ankle'][1]+J['r-ankle'][1])/2
top=knee[1]-.62;low=ank+.35
N=normals(B,body)
calf=W[:,[q('calf_l'),q('calf_r'),q('foot_l'),q('foot_r')]].sum(1)
arm=W[:,[q(b+s) for b in('upperarm_','lowerarm_','hand_') for s in'lr']].sum(1)
# Distance along the arm from the shoulder, so the skin starts inside the sleeve.
along=np.maximum(*[((B-J[s+'-shoulder'])@unit(J[s+'-elbow']-J[s+'-shoulder'])) for s in'lr'])
neck=J['neck'][1]
leg=B[:,1]<hem+1.1
ok=((arm>.5)&(along>1.0))|((B[:,1]>neck-.75)&(arm<.5))|(leg&(B[:,1]>low)&(arm<.3))
f=body[ok[body[:,:,0]].all(1)]
inshin=B[:,1]<top
mid_=lambda p:p[:,1]-top
legface=(B[f[:,:,0]][:,:,1].max(1)<hem+1.2)&(arm[f[:,:,0]].max(1)<.5)
upper=f[~legface];L=f[legface]
a=clip(B,BT,L,W,mid_,True);add(a[0],a[1],a[2],a[3],skin,boxes['skin']);add(B,BT,upper,W,skin,boxes['skin'])
thick=.055+.05*smooth_(top-.5,top-.05,B[:,1])*(B[:,1]<top+.3)
a=clip(B+N*thick[:,None],BT,L,W,mid_,False);add(a[0],a[1],a[2],a[3],socks,boxes['skin'])
# --- eyes, brows, hair
V,VT,F,w=clothes('eyes/low-poly','low-poly');add(V,VT,F,w,eyes,eyebox)
V,VT,F,w=clothes('eyebrows/eyebrow001','eyebrow001');add(V+normals(V,F)*.012,VT,F,w,brow,browbox)
for k,h in enumerate(hairs):
    V,VT,F,w=clothes('hair/'+h,h);add(V,VT,F,w,hair+k,boxes['hair%d'%k])
P,NN,UV,WW,PT,FF=[],[],[],[],[],[];o=0
for p in parts:
    P.append(p[0]);NN.append(p[1]);UV.append(p[2]);WW.append(p[3]);PT.append(p[4]);FF.append(p[5]+o);o+=len(p[0])
P=np.concatenate(P);P[:,1]-=ground*S;WW=np.concatenate(WW);F=np.concatenate(FF)
order=np.argsort(-WW,1)[:,:4];ww=np.take_along_axis(WW,order,1);ww/=ww.sum(1,keepdims=True)
head={'pelvis':(J['l-upper-leg']+J['r-upper-leg'])/2+[0,.35,0]}
spine=lambda k:J[k]
head['waist']=J['pelvis'];head['chest']=J['spine-3'] if 'spine-3' in J else J['spine-2'];head['neck']=J['neck'];head['head']=J['head']
for s in'lr':
    head['clavicle_'+s]=J[s+'-clavicle'];head['upperarm_'+s]=J[s+'-shoulder'];head['lowerarm_'+s]=J[s+'-elbow'];head['hand_'+s]=J[s+'-hand']
    head['thigh_'+s]=J[s+'-upper-leg'];head['calf_'+s]=J[s+'-knee'];head['foot_'+s]=J[s+'-ankle']
joints={k:[round(float(x),5) for x in(v*S-[0,ground*S,0])] for k,v in head.items()}
joints['tip_l'],joints['tip_r']=[[float(x) for x in J[s+'-finger-3-4']*S-np.array([0,ground*S,0])] for s in'lr']
PART=np.concatenate(PT)
json.dump({k:np.round(v,5).ravel().tolist() for k,v in dict(P=P,N=np.concatenate(NN),UV=np.concatenate(UV),J=order,W=ww,part=PART,F=F).items()},open(out+'/figure.json','w'))
np.savez(out+'/figure.npz',P=P,N=np.concatenate(NN),UV=np.concatenate(UV),J=order,W=ww,part=np.concatenate(PT),F=F)
json.dump({'names':names,'joints':joints},open(out+'/rig.json','w'),indent=1)
print('verts',len(P),'tris',len(F),'height',P[:,1].max(),{int(k):int((np.concatenate(PT)[F[:,0]]==k).sum()) for k in range(10)})
# --- the sheet
size=(2048,2048);sheet=Image.new('RGBA',size,(128,128,128,255))
def put(im,box):
    b=(round(box[0]*size[0]),round(box[1]*size[1]),round(box[2]*size[0]),round(box[3]*size[1]));return im.resize((b[2],b[3]),Image.LANCZOS),(b[0],b[1])
im,at=put(Image.open(SYS+'skins/young_caucasian_male2/young_lightskinned_male_diffuse2.png').convert('RGBA'),boxes['skin']);sheet.paste(im,at)
c=SYS+'clothes/male_casualsuit06/male_casualsuit06_'
ao=np.asarray(Image.open(c+'ao.png').convert('L').resize((512,512),Image.LANCZOS)).astype(float)/255
nm=np.asarray(Image.open(c+'normal.png').convert('RGB').resize((512,512),Image.LANCZOS)).astype(float)/255*2-1
g=np.clip((.2+.8*ao)*(1+.75*nm[...,1]+.45*nm[...,0]),0,1.4)/1.4
sheet.paste(Image.fromarray((np.stack([g]*3+[np.ones_like(g)],-1)*255).astype('uint8')),(1536,0))
# Boots: only the relief of the photo; the maker's mark is painted over.
b=Image.open(SYS+'clothes/shoes06/shoes06_diffuse.png').convert('RGB')
patch=b.crop((430,740,540,830)).filter(ImageFilter.GaussianBlur(30));b.paste(patch,(430,740))
l=np.asarray(b.convert('L').resize((512,512),Image.LANCZOS)).astype(float)/255;l=np.clip(.35+l*.9,0,1)
sheet.paste(Image.fromarray((np.stack([l]*3+[np.ones_like(l)],-1)*255).astype('uint8')),(1536,512))
im,at=put(Image.open(SYS+'eyes/materials/brown_eye.png').convert('RGBA'),eyebox);sheet.paste(im,at)
im,at=put(Image.open(SYS+'eyebrows/eyebrow001/eyebrow001.png').convert('RGBA'),browbox);sheet.paste(im,at)
for k,h in enumerate(hairs):
    im,at=put(Image.open(next(SYS+f'hair/{h}/{x}' for x in os.listdir(SYS+'hair/'+h) if 'diffuse' in x)).convert('RGBA'),boxes['hair%d'%k]);sheet.paste(im,at)
sheet.save(out+'/sheet.png')
