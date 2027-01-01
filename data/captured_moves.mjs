// Puts recorded human motion on Sam's skeleton for src/gesturePose.ts.
//   node data/captured_moves.mjs <folder with 141_16.bvh and 90_31.bvh>
// Recordings: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, free
// for all uses. BVH conversion by B. Hahne. See assets/people-CREDITS.txt.
import {readFileSync,writeFileSync} from 'node:fs'
import {Matrix4,Quaternion as Q,Vector3 as V} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const folder=process.argv[2],fps=30
if(!folder)throw new Error('Give the folder with the BVH recordings')
const round=(v,n=4)=>+v.toFixed(n)

function bvh(name){
  const lines=readFileSync(`${folder}/${name}.bvh`,'utf8').split('\n').map(l=>l.trim().split(/\s+/))
  const joints=[],stack=[]
  let i=0
  for(;lines[i][0]!=='Frames:';i++){
    const [word,...rest]=lines[i]
    if(word==='ROOT'||word==='JOINT'||word==='End'){
      const parent=stack.at(-1),joint={name:word==='End'?parent.name+'End':rest[0],parent,channels:[]}
      joints.push(joint);stack.push(joint)
    }else if(word==='OFFSET')stack.at(-1).offset=new V(...rest.map(Number))
    else if(word==='CHANNELS')stack.at(-1).channels=rest.slice(1)
    else if(word==='}')stack.pop()
  }
  const frames=lines.slice(i+2).filter(l=>l.length>6).map(l=>l.map(Number)),rate=1/+lines[i+1][2]
  // Rotations at rest are identity, so a global rotation is the turn from the T-pose.
  const at=row=>{
    const pose=new Map()
    let k=0
    for(const {name,parent,offset,channels} of joints){
      const p=offset.clone(),q=new Q()
      for(const c of channels){
        const v=row[k++],axis=c[0].toLowerCase()
        if(c.endsWith('position')){if(!parent)p[axis]=v}
        else q.multiply(new Q().setFromAxisAngle(new V(+(axis==='x'),+(axis==='y'),+(axis==='z')),v*Math.PI/180))
      }
      const up=parent&&pose.get(parent.name)
      if(up){p.applyQuaternion(up.q).add(up.p);q.premultiply(up.q)}
      pose.set(name,{p,q})
    }
    return pose
  }
  const rest=new Map(joints.map(j=>[j.name,j]))
  const first=at(frames[1]),floor=Math.min(first.get('LeftToeBase').p.y,first.get('RightToeBase').p.y)
  return {rest,floor,at:t=>at(frames[Math.min(frames.length-1,Math.max(1,Math.round(t*rate)))])}
}

// Sam's rest pose, straight from the skin.
const file=readFileSync(new URL('../assets/sam-pedestrian.glb',import.meta.url)),end=20+file.readUInt32LE(12)
const json=JSON.parse(file.subarray(20,end).toString())
json.materials=json.materials.map(m=>({name:m.name}));file.fill(32,20,end);Buffer.from(JSON.stringify(json)).copy(file,20)
const {scene}=await new GLTFLoader().parseAsync(new Uint8Array(file).buffer,'')
scene.updateMatrixWorld(true)
const skins=[];scene.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)})
const bind=new Map()
for(const skin of skins)skin.skeleton.bones.forEach((b,i)=>{
  const q=new Q(),p=new V();new Matrix4().copy(skin.skeleton.boneInverses[i]).invert().premultiply(skin.bindMatrix).decompose(p,q,new V())
  bind.set(b.name,{p,q,bone:b})
})
// Heel and toe of each shoe, from its bone.
const sole=['foot_l','foot_r'].map(name=>{
  const {p}=bind.get(name),points=[]
  for(const skin of skins){
    const ids=new Set(skin.skeleton.bones.flatMap((b,i)=>b.name===name||b.name===name.replace('foot','ball')?[i]:[]))
    const {position,skinIndex,skinWeight}=skin.geometry.attributes
    for(let i=0;i<position.count;i++){
      let w=0;for(let k=0;k<4;k++)if(ids.has(skinIndex.getComponent(i,k)))w+=skinWeight.getComponent(i,k)
      if(w>.9)points.push(new V().fromBufferAttribute(position,i).applyMatrix4(skin.bindMatrix))
    }
  }
  const low=Math.min(...points.map(v=>v.y)),under=points.filter(v=>v.y<low+.012)
  const end=pick=>under.reduce((a,b)=>pick(b.z,a.z)?b:a)
  return [end((a,b)=>a<b),end((a,b)=>a>b)].map(v=>v.clone().sub(p))
})

