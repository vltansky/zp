"""Gives the photogrammetry people of HSRD-100 the skeleton of Sam.

Run by data/scan_people.mjs, which also packs the result. Needs numpy, scipy,
pillow, trimesh, embreex and xatlas.
usage: scan_people.py <scans> <joints.json> <ease.json> <out> id[~head][+shirt|+coat|+hair]...
A scan stands as it stood in the scanner. Joints come from data/scan_joints.py,
weights from heat diffusion, and the bind pose is the exact inverse of the
blend the game applies, so a person standing at ease looks like the scan.
"""
import sys,json,struct,glob,numpy as np,xatlas
from PIL import Image
from scipy import sparse,ndimage
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components
import trimesh
Image.MAX_IMAGE_PIXELS=None
from pathlib import Path
SAM=Path(__file__).resolve().parent.parent/'assets/sam-pedestrian.glb'
b=open(SAM,'rb').read();n=struct.unpack('<I',b[12:16])[0];g=json.loads(b[20:20+n]);B=b[28+n:]
sk=g['skins'][0];ac=g['accessors'][sk['inverseBindMatrices']];bv=g['bufferViews'][ac['bufferView']]
ib=np.frombuffer(B,np.float32,ac['count']*16,bv.get('byteOffset',0)+ac.get('byteOffset',0)).reshape(-1,4,4).transpose(0,2,1).astype(float)
names=[g['nodes'][j]['name'] for j in sk['joints']];S={k:np.linalg.inv(m)[:3,3] for k,m in zip(names,ib)};IDX={k:i for i,k in enumerate(names)}
G={k:np.array(m).reshape(4,4).T for k,m in json.load(open(sys.argv[3])).items()}  # Sam standing at ease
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
def rehead(root,J,coat,face):
    """A man on the telephone cannot walk: his jacket is made whole from the half
    with the hanging arm, and gets the head of the same or another scan."""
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
    V=list(V);VT=list(VT);side=[(v-m)@n for v in V];NF=[];NT=[];cutv={}
    for f,t in zip(F,FT):
        poly=[]
        for a in range(3):
            b=(a+1)%3;x,y=f[a],f[b];sx,sy=side[x],side[y]
            if sx>=0:poly.append((x,t[a]))
            if (sx>=0)!=(sy>=0):
                k=(min(x,y),max(x,y))
                if k not in cutv:
                    u=side[k[0]]/(side[k[0]]-side[k[1]]);w=V[k[0]]+(V[k[1]]-V[k[0]])*u;cutv[k]=len(V);V.append(w-((w-m)@n)*n);side.append(0.)
                u=sx/(sx-sy);VT.append(VT[t[a]]+(VT[t[b]]-VT[t[a]])*u);poly.append((cutv[k],len(VT)-1))
        for a in range(1,len(poly)-1):
            tri=[poly[0],poly[a],poly[a+1]];NF.append([x[0] for x in tri]);NT.append([x[1] for x in tri])
    V=np.array(V);VT=np.array(VT);F=np.array(NF);FT=np.array(NT);side=np.array(side);nv=len(V)
    twin=np.where(np.abs(side)<1e-9,np.arange(nv),np.arange(nv)+nv);V=np.r_[V,V-2*side[:,None]*n];F=np.r_[F,twin[F][:,::-1]];FT=np.r_[FT,FT[:,::-1]]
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
    hv=(hv-he)@turn.T+at;h=(h-he)@turn.T+at;j[:11]=h[:11]
    # a dark collar of a pullover closes the gap between the neck and the jacket
    rings=[(.067,-.085),(.069,-.11),(.066,-.135),(.055,-.165)];k_=32;a=np.arange(k_)*2*np.pi/k_
    tube=np.concatenate([np.stack([np.sin(a)*r*.95,np.full(k_,y)+.012*np.cos(a)*(l==0)*-1,np.cos(a)*r+.012-(.004*l)],1) for l,(r,y) in enumerate(rings)])@B0.T+at
    tf=np.array([t for l in range(len(rings)-1) for x in range(k_) for t in((l*k_+x,(l+1)*k_+x,(l+1)*k_+(x+1)%k_),(l*k_+x,(l+1)*k_+(x+1)%k_,l*k_+(x+1)%k_))])
    dark=np.argmin(colour(p,VT,FT).sum(1)+1e3*(np.abs(V[F].mean(1)[:,1]-ms[1])>.12));VT=np.r_[VT,VT[FT[dark]].mean(0,keepdims=True)]
    F=np.r_[F,tf+len(V)];FT=np.r_[FT,np.full_like(tf,len(VT)-1)];V=np.r_[V,tube]
    # both pictures side by side
    H=max(p.shape[0],hp.shape[0]);tex=np.zeros((H,p.shape[1]+hp.shape[1],3),np.uint8);tex[H-p.shape[0]:,:p.shape[1]]=p;tex[H-hp.shape[0]:,p.shape[1]:]=hp;w=tex.shape[1]
    VT=VT*[p.shape[1]/w,p.shape[0]/H];ht=ht*[hp.shape[1]/w,hp.shape[0]/H]+[p.shape[1]/w,0]
    return np.r_[V,hv],np.r_[VT,ht],np.r_[F,hf+len(V)],np.r_[FT,hft+len(VT)],tex,j
