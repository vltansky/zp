import * as T from 'three'

// A caged bird turns on the spot, looks about in quick jerks and now and then
// picks at the ground. The tempo and the angles are estimates.
export type BirdPose='stand'|'peck'|'fan'
const fract=(v:number)=>v-Math.floor(v)
const chance=(n:number)=>fract(Math.sin(n*12.9898)*43758.5453)
const ease=(v:number)=>v*v*(3-2*v)

// Hold one of the random angles for `hold` seconds, then snap to the next.
function jerk(t:number,hold:number,quick:number,seed:number){
  const step=Math.floor(t/hold),k=ease(Math.min(1,(t/hold-step)*hold/quick))
  return (chance(step+seed)-.5)*(1-k)+(chance(step+1+seed)-.5)*k
}
export function birdPose(t:number,seed:number,pose:BirdPose){
  const turn=jerk(t,7,1.6,seed)*(pose==='fan'?.5:.9)+(pose==='fan'?.012*Math.sin(t*38)*Math.max(0,Math.sin(t*.7)):0)
  const look=jerk(t,1.3,.16,seed+40)*1.1
  // The head of a pecking bird rests near the ground and lifts to look round.
  const beat=Math.max(0,Math.sin(t*.55+seed))
  const nod=pose==='peck'?.55*ease(Math.min(1,beat*2))+.12*Math.abs(Math.sin(t*6))*(1-Math.min(1,beat*3)):-.05*beat
  return {turn,look,nod}
}

type Part={mesh:T.InstancedMesh;index:number;rest:T.Matrix4;head:boolean}
const neck:[number,number,number]=[.14,.47,0],up=new T.Vector3(0,1,0),side=new T.Vector3(0,0,1)
export class BirdRig{
  private parts:Part[]=[]
  private last=-1
  private frame:T.Matrix4
  private back:T.Matrix4
  private seed:number
  private pose:BirdPose
  constructor(frame:T.Matrix4,seed:number,pose:BirdPose){
    this.frame=frame;this.back=frame.clone().invert();this.seed=seed;this.pose=pose
  }
  readonly body={bind:(mesh:T.InstancedMesh,index:number,rest:T.Matrix4)=>this.bind(mesh,index,rest,false)}
  readonly head={bind:(mesh:T.InstancedMesh,index:number,rest:T.Matrix4)=>this.bind(mesh,index,rest,true)}
  private bind(mesh:T.InstancedMesh,index:number,rest:T.Matrix4,head:boolean){
    // Joining batches would lose the instance numbers, as for a swing.
    mesh.name='swing'
    this.parts.push({mesh,index,rest:rest.clone(),head})
    const before=mesh.onBeforeRender
    if(this.parts.some(p=>p.mesh===mesh&&p.index!==index))return
    mesh.onBeforeRender=(...a)=>{before.apply(mesh,a);this.step(performance.now()/1000)}
  }
  step(t:number){
    if(t-this.last<.015)return
    this.last=t
    const {turn,look,nod}=birdPose(t,this.seed,this.pose)
    const spin=new T.Matrix4().makeRotationAxis(up,turn)
    const body=this.frame.clone().multiply(spin).multiply(this.back)
    const head=this.frame.clone().multiply(spin).multiply(new T.Matrix4().makeTranslation(...neck))
      .multiply(new T.Matrix4().makeRotationAxis(up,look)).multiply(new T.Matrix4().makeRotationAxis(side,nod))
      .multiply(new T.Matrix4().makeTranslation(-neck[0],-neck[1],-neck[2])).multiply(this.back)
    const m=new T.Matrix4()
    for(const p of this.parts){
      p.mesh.setMatrixAt(p.index,m.multiplyMatrices(p.head?head:body,p.rest))
      p.mesh.instanceMatrix.needsUpdate=true
    }
  }
}