// Sam's bone, the recorded joint, and the next joint of each for limbs: their
// rest directions differ. The trunk and the shoes are upright in both rests.
const trunk=[['pelvis','Hips'],['spine_01','LowerBack'],['spine_02','Spine'],['spine_03','Spine1'],['neck_01','Neck1'],['head','Head']]
const limbs=s=>{
  const side=s==='l'?'Left':'Right'
  return [['clavicle_'+s,side+'Shoulder','upperarm_'+s,side+'Arm'],['upperarm_'+s,side+'Arm','lowerarm_'+s,side+'ForeArm'],
    ['lowerarm_'+s,side+'ForeArm','hand_'+s,side+'Hand'],['hand_'+s,side+'Hand','middle_01_'+s,side+'HandIndex1'],
    ['thigh_'+s,side+'UpLeg','calf_'+s,side+'Leg'],['calf_'+s,side+'Leg','foot_'+s,side+'Foot'],['foot_'+s,side+'Foot']]
}
const map=[...trunk,...limbs('l'),...limbs('r')].map(([bone,joint,tip,next])=>({bone,joint,tip,next}))
const mirror=q=>new Q(q.x,-q.y,-q.z,q.w)
const other=name=>name.startsWith('Left')?'Right'+name.slice(4):name.startsWith('Right')?'Left'+name.slice(5):name

function retarget(take,{from,to,flip=false,stretch=1,still=false}){
  const count=Math.round((to-from)*stretch*fps)+1,frames=[]
  const align=new Map(map.map(({bone,tip,next})=>{
    if(!tip)return [bone,new Q()]
    const a=bind.get(tip).p.clone().sub(bind.get(bone).p).normalize()
    const b=take.rest.get(flip?other(next):next).offset.clone().normalize();if(flip)b.x*=-1
    return [bone,new Q().setFromUnitVectors(a,b)]
  }))
  const poses=Array.from({length:count},(_,i)=>take.at(from+i/fps/stretch)),facing=new V()
  // Turn the recording so the performer faces the same way as Sam.
  for(const pose of poses)facing.add(new V(0,0,1).applyQuaternion(pose.get('Hips').q).setY(0))
  if(flip)facing.x*=-1
  const home=new Q().setFromAxisAngle(new V(0,1,0),-Math.atan2(facing.x,facing.z))
  poses.forEach((pose,i)=>{
    const global=new Map(),turn=joint=>{const q=pose.get(flip?other(joint):joint).q;return flip?mirror(q):q.clone()}
    const base=still?turn('Hips').invert():home
    for(const {bone,joint} of map)global.set(bone,base.clone().multiply(turn(joint)).multiply(align.get(bone)).multiply(bind.get(bone).q))
    frames.push({t:from+i/fps/stretch,global,hip:pose.get('Hips').p.y-take.floor})
  })
  return frames
}
// Rotation of a bone in its parent's space.
function local(global,bone){
  const parent=bind.get(bone).bone.parent
  const world=global.get(parent.name)??bind.get(parent.name)?.q??parent.getWorldQuaternion(new Q())
  return world.clone().invert().multiply(global.get(bone))
}
// Recorded rotations jitter by a fraction of a degree at 120 fps: a light blur.
const smooth=frames=>frames.map((f,i)=>{
  const a=frames[Math.max(0,i-1)],b=frames[Math.min(frames.length-1,i+1)]
  return {...f,hip:f.hip*.5+(a.hip+b.hip)*.25,global:new Map([...f.global].map(([name,q])=>
    [name,q.clone().slerp(a.global.get(name).clone().slerp(b.global.get(name),.5),.5)]))}
})
function pack(bones,frames){
  const data=new Int16Array(frames.length*bones.length*4),before=bones.map(()=>new Q())
  let k=0
  for(const f of frames)bones.forEach((bone,j)=>{
    const q=(f.local??(f.local=new Map())).get(bone)??local(f.global,bone)
    if(before[j].dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w)
    before[j].copy(q)
    for(const v of q.normalize().toArray())data[k++]=Math.round(v*32767)
  })
  return {bones,frames:frames.length,turns:Buffer.from(data.buffer).toString('base64')}
}

