import * as T from 'three'
import {isDrive,isRail,random,size,type Edge,type World} from './geography.ts'

const limit=24
type Walk={x:number;z:number;u:number;v:number;length:number;seed:number}

// The starter only contains the visible footways, not the full station and
// crossing graph. Keep each walk on a clear stretch of its mapped centreline.
export function openingWalks(w:World,cx:number,cz:number){
  const walks:Walk[]=[],seen=new Set<Edge>()
  function clear(x:number,z:number){
    for(const e of w.near(x,z).edges){
      if(e.r.bridge||!isDrive(e.r)&&!isRail(e.r))continue
      const a=x-e.a[0],b=z-e.a[1],u=e.b[0]-e.a[0],v=e.b[1]-e.a[1]
      const t=Math.min(1,Math.max(0,(a*u+b*v)/(e.len*e.len)))
      if((a-u*t)**2+(b-v*t)**2<(e.r.w*.5+.55)**2)return false
    }
    return !w.wall(x,z,.32)&&!w.wet(x,z)
  }
  for(let i=Math.floor((cx-120)/size);i<=Math.floor((cx+120)/size);i++)
    for(let j=Math.floor((cz-120)/size);j<=Math.floor((cz+120)/size);j++)
      for(const e of w.at(i,j).edges){
        const {r,a,b,len}=e
        if(seen.has(e)||r.bridge||r.footway==='crossing'||len<10||r.type!=='footway'&&r.type!=='pedestrian')continue
        seen.add(e)
        if(Math.hypot((a[0]+b[0])/2-cx,(a[1]+b[1])/2-cz)>120+len/2)continue
        const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
        let start=1
        for(let t=1;t<=len;t++){
          const x=a[0]+u*t,z=a[1]+v*t
          if(t<len-1&&clear(x,z)&&t-start<31)continue
          const length=t-start-2
          if(length>=8){
            const mid=start+length*.5
            if((a[0]+u*mid-cx)**2+(a[1]+v*mid-cz)**2<120**2)
              walks.push({x:a[0]+u*start,z:a[1]+v*start,u,v,length,seed:r.id^Math.round((e.start+start)*71)})
          }
          start=t+2
        }
      }
  const distance=(a:Walk)=>(a.x+a.u*a.length/2-cx)**2+(a.z+a.v*a.length/2-cz)**2
  return walks.sort((a,b)=>distance(a)-distance(b)).slice(0,limit)
}

export function openingWalkers(scene:T.Object3D,w:World){
  // A single instanced silhouette primitive for the head, hair, clothes,
  // articulated limbs and ground contact of every nearby walker.
  const parts=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshLambertMaterial(),limit*18)
  parts.frustumCulled=false
  scene.add(parts)
  const pose=new T.Object3D(),matrix=new T.Matrix4(),colour=new T.Color()
  const shirts=[0x416389,0xce9054,0x882d32,0xd9c9a9,0x385e4e,0x283143,0xb75670]
  let cx=Infinity,cz=Infinity,time=0,walks:Walk[]=[]
  function part(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,pitch=0){
    pose.position.set(x,y,z)
    pose.rotation.x=pitch
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    parts.setColorAt(parts.count,colour.setHex(tint))
    parts.setMatrixAt(parts.count++,pose.matrix.premultiply(matrix))
  }
  return (x:number,z:number,dt:number)=>{
    if((cx-x)**2+(cz-z)**2>38**2)walks=openingWalks(w,cx=x,cz=z)
    time+=dt
    parts.count=0
    for(const walk of walks){
      const {u,v,length,seed}=walk,roll=random(seed)
      const scale=.91+roll()*.15
      const phase=(roll()*length*2+time*(1.05+roll()*.47))%(length*2)
      const t=length-Math.abs(length-phase),px=walk.x+t*u,pz=walk.z+t*v
      const d=(px-x)**2+(pz-z)**2
      if(d>95**2||d<2.1**2)continue
      const yaw=Math.atan2(u,v)+(phase>length?Math.PI:0)
      const shirt=shirts[Math.floor(roll()*shirts.length)],skin=roll()<.65?0xc49273:0xe0b291
      const hair=roll()<.45?0x382921:0x765032,pants=roll()<.6?0x27384b:0x463f37
      const stride=phase*4.45/scale,swing=Math.sin(stride),rise=.035*(1-swing*swing)
      matrix.makeRotationY(yaw).scale(pose.scale.setScalar(scale)).setPosition(px,w.height(px,pz)+.07,pz)
      part(0,.015,0,.64,.035,.79,0x544b40)
      part(0,.9+rise,0,.41,.34,.32,pants)
      part(0,1.22+rise,.02,.51,.77,.36,shirt)
      part(0,1.62+rise,.05,.254,.343,.285,skin)
      part(0,1.71+rise,.018,.28,.22,.298,hair)
      for(const side of [-1,1]){
        const foot=swing*side*.31,lift=.12*Math.max(0,side*Math.cos(stride))
        const a=side*.103,knee=foot*.5+.08+lift*.62
        part(a,.69+rise,knee*.5,.20,.60,.21,pants,-Math.atan2(knee,.4))
        part(a,.29+lift,knee*.5+foot*.5,.153,.55,.17,pants,Math.atan2(knee-foot,.40))
        part(a,.065+lift,foot+.055,.157,.15,.34,0x252123)
        part(side*.214,1.28+rise,-foot*.23,.134,.41,.16,shirt,foot*1.4)
        part(side*.23,.996+rise,-foot*.67+.034,.107,.40,.12,skin,foot*1.24-.25)
        part(side*.23,.836+rise,-foot*.89+.078,.11,.154,.112,skin)
      }
    }
    parts.instanceMatrix.needsUpdate=true
    if(parts.instanceColor)parts.instanceColor.needsUpdate=true
  }
}
