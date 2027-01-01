import {stand} from './standing.ts'
import {MathUtils,Quaternion,Vector3,type Object3D} from 'three'
import {leg,rotate} from './stride.ts'
import {reach,travel,type Reaction} from './stumble.ts'

const frames=40,strip=frames+1,directions=8
export const stumbleRows=strip*directions
const pos=(node:Object3D)=>node.getWorldPosition(new Vector3())
const smooth=MathUtils.smoothstep
const across=new Vector3(1,0,0),forward=new Vector3(0,0,1)

export function stumbleView(hit:Reaction,first:number,idle:number,walk:number){
  const u=hit.age/hit.duration
  const index=MathUtils.euclideanModulo(Math.round(hit.turn*directions/(2*Math.PI)),directions)
  const t=first+strip*index+frames*Math.min(.9999,u)
  const fade=smooth(u,0,.085)
  const source=u<.085&&hit.startBlend>.5?walk:idle
  return {t,r:source,blend:fade*(hit.blocked?.32:hit.strength)}
}

// Each step travels to the midpoint of its next support interval. Subtract
// root travel until toe-off so the planted shoe stays in the landing frame.
function step(u:number,lead:boolean){
  const times=lead?[0,.115,.23,.37,.54,.7]:[.115,.23,.37,.54]
  let planted=0
  for(let i=0;i<times.length;i+=2){
    const a=times[i],b=times[i+1]
    const next=i+2===times.length?1:travel((b+times[i+2])*.5)
    if(u<b){
      const t=MathUtils.clamp((u-a)/(b-a),0,1)
      return {offset:reach*(MathUtils.lerp(planted,next,smooth(t,0,1))-travel(u)),lift:.109*Math.sin(Math.PI*t)}
    }
    planted=next
  }
  return {offset:reach*(planted-travel(u)),lift:0}
}

export function stumbleStrips(body:Object3D,first:number){
  const bone=(name:string)=>body.getObjectByName(name)!
  const hips=bone('pelvis'),chest=bone('spine_02'),neck=bone('neck_01')
  const legs=[1,-1].map(side=>{
    const at=(key:string)=>bone(key+(side>0?'_l':'_r'))
    const thigh=at('thigh'),calf=at('calf'),foot=at('foot')
    return {side,thigh,calf,foot,cuff:calf.worldToLocal(pos(foot)),arm:at('upperarm'),elbow:at('lowerarm')}
  })
  const saved=[hips,chest,neck,...legs.flatMap(l=>[l.thigh,l.calf,l.foot,l.arm,l.elbow])].map(node=>({node,q:new Quaternion(),p:new Vector3()}))
  return function bake(sample:(row:number,apply:()=>void)=>void){
    for(let k=0;k<directions;k++)for(let i=0;i<=frames;i++){
      const angle=2*Math.PI*k/directions,x=Math.sin(angle),z=Math.cos(angle),u=i/frames
      const load=smooth(u,0,.135)-smooth(u,.41,.94)
      const flinch=smooth(u,0,.07)-smooth(u,.07,.21)
      const lean=.49*load-.64*flinch
      const axis=new Vector3(z,0,-x)
      sample(first+k*strip+i,()=>{
        for(const {node,p,q} of saved){p.copy(node.position);q.copy(node.quaternion)}
        const centre=pos(hips)
        // Knees stay soft until balance returns, so a stray foot can reach.
        centre.y-=.225*load+.1*flinch+.03*(smooth(u,0,.12)-smooth(u,.84,1))
        hips.position.copy(hips.parent!.worldToLocal(centre))
        rotate(chest,new Quaternion().setFromAxisAngle(axis,lean))
        rotate(neck,new Quaternion().setFromAxisAngle(axis,-.52*lean))
        for(const {side,thigh,calf,foot,cuff,arm,elbow} of legs){
          const {offset,lift}=step(u,side===(x<0?-1:1))
          const target=new Vector3(stand(side).x+side*.05*load+x*offset,.073+lift,stand(side).z+z*offset)
          leg(thigh,calf,foot,target,cuff)
          rotate(arm,new Quaternion().setFromAxisAngle(forward,side*(.82*load+.37*flinch)))
          rotate(arm,new Quaternion().setFromAxisAngle(across,-.48*load+side*.25*load*Math.sin(u*22)))
          rotate(elbow,new Quaternion().setFromAxisAngle(across,-.55*load))
        }
      })
      // The same idle pose backs every row. Restore the hierarchy before
      // the mixer skips channels whose input did not change.
      for(const {node,p,q} of saved){node.position.copy(p);node.quaternion.copy(q)}
    }
  }
}