// Hello: the recording is right-handed, mirrored to the left arm. The trunk is
// relative to the hips, because the legs keep standing or walking.
const wave=smooth(retarget(bvh('141_16'),{from:.02,to:1.62,flip:true,stretch:1.35,still:true}))
const turnArm=(global,bones,axis,angle)=>{for(const b of bones)global.get(b).premultiply(new Q().setFromAxisAngle(axis,angle))}
const {sin,min,max,PI}=Math
const clamp=v=>min(1,max(0,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)},mix=(a,b,t)=>a+(b-a)*t
const frame=(y,z)=>{const x=new V().crossVectors(y,z).normalize();return new Q().setFromRotationMatrix(new Matrix4().makeBasis(x,y,new V().crossVectors(x,y)))}
// The collar markers ride on the shirt, so the recorded shoulders climb to the
// ears. Keep part of their travel, from Sam's own relaxed shoulders.
const upright=new Map([...bind].map(([name,{q}])=>[name,q]))
function settle(frames,share){
  for(const s of ['clavicle_l','clavicle_r']){
    const first=local(frames[0].global,s).invert(),rest=local(upright,s)
    for(const {global} of frames){
      const travel=new Q().slerp(first.clone().multiply(local(global,s)),share)
      global.set(s,global.get('spine_03').clone().multiply(rest).multiply(travel))
    }
  }
}
// Where a limb bone carries the next joint.
const along=(global,bone,next)=>bind.get(next).p.clone().sub(bind.get(bone).p)
  .applyQuaternion(global.get(bone).clone().multiply(bind.get(bone).q.clone().invert()))
settle(wave,.45)
// The performer greets someone at arm's length: a limp hand beside the face.
// Down a street that reads as scratching an ear. Keep the recorded rhythm, lift
// the arm clear of the head, open the palm to the other person, widen the sweep.
const basis=(x,y)=>{const z=new V().crossVectors(x,y).normalize();return new Q().setFromRotationMatrix(new Matrix4().makeBasis(new V().crossVectors(y,z),y,z))}
const line=(a,b)=>bind.get(b).p.clone().sub(bind.get(a).p).normalize()
const lifted=wave.map(({global})=>{
  const arm=along(global,'upperarm_l','lowerarm_l').add(along(global,'lowerarm_l','hand_l')),fore=along(global,'lowerarm_l','hand_l')
  return {up:ease((arm.y+.05)/.3),lean:Math.atan2(fore.x,max(.06,fore.y))}
})
const middle=lifted.reduce((s,f)=>s+f.lean*f.up,0)/lifted.reduce((s,f)=>s+f.up,0)
// The wrist gives way a moment after the forearm turns.
const sweep=(i,late=0)=>min(.62,max(-.3,.16+1.5*(lifted[max(0,i-late)].lean-middle)))
wave.forEach(({global},i)=>{
  const {up}=lifted[i],u='upperarm_l',l='lowerarm_l',h='hand_l'
  const steer=(bone,next,to)=>{
    const now=along(global,bone,next).normalize(),q=new Q().setFromUnitVectors(now,now.clone().lerp(to.normalize(),up).normalize())
    for(const b of bone===u?[u,l,h]:[l,h])global.get(b).premultiply(q)
  }
  const a=sweep(i),b=sweep(i,2)
  steer(u,l,new V(.8,.2+.1*a,.34));steer(l,h,new V(sin(a),Math.cos(a),.16))
  const across=new V(-Math.cos(b),sin(b),.12),fingers=new V(sin(b),Math.cos(b),-.02).normalize()
  const open=(bone,next,to)=>basis(across,to).multiply(basis(line('pinky_01_l','index_01_l'),line(bone,next)).invert()).multiply(bind.get(bone).q)
  // Half of the turn of the palm happens along the forearm.
  global.get(l).slerp(open(l,h,along(global,l,h).normalize()),.6*up)
  global.get(h).slerp(open(h,'middle_01_l',fingers),.92*up)
  // The body gives way under the raised arm instead of standing like a post.
  for(const [b,k] of [['spine_01',.02],['spine_02',.045],['spine_03',.06],['neck_01',.03],['head',.05]])
    global.get(b).premultiply(new Q().setFromAxisAngle(new V(0,0,1),k*up))
})

