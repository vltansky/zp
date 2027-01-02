"""Retargets the public-domain motions of Gameplay Football to the footballer's skeleton."""
import json,sys
import numpy as np
root,out=sys.argv[1:3]
A=root+'/football/third_party/gfootball_engine/data/media/animations/'
rig=json.load(open(out+'/rig.json'));names=rig['names'];J={k:np.array(v) for k,v in rig['joints'].items()}
def read(f):
    K={};C=None
    for l in open(A+f+'.anim'):
        s=l.strip().split(',')
        if s[0]=='extension':C=(int(s[2]),[float(x) for x in s[3:6]]);continue
        if len(s)<6:continue
        n=3 if s[0]=='player' else 4;v=np.array([float(x) for x in s[1:]]).reshape(-1,n+1)
        K[s[0]]=(v[:,0],v[:,1:])
    return K,C
def nlerp(a,b,t):
    if a@b<0:b=-b
    o=np.arccos(np.clip(a@b,-1,1))
    if o<1e-4:return a
    return(np.sin((1-t)*o)*a+np.sin(t*o)*b)/np.sin(o)
def at(k,t):
    """Smooth through the keys: Catmull-Rom on the values, signs aligned."""
    T,V=k;V=V.copy()
    if V.shape[1]==4:
        for i in range(1,len(V)):
            if V[i]@V[i-1]<0:V[i]*=-1
    i=int(np.clip(np.searchsorted(T,t,'right')-1,0,len(T)-2)) if len(T)>1 else 0
    if len(T)==1:return V[0]
    h=T[i+1]-T[i];u=(t-T[i])/h
    d=lambda j:(V[min(j+1,len(V)-1)]-V[max(j-1,0)])/(T[min(j+1,len(V)-1)]-T[max(j-1,0)])*h
    r=(2*u**3-3*u*u+1)*V[i]+(u**3-2*u*u+u)*d(i)+(-2*u**3+3*u*u)*V[i+1]+(u**3-u*u)*d(i+1)
    return r/np.linalg.norm(r) if V.shape[1]==4 else r
def mirror(K):
    R={}
    for n,(T,V) in K.items():
        m=n.replace('left','#').replace('right','left').replace('#','right')
        R[m]=(T,V*(np.array([-1,1,1]) if V.shape[1]==3 else np.array([1,-1,-1,1])))
    return R