def run(root,J,out,i,looks,size=1024):
    if '~' in i:V,VT,F,FT,src,j=rehead(root,J,*i.split('~'))
    else:V,VT,F,FT,src=load(root,i);j=np.array(J[i])
    # stage plates and crumbs
    N=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    low=V[:,1].min();keep=~((V[F][:,:,1].max(1)<low+.02)&(N[:,1]>.8))
    F,FT=F[keep],FT[keep]
    _,lab=connected_components(sparse.coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(len(V),len(V))),directed=False)
    big=np.bincount(lab[F[:,0]]);keep=big[lab[F[:,0]]]>150;F,FT=F[keep],FT[keep]
    used,inv=np.unique(F,return_inverse=True);V=V[used];F=inv.reshape(-1,3)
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
        hd=(P[f'index_{s}']+P[f'pinky_{s}'])/2-P[H];ease(H,rot_a:=spin(rc@(P[H]-P[L]),I[H]-I[L])@rc,I[H]+drop)
        P['ball_'+s]=P[O]+(P[f'toe_{s}']-P[O])*.62
        segs+=[('clavicle_'+s,P['clavicle_'+s],P[U]+(P['clavicle_'+s]-P[U])*.35),(U,P[U],P[L]),(L,P[L],P[H]),(H,P[H],P[H]+hd*1.6),(T,P[T],P[C]),(C,P[C],P[O]),(O,P[O],P['ball_'+s]),('ball_'+s,P['ball_'+s],P[f'toe_{s}'])]
    # heat weights with visibility (Baran and Popovic 2007)
    m=trimesh.Trimesh(V,F,process=False);VN=np.array(m.vertex_normals);D=np.zeros((len(V),len(segs)));Q=np.zeros((len(V),len(segs),3))
    for k,(_,x,y) in enumerate(segs):
        d=y-x;t=np.clip(((V-x)@d)/(d@d),0,1);Q[:,k]=x+t[:,None]*d;D[:,k]=np.linalg.norm(V-Q[:,k],axis=1)
    order=np.argsort(D,1)[:,:5];ray=m.ray;vis=np.zeros_like(D,bool)
    for r in range(5):
        k=order[:,r];q=Q[np.arange(len(V)),k];o=V-VN*.004;d=q-o;L=np.linalg.norm(d,axis=1)
        loc,ir,_=ray.intersects_location(o,d,multiple_hits=False);hit=np.full(len(V),np.inf);hit[ir]=np.linalg.norm(loc-o[ir],axis=1);vis[np.arange(len(V)),k]=hit>L*.97
    DV=np.where(vis,D,D*3+.05);near=DV.argmin(1);dmin=DV.min(1)
    e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];opp=np.r_[F[:,2],F[:,0],F[:,1]]
    u=V[e[:,0]]-V[opp];w=V[e[:,1]]-V[opp];cot=np.clip((u*w).sum(1)/(np.linalg.norm(np.cross(u,w),axis=1)+1e-12),.05,8)/2
    L=sparse.coo_matrix((np.r_[cot,cot],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(len(V),)*2).tocsr();L=sparse.diags(np.asarray(L.sum(1)).ravel())-L
    area=np.zeros(len(V));np.add.at(area,F.ravel(),np.repeat(m.area_faces/3,3));H=area/np.maximum(dmin,.02)**2
    lu=splu((L+sparse.diags(H+1e-9)).tocsc());bones=sorted({s[0] for s in segs});W=np.zeros((len(V),len(bones)))
    for k,(bn,_,_) in enumerate(segs):W[:,bones.index(bn)]+=lu.solve(H*(near==k))
    W=np.clip(W,0,None);cut=np.sort(W,1)[:,-4][:,None];W[W<cut]=0;W[W<.02]=0;W/=W.sum(1,keepdims=True)
    plate=np.zeros(len(F),bool);sole=np.full(len(V),9.)
    # each foot keeps its shape and rests its sole on the ground
    for s in'lr':
        O='foot_'+s;yaw=lambda d:np.arctan2(d[0],d[2])
        own_=W[:,bones.index(O)]+W[:,bones.index('ball_'+s)]>.6;d=fp.T@(P[f'toe_{s}']-P[O]);t=yaw(I['ball_'+s]-I[O])-yaw(d);c0,s0=np.cos(t),np.sin(t)
        turn=np.array([[c0,0,s0],[0,1,0],[-s0,0,c0]])@fp.T;p=(V[own_]-P[O])@turn.T*scale;head=yaw(I['ball_'+s]-I[O]);ax=np.array([np.cos(head),0,-np.sin(head)]);fw_=np.array([np.sin(head),0,np.cos(head)]);best_=(-1,)
        for q in np.radians(np.arange(-60,61,1.5)):
            K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);Q_=np.eye(3)+np.sin(q)*K+(1-np.cos(q))*K@K;z=p@Q_.T;lo_=np.percentile(z[:,1],1.5);band=z[z[:,1]<lo_+.012]@fw_;ext=np.percentile(band,95)-np.percentile(band,5)
            if (z[:,1]-lo_).mean()<.09 and ext>best_[0]:best_=(ext,Q_,-lo_,q)
        _,Q_,h_,q=best_;gap=((V-P[O])@(Q_@turn).T*scale)[:,1]+h_;plate|=(own_&(gap<.014))[F].all(1);sole[own_]=np.minimum(sole[own_],gap[own_]);rot=Q_@turn;f_=np.clip(I[O][1]/h_,.8,1.15);at=I[O].copy();at[1]=h_*f_
        ease(O,rot,at,st(rot.T@np.array([0,1.,0]),f_));F4['ball_'+s]=np.linalg.inv(G['ball_'+s])@G[O]@F4[O]
    fn=m.face_normals;plate&=fn[:,1]>.55;plate|=(sole[F]<-.012).any(1);F,FT=F[~plate],FT[~plate]
    # back to the bind pose: the exact inverse of the blend that the game applies
    IM=np.stack([np.linalg.inv(F4[k]) for k in bones]);M=np.linalg.inv(np.einsum('vb,bij->vij',W,IM))
    X=np.einsum('vij,vj->vi',M[:,:3,:3],V)+M[:,:3,3]
    # the normal that the same blend turns back into the scanned one at ease
    GB=np.einsum('vb,bij->vij',W,np.stack([G[k][:3,:3] for k in bones]));A_=GB@M[:,:3,:3];nn=np.einsum('vji,vj->vi',np.linalg.inv(A_),VN);nn/=np.linalg.norm(nn,axis=1)[:,None]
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
    # what the game may dye: a plain shirt, and grey hair above the ears
    def tone(faces,q=None):
        c=VT[FT[faces]].mean(1);p=src[np.clip(((1-c[:,1])*sh).astype(int),0,sh-1),np.clip((c[:,0]*sw).astype(int),0,sw-1)]
        return p if q is None else np.median(p,0)
    share=lambda *k:sum(W[:,bones.index(x)] for x in k)[F].mean(1)
    lab=lambda p:np.stack([p.mean(-1)*.8,(p[...,0]-p[...,1])*2,(p[...,1]-p[...,2])*2],-1)
    trunk_=share('spine_02','spine_03','clavicle_l','clavicle_r')>.6;thigh_=share('thigh_l','thigh_r')>.8;low_=share('calf_l','calf_r','foot_l','foot_r','head','neck_01','ball_l','ball_r')>.5
    facing=(V[F].mean(1)-P['ear'])@fh;hairy=fh_&((facing[:,1]>np.where(facing[:,2]>.06,.085,.045))|((facing[:,2]<np.where(facing[:,1]<-.05,-.045,0.))&(facing[:,1]>-.12)))
    skin_=tone(np.where(fh_&(facing[:,2]>.07)&(np.abs(facing[:,1]+.02)<.03))[0],1);cloth=tone(np.where(trunk_)[0],1);denim=tone(np.where(thigh_)[0],1);marks=np.array([lab(cloth),lab(denim),lab(skin_)])
    crown=tone(np.where(fh_&(facing[:,1]>.03)&(facing[:,2]<0))[0],1);locks=np.array([lab(crown),lab(skin_)])
    dye='shirt' in looks;grey='hair' in looks;coat='coat' in looks
    if coat:  # a jacket is told by its sleeves, a scarf or long hair may cover the chest
        cloth=tone(np.where(share('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r')>.9)[0],1);marks=np.array([lab(cloth),lab(denim),lab(skin_),lab(skin_)*[.35,1,1],*([lab(crown)] if np.abs(lab(crown)-lab(cloth)).sum()>60 else [])])
    big=size*2;cut=np.full((big,big),255,np.float32);img=np.zeros((big,big,3),np.float32);cov=np.zeros((big,big),bool)
    vs=[];uvs=[];fs=[];base=0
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
            if grey and hairy[face]:
                away=((lab(px_)[:,None]-locks)**2*[.35,1,1]).sum(2);tag=np.where(away[:,0]<away[:,1]*(.45 if facing[face,2]>.075 else 1.2),60.,255.)
            elif coat and not fh_[face] and not low_[face] and not fd[face]:
                tag=np.where((((lab(px_)[:,None]-marks)**2).sum(2)).argmin(1)==0,60.,255.)
            elif dye and not fh_[face] and not low_[face] and not fd[face]:
                away=((lab(px_)[:,None]-marks)**2).sum(2);tag=np.where(away.argmin(1)==0,60.,255.) if not trunk_[face] else np.where(away[:,2]<away[:,0]*.4,255.,60.)
            img[iy[ok],ix[ok]]=px_;cut[iy[ok],ix[ok]]=tag;cov[iy[core],ix[core]]=True
        vs.append(uq[vm]);uvs.append(px/big);fs.append(idx+base);base+=len(vm)
    # spill the colour over the gaps so that small mip levels stay clean
    filled=img.any(2);ii=ndimage.distance_transform_edt(~filled,return_distances=False,return_indices=True);img=img[ii[0],ii[1]];cut=cut[ii[0],ii[1]]
    cut=ndimage.gaussian_filter(ndimage.median_filter(cut,9),1.5);img=img.reshape(size,2,size,2,3).mean((1,3));cut=cut.reshape(size,2,size,2).mean((1,3));vs=np.concatenate(vs);uv=np.concatenate(uvs);f=np.concatenate(fs)
    Image.fromarray(np.clip(np.dstack([img,cut]),0,255).astype(np.uint8)).save(f'{out}/{i}.png')
    jj=np.zeros((len(vs),4),int);ww=np.zeros((len(vs),4))
    o4=np.argsort(-W[vs],1)[:,:4];ww=np.take_along_axis(W[vs],o4,1);jj=np.array([IDX[k] for k in bones])[o4];jj[ww==0]=0
    lin=lambda p:np.where((p/255)<=.04045,p/255/12.92,((p/255+.055)/1.055)**2.4).round(3).tolist()
    json.dump(dict(name=i,looks=dict(shirt=lin(cloth),legs=lin(denim),hair=lin(crown)),position=X[vs].round(5).ravel().tolist(),normal=NN[vs].round(4).ravel().tolist(),uv=uv.round(6).ravel().tolist(),joint=jj.ravel().tolist(),weight=ww.round(4).ravel().tolist(),index=f.ravel().tolist()),open(f'{out}/{i}.json','w'))
    print(i,'v',len(vs),'t',len(f),'scale',round(scale,3),'trunk',round(trunk,3),'y',X[:,1].min().round(3),X[:,1].max().round(3),'texels/m',round(lo),flush=True)
if __name__=='__main__':
    root,jf,_,out,*ids=sys.argv[1:];J=json.load(open(jf))
    for i in ids:
        i,*looks=i.split('+');run(root,J,out,i,looks)
