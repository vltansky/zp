import * as T from 'three'
import type {Move} from './gesture.ts'
import moves from '../data/capturedMoves.json' with {type:'json'}

// A wave and the squat kicks of the hopak, recorded from people and put on the
// walking rig by data/captured_moves.mjs.
type Take={bones:string[];frames:number;turns:string;places?:number[]}
const {fps,sole,wave,dance}=moves as unknown as {fps:number;sole:number[][][];wave:Take;dance:Take}
const unpack=(take:Take)=>new Int16Array(Uint8Array.from(atob(take.turns),c=>c.charCodeAt(0)).buffer)
const turns={wave:unpack(wave),dance:unpack(dance)}
// Seconds from standing into the recording and back.
const enter={wave:.22,dance:.36},leave={wave:.55,dance:.3}
// Whoever stops in a squat brings the thrown leg back first, then gets up as
// recorded after the last kick. Seconds of the recording: when both shoes are
// under the body, from where it gets up, and how long the change takes.
const squat=[.45,5.28],swaps=[1.11,1.615,2.14,2.665,3.19,3.71,4.235,4.76],rise=5.28,gather=.2,risen=.36,hurry=1.4

export function gesturePose(body:T.Object3D){
  const bone=(name:string)=>body.getObjectByName(name)!
  const nodes=new Map(dance.bones.map(name=>[name,bone(name)]))
  const fingers=(side:'l'|'r')=>['index','middle','ring','pinky','thumb'].flatMap(f=>['01','02','03'].map(n=>bone(`${f}_${n}_${side}`)).filter(Boolean))
  const left=fingers('l'),hands=[...left,...fingers('r')]
  const middle=[bone('middle_01_l'),bone('middle_02_l')]
  // The rest pose of the rig has open hands. The walk keeps them half closed.
  const open=new Map<T.Object3D,T.Quaternion>()
  let rig:T.Skeleton|undefined
  body.traverse(o=>{if(o instanceof T.SkinnedMesh&&o.skeleton.bones.includes(hands[0] as T.Bone))rig??=o.skeleton})
  if(rig)for(const o of hands){
    const at=(b:T.Object3D)=>rig!.boneInverses[rig!.bones.indexOf(b as T.Bone)]
    if(at(o)&&at(o.parent!))open.set(o,new T.Quaternion().setFromRotationMatrix(at(o.parent!).clone().multiply(at(o).clone().invert())))
  }
  const placed=['pelvis','foot_l','foot_r'].map(n=>nodes.get(n)!)
  const legs=['l','r'].map((s,i)=>({calf:nodes.get('calf_'+s)!,foot:nodes.get('foot_'+s)!,
    shin:0,ends:sole[i].map(v=>new T.Vector3().fromArray(v))}))
  const saved=[...nodes.values(),...hands].map(node=>({node,q:new T.Quaternion(),p:new T.Vector3()}))
  const at=new T.Vector3(),facing=new T.Quaternion(),q=new T.Quaternion(),r=new T.Quaternion(),s=new T.Quaternion(),v=new T.Vector3(),x=new T.Vector3(),w=new T.Vector3()
  const nod=new T.Quaternion(),nodAxis=new T.Vector3(1,0,0)
  let applied=false,last:Move|undefined,weight=0,time=0,up=-1

  function read(move:Move,frame:number,j:number,out:T.Quaternion){
    const take=move==='wave'?wave:dance,data=turns[move],n=take.bones.length
    const a=Math.floor(frame),b=move==='wave'?Math.min(a+1,take.frames-1):(a+1)%take.frames
    out.fromArray(data,(a*n+j)*4).normalize()
    return out.slerp(r.fromArray(data,(b*n+j)*4).normalize(),frame-a)
  }
  const loose=(list:T.Object3D[],k:number)=>{for(const o of list){const rest=open.get(o);if(rest)o.quaternion.slerp(rest,k)}}
  function hello(linear:number,ending:boolean){
    const k=T.MathUtils.smoothstep(linear,0,1)
    // The arm folds down in front of the body: the shoulder lets go first, the
    // elbow opens last. All at once it would swing out to the side.
    const joint=(from:number,to:number)=>ending?1-T.MathUtils.smoothstep(1-linear,from,to):k
    const arm=[joint(0,.8),joint(0,.74),joint(.3,1),joint(.2,.9)]
    const frame=Math.min(time*fps,wave.frames-1.001)
    wave.bones.forEach((name,j)=>{
      const node=nodes.get(name)!
      read('wave',frame,j,q)
      if(j>4)return void node.quaternion.slerp(q,arm[j-5])
      // The trunk only adds its sway to the standing or walking one.
      const first=r.fromArray(turns.wave,j*4).normalize().invert()
      node.quaternion.multiply(first.multiply(q).slerp(q.identity(),1-k))
    })
    // The fingers of a scanned hand turn on these two joints, and it was curled
    // tighter than Sam's: it opens as far again, at the knuckles too.
    q.copy(middle[1].quaternion)
    // They close only once the hand is on its way down, and never lie quite flat.
    const spread=.88*joint(.45,1)
    loose(left,spread)
    q.invert().multiply(middle[1].quaternion)
    for(const joint of middle)joint.quaternion.multiply(q)
  }
  function place(time:number,j:number,out:T.Vector3){
    const frame=time*fps%dance.frames,a=Math.floor(frame),b=(a+1)%dance.frames
    return out.fromArray(dance.places!,(a*3+j)*3).lerp(w.fromArray(dance.places!,(b*3+j)*3),frame-a)
  }
  function hopak(k:number){
    const change=up<0?0:T.MathUtils.smoothstep(up,0,gather)
    dance.bones.forEach((name,j)=>{
      read('dance',time*fps%dance.frames,j,q)
      if(change)q.slerp(read('dance',(rise+up)*fps,j,s),change)
      nodes.get(name)!.quaternion.slerp(q,k)
    })
    // The recorded dancer watched the floor. Look up at whoever is watching,
    // and let the head and the chest answer every landing a little late.
    const beat=2*Math.PI*(time-swaps[0])/.522,spring=k*(1-change)
    nodes.get('head')!.quaternion.multiply(nod.setFromAxisAngle(nodAxis,(-.16+.05*Math.cos(beat-.9))*spring))
    nodes.get('spine_02')!.quaternion.multiply(nod.setFromAxisAngle(nodAxis,.045*Math.cos(beat-.4)*spring))
    placed.forEach((node,j)=>{
      place(time,j,v)
      if(change)v.lerp(place(rise+up,j,x),change)
      node.position.lerp(v,k)
    })
    loose(hands,.35*k)
    // Between two recorded or blended poses: keep each shoe at the end of its
    // shin and the soles above the ground.
    body.updateMatrixWorld(true)
    let low=0
    for(const {calf,foot,shin,ends} of legs){
      calf.getWorldPosition(v)
      foot.getWorldPosition(w).sub(v).setLength(shin).add(v)
      foot.position.copy(foot.parent!.worldToLocal(w))
      foot.updateMatrixWorld(true)
      for(const end of ends)low=Math.min(low,foot.localToWorld(v.copy(end)).y)
    }
    return -low
  }
  return {
    get active(){return weight>0},
    restore(){
      if(!applied)return
      applied=false
      body.userData.glad=0
      for(const {node,q,p} of saved){node.quaternion.copy(q);node.position.copy(p)}
      body.position.copy(at);body.quaternion.copy(facing)
    },
    // Call after the mixer, once the body stands where it belongs.
    apply(move:Move|undefined,dt:number){
      // Finish one before starting the other.
      if(move&&move!==last&&weight<=0){last=move;time=0}
      const on=move===last&&!!move&&up<0
      // A thrown leg cannot go under the body through the ground: wait for the swap.
      let waits=false
      if(!on&&last==='dance'&&weight===1&&up<0){
        const t=time%(dance.frames/fps)
        if(t>squat[0]&&t<squat[1]){
          dt*=hurry
          const swap=swaps.find(v=>v>=t)
          if(t<swaps[0]||swap&&swap-t<dt)up=0
          else waits=true
        }
      }
      if(up>=0&&up<risen)up+=dt
      else if(!waits)weight=T.MathUtils.clamp(weight+(on?dt/enter[last!]:-dt/leave[last??'wave']),0,1)
      if(!weight||!last){last=move;time=0;up=-1;return}
      if(up<0)time+=dt
      applied=true
      // A dancer is watched from farther away than one who waves.
      body.userData.glad=weight*(last==='dance'?1.6:1)
      at.copy(body.position);facing.copy(body.quaternion)
      for(const {node,q,p} of saved){q.copy(node.quaternion);p.copy(node.position)}
      const k=weight*weight*(3-2*weight)
      if(last==='wave')hello(weight,!on)
      else{
        body.position.set(0,0,0);body.quaternion.identity();body.updateMatrixWorld(true)
        for(const leg of legs)leg.shin=leg.calf.getWorldPosition(v).distanceTo(leg.foot.getWorldPosition(w))
        const rise=hopak(k)
        body.position.copy(at);body.position.y+=rise
        body.quaternion.copy(facing)
      }
      body.updateMatrixWorld(true)
    }
  }
}