def mat(q):
    x,y,z,w=q/np.linalg.norm(q)
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
G=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)  # their z up, -y ahead -> our y up, z ahead
unit=lambda v:v/np.linalg.norm(v)
def swing(a,b):
    a,b=unit(a),unit(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
def half(q):return unit(unit(q)*np.sign(q[3] or 1)+np.array([0,0,0,1.]))
down=np.array([0,-1,0])
# From our modelled stance to theirs, where every limb hangs straight down.
rest={}
for s in'lr':
    rest['upperarm_'+s]=swing(J['lowerarm_'+s]-J['upperarm_'+s],down)
    rest['lowerarm_'+s]=swing(J['hand_'+s]-J['lowerarm_'+s],down)
    rest['hand_'+s]=rest['lowerarm_'+s]
    rest['thigh_'+s]=swing((J['calf_'+s]-J['thigh_'+s])*[1,1,1],down);rest['calf_'+s]=swing(J['foot_'+s]-J['calf_'+s],down)
leg=np.linalg.norm(J['calf_l']-J['thigh_l'])+np.linalg.norm(J['foot_l']-J['calf_l']);size=leg/.86
def pose(K,t,travel=(0,0)):
    """Bone matrices: rest space to the body's own space, feet at y=0."""
    g=lambda n:at(K[n],t) if n in K else np.array([0,0,0,1.])
    R={};M={};place={}
    c=lambda q:G@mat(q)@G.T
    root_=at(K['player'],t);P=np.array([root_[0]-travel[0],root_[1]-travel[1],root_[2]])
    R['pelvis']=c(g('body'));h=half(g('middle'));R['waist']=R['pelvis']@c(h);R['chest']=R['waist']@c(h)
    h=half(g('neck'));R['neck']=R['chest']@c(h);R['head']=R['neck']@c(h)
    for s,n in(('l','left'),('r','right')):
        q=g(n+'_shoulder');u=R['chest']@c(q);R['upperarm_'+s]=u@rest['upperarm_'+s]
        # The shoulder rises and comes forward with the arm.
        aim=u@down;home=R['chest']@unit(J['lowerarm_'+s]-J['upperarm_'+s]);a=unit(J['upperarm_'+s]-J['clavicle_'+s]);w_=R['chest']@a
        up=R['chest'].T@aim;lift=np.clip(up[1]+.35,0,1.35)*.3;fwd=np.clip(up[2],-1,1)*.16;sg=1 if s=='l' else -1
        cz,sz=np.cos(lift*sg),np.sin(lift*sg);cy,sy=np.cos(-fwd*sg),np.sin(-fwd*sg)
        R['clavicle_'+s]=R['chest']@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
        e=u@c(g(n+'_elbow'));R['lowerarm_'+s]=e@rest['lowerarm_'+s];R['hand_'+s]=R['lowerarm_'+s]
        t_=R['pelvis']@c(g(n+'_thigh'));R['thigh_'+s]=t_@rest['thigh_'+s];k=t_@c(g(n+'_knee'));R['calf_'+s]=k@rest['calf_'+s];R['foot_'+s]=k@c(g(n+'_ankle'))
    place['pelvis']=J['pelvis']+(G@P)*size
    parent={'waist':'pelvis','chest':'waist','neck':'chest','head':'neck'}
    for s in'lr':parent|={'clavicle_'+s:'chest','upperarm_'+s:'clavicle_'+s,'lowerarm_'+s:'upperarm_'+s,'hand_'+s:'lowerarm_'+s,'thigh_'+s:'pelvis','calf_'+s:'thigh_'+s,'foot_'+s:'calf_'+s}
    for n in names:
        if n!='pelvis':p=parent[n];place[n]=place[p]+R[p]@(J[n]-J[p])
        m=np.eye(4);m[:3,:3]=R[n];m[:3,3]=place[n]-R[n]@J[n];M[n]=m
    return np.stack([M[n] for n in names])
fig=np.load(out+'/figure.npz');foot=np.isin(fig['part'],[4]);FP=np.c_[fig['P'][foot],np.ones(foot.sum())];FJ=fig['J'][foot];FW=fig['W'][foot]
def lowest(M):return float(np.einsum('vj,vjk->v',FW,np.einsum('vjab,vb->vja',M[FJ],FP)[:,:,1:2][:,:,0:1]).min())
def quat(axis,a):
    v=np.array(axis,float);return np.r_[v/np.linalg.norm(v)*np.sin(a/2),np.cos(a/2)]
def times(a,b):
    return np.r_[a[3]*b[:3]+b[3]*a[:3]+np.cross(a[:3],b[:3]),a[3]*b[3]-a[:3]@b[:3]]
still={n:(np.array([0.]),np.array([at(k,0)])) for n,k in read('movement/idle/000_idlelevel1')[0].items()}
def frame(k,t,amount=1,arms=None):
    """One moment in place: softened towards standing, with other arms if given."""
    p=at(k['player'],t);F={}
    for n in k:
        v=at(k[n],t)
        if n=='player':v=np.array([0,0,v[2]*amount+still[n][1][0][2]*(1-amount)])
        elif amount<1:v=nlerp(still[n][1][0],v,amount)
        if arms and n in arms:v=arms[n]
        F[n]=(np.array([0.]),np.array([v]))
    return F
def stand(M,firm=False):
    """Nobody sinks into the grass; who walks or stands does not hover either."""
    d=lowest(M)
    if firm or d<0:M=M.copy();M[:,1,3]-=d
    return M
frames=16
def stride(f,amount=1,arms=lambda p:None,firm=False):
    """One step and its mirror image make the cycle."""
    K,_=read(f);N=mirror(K);T=K['player'][0][-1];r=[]
    for i in range(frames+1):
        p=(i%frames)/frames*2;k,t=(K,p) if p<1 else(N,p-1);r.append(stand(pose(frame(k,t*T,amount,arms(p*np.pi)),0),firm))
    d=K['player'][1];return np.stack(r),float(np.linalg.norm(d[-1,:2]-d[0,:2])*2*size*amount)
def once(f,a,b,mir=False):
    K=read(f)[0];K=mirror(K) if mir else K
    return np.stack([stand(pose(frame(K,a+(b-a)*i/frames),0)) for i in range(frames+1)])
def up(p):
    s=.12*np.sin(p*2);return {'left_shoulder':times(quat([0,1,0],.32+s),quat([1,0,0],-2.75)),'right_shoulder':times(quat([0,1,0],-.32+s),quat([1,0,0],-2.75)),'left_elbow':quat([1,0,0],-.35),'right_elbow':quat([1,0,0],-.35)}
def clap(p):
    o=.5+.5*np.cos(p*2);y=.02+.25*o
    return {'left_shoulder':times(quat([0,0,1],-y),quat([1,0,0],-.75)),'right_shoulder':times(quat([0,0,1],y),quat([1,0,0],-.75)),'left_elbow':quat([1,0,0],-1.05),'right_elbow':quat([1,0,0],-1.05)}
run='movement/sprint/000_idlelevel1'
def breathe():
    K=read('movement/idle/000_idlelevel1')[0];T=K['player'][0][-1];return np.stack([stand(pose(frame(K,(i%frames)/frames*T),0),True) for i in range(frames+1)])
def applaud():return np.stack([stand(pose(frame(still,0,1,clap(i/frames*2*np.pi)),0),True) for i in range(frames+1)])
if __name__=='__main__':
    walk,a=stride(run,.42,firm=True);jog,b=stride(run,.72);full,c_=stride(run)
    clips={'idle':breathe(),'walk':walk,'jog':jog,'run':full,
        'kick':once('shot/sprint/010_short_bit_longer',10,56),'pass':once('pass/walk/000',14,50),'slide':once('sliding/sprint/000',8,60),
        'diveRight':once('deflect/idle/090_midheight_deflect_far',6,76),'diveLeft':once('deflect/idle/090_midheight_deflect_far',6,76,True),
        'trip':once('trip/trip_t2/dribble/000_accel',0,59),'celebrate':stride(run,.72,up)[0],'clap':applaud()}
    print('cycles, m',round(a,2),round(b,2),round(c_,2))
    json.dump({'cycles':[a,b,c_],'contact':{'kick':(24-10)/46,'pass':(27-14)/36},'clips':{k:[[round(float(x),5) for x in m.transpose(0,2,1).ravel()] for m in v] for k,v in clips.items()}},open(out+'/moves.json','w'))