// Squat kicks. The trunk, the arms, the rhythm and the height of the hips are
// recorded. The markers lost the deeply bent knees: both shins come out level
// and the shoes drift by 20 cm. So the legs are solved again: one shoe planted
// under the body, the other thrown forward at the moment the hips are lowest.
const kicks=[[3.63,4.68,5.72,6.77],[3.1,4.15,5.2,6.25]],firstKick=2.86,lastKick=7.03
// Between the kicks the forearms lie on each other at the chest. The markers
// left them apart, one of them across the eyes.
function foldArms(global){
  const turn=global.get('spine_03').clone().multiply(bind.get('spine_03').q.clone().invert()),back=turn.clone().invert()
  const origin=bind.get('spine_03').p,arms=['l','r'].map((s,i)=>{
    const side=i?-1:1,shoulder=bind.get('upperarm_'+s).p.clone().sub(origin)
    const wrist=along(global,'upperarm_'+s,'lowerarm_'+s).add(along(global,'lowerarm_'+s,'hand_'+s)).applyQuaternion(back).add(shoulder)
    return {s,side,shoulder,wrist}
  })
  const near=min(...arms.map(a=>ease((.3-a.side*a.wrist.x)/.3)))
  const collar=arms[0].shoulder.y
  for(const {s,side,shoulder,wrist} of arms){
    const u='upperarm_'+s,l='lowerarm_'+s,h='hand_'+s
    // On the way in the hands pass below the chin.
    const low=wrist.clone();low.y=min(low.y,collar+mix(.3,-.05,ease((.42-side*wrist.x)/.3)))
    const to=low.lerp(new V(-side*.1,collar-.11+side*.022,.235+side*.018),near)
    const l1=bind.get(l).p.distanceTo(bind.get(u).p),l2=bind.get(h).p.distanceTo(bind.get(l).p)
    const line=to.clone().sub(shoulder),d=min(line.length(),(l1+l2)*.995);line.normalize()
    const old=along(global,u,l).applyQuaternion(back)
    const pole=old.lerp(new V(side*.3,-.12,.06),near).projectOnPlane(line).normalize()
    const a=(l1*l1-l2*l2+d*d)/(2*d),bend=line.clone().multiplyScalar(a).addScaledVector(pole,Math.sqrt(max(0,l1*l1-a*a)))
    const reach=line.clone().multiplyScalar(d).sub(bend)
    const steer=(bone,now,dir)=>{const q=new Q().setFromUnitVectors(now.normalize(),dir.clone().applyQuaternion(turn).normalize());global.get(bone).premultiply(q);return q}
    steer(u,along(global,u,l),bend)
    const q=steer(l,along(global,l,h),reach)
    global.get(h).premultiply(q)
    // The palm rests on the other sleeve.
    const palm='middle_01_'+s,flat=along(global,h,palm).normalize().lerp(new V(-side,-.12,-.1).applyQuaternion(turn),near*.9)
    steer(h,along(global,h,palm),flat.applyQuaternion(back))
  }
}
function legs(f,standing){
  const {t,global}=f,ride=ease((t-2.3)/.5)*(1-ease((t-7)/.5))
  const thrown=kicks.map(times=>max(...times.map(k=>{const u=Math.abs(t-k)/.25;return u<1?ease((1-u)*1.45):0})))
  // Upright standing height .888 m. The deepest recorded squat would put the
  // hips through the heels of these longer shins.
  const scale=bind.get('pelvis').p.y/standing,y=f.hip*scale,deep=clamp((.888-y)/.55)
  const pelvis=bind.get('pelvis').p.clone().setY(y<.5?.36+(y-.296)*.69:y)
  pelvis.x+=.045*(thrown[1]-thrown[0]);pelvis.z+=-.03*deep;pelvis.y-=.02*(1-deep)
  // Both legs push off together at every swap: the hips spring up, and the trunk
  // leans away from the leg that flies.
  pelvis.y+=.075*ride*(1-ease(max(...thrown)*1.6))
  const level=bind.get('pelvis').q.clone(),lean=ride*.13*(thrown[0]-thrown[1]),back=ride*(.09*deep-.06*max(...thrown))
  for(const [b,k] of [['spine_01',.35],['spine_02',.7],...['spine_03','clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r'].map(b=>[b,1]),['neck_01',.6],['head',.25]])
    global.get(b).premultiply(new Q().setFromAxisAngle(new V(0,0,1),lean*k)).premultiply(new Q().setFromAxisAngle(new V(1,0,0),back*k))
  // The performer leaned back over the lost legs. Upright, the arms fold at the chest.
  for(const a of ['_l','_r'])turnArm(global,['upperarm'+a,'lowerarm'+a,'hand'+a],new V(1,0,0),.26*ride)
  foldArms(global)
  global.set('pelvis',global.get('pelvis').slerp(level,.35+.25*ride))
  const turned=global.get('pelvis').clone().multiply(bind.get('pelvis').q.clone().invert())
  const hop=t>firstKick&&t<lastKick?.016*max(0,1-max(...thrown)*6):0
  f.feet=['l','r'].map((s,i)=>{
    const side=i?-1:1,e=thrown[i],ankle=bind.get('foot_'+s).p,[heel,toe]=sole[i]
    const hip=bind.get('thigh_'+s).p.clone().sub(bind.get('pelvis').p).applyQuaternion(turned).add(pelvis)
    const knee=bind.get('calf_'+s).p,l1=knee.distanceTo(bind.get('thigh_'+s).p),l2=ankle.distanceTo(knee)
    const yaw=new Q().setFromAxisAngle(new V(0,1,0),side*mix(.06,.3,deep))
    const plant=yaw.clone().multiply(new Q().setFromAxisAngle(new V(1,0,0),.56*ease((deep-.25)/.75)))
    const out=yaw.clone().multiply(new Q().setFromAxisAngle(new V(1,0,0),-1.02))
    const spin=plant.clone().slerp(out,e)
    // Planted on the ball of the foot, which does not move while the heel rises.
    const stance=new V(mix(ankle.x+toe.x,side*.075,ride),0,ankle.z+toe.z-.085*ride).sub(toe.clone().applyQuaternion(plant))
    const far=new V(side*.2,0,pelvis.z+.84)
    const foot=stance.lerp(far,e)
    const lift=hop+.055*sin(PI*clamp(e))+.24*e
    foot.y=lift-min(heel.clone().applyQuaternion(spin).y,toe.clone().applyQuaternion(spin).y)
    const reach=foot.clone().sub(hip),limit=(l1+l2)*.992
    if(reach.length()>limit){if(e<.05)console.log('short leg at',t.toFixed(2),(reach.length()-limit).toFixed(3));foot.copy(hip).addScaledVector(reach.normalize(),limit)}
    const line=foot.clone().sub(hip),d=line.length();line.normalize()
    const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(max(0,l1*l1-a*a))
    const pole=new V(side*mix(mix(.12,.5,deep),.25,e),e,mix(1,.3,e)).projectOnPlane(line).normalize()
    const bend=hip.clone().addScaledVector(line,a).addScaledVector(pole,h)
    const put=(bone,from,to,a0,b0)=>{
      const rest=b0.clone().sub(a0).normalize(),dir=to.clone().sub(from).normalize()
      global.set(bone,frame(dir,pole).multiply(frame(rest,new V(0,0,1)).invert()).multiply(bind.get(bone).q))
    }
    put('thigh_'+s,hip,bend,bind.get('thigh_'+s).p,knee)
    put('calf_'+s,bend,foot,knee,ankle)
    global.set('foot_'+s,spin.multiply(bind.get('foot_'+s).q))
    return foot
  })
  f.pelvis=pelvis
}
const bones=map.map(m=>m.bone),take=retarget(bvh('90_31'),{from:1.75,to:7.6})
const dance=smooth(take)
settle(dance,.4)
for(const f of dance)legs(f,dance[0].hip)
const inParent=(bone,p)=>bind.get(bone).bone.parent.worldToLocal(p.clone())
for(const f of dance){
  f.local=new Map(bones.map(b=>[b,local(f.global,b)]))
  f.places=[inParent('pelvis',f.pelvis),...f.feet.map((p,i)=>inParent(i?'foot_r':'foot_l',p))]
}
// The last steps flow into the first, so the dance can go round.
const tail=12
for(let i=0;i<tail;i++){
  const f=dance[dance.length-tail+i],k=ease((i+1)/tail)
  for(const b of bones)f.local.get(b).slerp(dance[0].local.get(b),k)
  f.places.forEach((p,j)=>p.lerp(dance[0].places[j],k))
}
const out={fps,
  sole:sole.map((ends,i)=>ends.map(v=>v.clone().applyQuaternion(bind.get(i?'foot_r':'foot_l').q.clone().invert()).toArray().map(x=>round(x)))),
  wave:pack(['spine_01','spine_02','spine_03','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l'],wave),
  dance:{...pack(bones,dance),places:dance.flatMap(f=>f.places.flatMap(p=>p.toArray().map(x=>round(x))))}}
writeFileSync(new URL('./capturedMoves.json',import.meta.url),JSON.stringify(out)+'\n')
console.log('wave',wave.length,'dance',dance.length,'bytes',JSON.stringify(out).length)
