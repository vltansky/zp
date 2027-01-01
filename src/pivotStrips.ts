import {MathUtils,Quaternion,Vector3,type Object3D} from 'three'
import {stand} from './standing.ts'
import {leg,rotate} from './stride.ts'
import {settle,turnFraction,type Pivot} from './pivot.ts'

const frames=32,strip=frames+1,increment=Math.PI/8
const arcs=[1,2,3,4,-1,-2,-3,-4]
export const pivotRows=arcs.length*strip
const up=new Vector3(0,1,0)
const pos=(node:Object3D)=>node.getWorldPosition(new Vector3())

// Resolve the new foot placement in the original floor frame, then undo
// the actor's rotation. The other shoe stays at its last world position.
function turnFoot(side:number,angle:number,t:number){
  const lead=side===Math.sign(angle)
  const u=MathUtils.clamp((t-(lead?.03:.51))/.46,0,1)
  const weight=Math.sin(u*Math.PI)**2
  const yaw=angle*(MathUtils.smoothstep(u,.06,.94)-turnFraction(t))
  const lift=.023+.014*Math.abs(angle)
  const target=new Vector3(stand(side).x-side*.012*weight,.073+lift*weight,stand(side).z)
  target.applyAxisAngle(up,yaw)
  return {target,yaw}
}

export function pivotStrips(body:Object3D,first:number){
  const bone=(key:string)=>body.getObjectByName(key)!
  const hips=bone('pelvis'),chest=bone('spine_02')
  const legs=[1,-1].map(side=>{
    const at=(key:string)=>bone(key+(side>0?'_l':'_r'))
    const thigh=at('thigh'),calf=at('calf'),foot=at('foot')
    return {side,arm:at('upperarm'),elbow:at('lowerarm'),thigh,calf,foot,cuff:calf.worldToLocal(pos(foot))}
  })
  const saved=[hips,chest,...legs.flatMap(l=>[l.thigh,l.calf,l.foot,l.arm,l.elbow])].map(node=>({node,q:new Quaternion(),p:new Vector3()}))
  function bake(sample:(row:number,apply:()=>void)=>void){
    for(const [k,arc] of arcs.entries())for(let i=0;i<=frames;i++){
      const angle=arc*increment,t=i/frames
      sample(first+k*strip+i,()=>{
        for(const {node,p,q} of saved){p.copy(node.position);q.copy(node.quaternion)}
        const transfer=Math.sin(Math.PI*2*t)*Math.sign(arc)
        const load=Math.sin(Math.PI*t)
        const centre=pos(hips)
        centre.x=centre.x*(1-load)-.048*transfer
        centre.y-=.016*load;centre.z-=.03*load
        hips.position.copy(hips.parent!.worldToLocal(centre))
        rotate(chest,new Quaternion().setFromAxisAngle(up,.14*angle*load*(1+.5*Math.cos(Math.PI*t))))
        for(const {side,thigh,calf,foot,cuff,arm,elbow} of legs){
          const across=new Vector3(1,0,0)
          rotate(arm,new Quaternion().setFromAxisAngle(across,-side*transfer*.135))
          rotate(elbow,new Quaternion().setFromAxisAngle(across,-.139*load))
          const {target,yaw}=turnFoot(side,angle,t)
          const forward=new Vector3(0,0,1).applyAxisAngle(up,.39*yaw)
          leg(thigh,calf,foot,target,cuff,forward)
          rotate(foot,new Quaternion().setFromAxisAngle(up,yaw))
        }
      })
      // The mixer skips unchanged channels, so restore even between
      // identical idle samples or the turn will accumulate across rows.
      for(const {node,p,q} of saved){node.position.copy(p);node.quaternion.copy(q)}
    }
  }
  function view(p:Pivot,rest:number){
    const local=p.elapsed-settle
    const remaining=p.count*p.duration-local
    const offset=first+(p.angle<0?4*strip:0)
    // Both endpoints are the same idle stance. At the bookends the
    // second atlas slot can crossfade directly into the live idle pose.
    if(local<=0||remaining<=0)return {t:offset,r:rest,blend:MathUtils.smoothstep(Math.min(local,remaining),-settle,0)}
    const u=local/p.duration
    const arc=MathUtils.clamp(Math.abs(p.angle)/increment-1,0,3)
    const lower=Math.min(2,Math.floor(arc))
    const r=offset+lower*strip+(u-Math.floor(u))*frames
    return {t:r+strip,r,blend:arc-lower}
  }
  // A standing actor has a wider base than a walker. Keep the planted
  // heel on that original line until it lifts, then join the normal gait.
  function start(t:number,write:()=>void){
    for(const {node,p,q} of saved){p.copy(node.position);q.copy(node.quaternion)}
    for(const {side,thigh,calf,foot,cuff} of legs){
      const target=pos(foot)
      const weight=side<0?MathUtils.smoothstep(t,.55,.75):MathUtils.smoothstep(t,.26,.45)
      target.x=MathUtils.lerp(stand(side).x,target.x,weight)
      leg(thigh,calf,foot,target,cuff)
    }
    write()
    for(const {node,p,q} of saved){node.position.copy(p);node.quaternion.copy(q)}
  }
  return {bake,view,start}
}
