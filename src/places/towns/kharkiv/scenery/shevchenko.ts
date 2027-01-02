import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'
import {pave,spot} from '../parts/paving.ts'

const bronze=0x34332f,granite=0x4b494b,worn=0x5b5756,kerb=0x77787b
// Faces east to вул. Сумська; local x runs north and z towards the street.
const plan={p:[28299.45,11537.3] as Point,yaw:1.336}
const metal=new T.MeshStandardMaterial({roughness:.5,metalness:.35})
const coat=new T.CylinderGeometry(.36,.5,1,12),chest=new T.CylinderGeometry(.5,.37,1,12)
const ball=new T.SphereGeometry(.5,12,8)
const limb=new T.CylinderGeometry(.4,.5,1,8)

const prism=(ring:Point[],taper:number)=>{
  const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)))
  const body=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).rotateX(-Math.PI/2)
  const at=body.attributes.position
  for(let i=0;i<at.count;i++)if(at.getY(i)>.5)at.setXYZ(i,at.getX(i)*taper,1,at.getZ(i)*taper)
  body.computeVertexNormals()
  return body
}
// Three-sided shaft with cut corners: broad to the street, a ridge at the back.
const shaft=prism([[-1.5,1.7],[1.1,1.7],[1.6,1.2],[1.6,.2],[.5,-2.5],[-.5,-2.5],[-1.9,.2],[-1.9,1.2]],.9)
const plinth=prism([[-3.7,2.5],[1.9,2.5],[2.6,1.8],[2.6,-.6],[1.2,-3.6],[-1.2,-3.6],[-3.7,-.6]],.95)

interface Pose{x:number;y:number;z:number;h:number;yaw:number;lean?:number;reach?:number;girth?:number}

/** A draped figure by its silhouette: coat, shoulders, head and two arms. */
function figure(s:Site,{x,y,z,h,yaw,lean=0,reach=0,girth=1.2}:Pose){
  const c=Math.cos(yaw),n=Math.sin(yaw)
  const at=(u:number,v:number):Point=>[x+u*girth*c+v*n,z-u*girth*n+v*c]
  const part=(u:number,v:number,level:number,sx:number,sy:number,sz:number,geo:T.BufferGeometry)=>{
    const [a,b]=at(u*h,v*h)
    s.put(a,y+level*h,b,sx*h*girth,sy*h,sz*h*girth,bronze,geo,metal,yaw)
  }
  const arm=(u:number,a:number,v:number,u2:number,a2:number,v2:number)=>{
    const [x1,z1]=at(u*h,v*h),[x2,z2]=at(u2*h,v2*h)
    s.bar(x1,y+a*h,z1,x2,y+a2*h,z2,.085*h,bronze,limb)
  }
  part(0,0,.27,.3,.54,.24,coat)
  part(0,lean*.03,.66,.3,.32,.2,chest)
  part(0,lean*.04,.8,.3,.1,.18,ball)
  part(0,lean*.075,.93,.13/girth,.16,.145/girth,ball)
  arm(-.14,.8,lean*.03,-.18,.6,.03);arm(-.18,.6,.03,-.12,.45+reach*.5,.08+reach*.25)
  arm(.14,.8,lean*.03,.17,.62,.05);arm(.17,.62,.05,.02,.68,.13)
}

// Sixteen figures climb round the shaft from the right-hand foot to the left
// shoulder. Heights and places are read from street photographs.
const ledges=[
  {x:2.25,z:.9,top:3.4,figures:[[2.15,1.9,2.5],[2.7,1.1,2.3],[2.6,.1,2.4]]},
  {x:1.9,z:-1.6,top:4.1,figures:[[2.3,-1,2.3],[1.9,-1.9,2.4],[1.5,-2.8,2.3]]},
  {x:-.2,z:-3.1,top:4.8,figures:[[.6,-3.3,2.3],[-.3,-3.4,2.4],[-1.2,-3.2,2.3]]},
  {x:-2.6,z:-1.2,top:5.4,figures:[[-2.4,-2,2.3],[-3,-1.1,2.3]]},
  {x:-2.9,z:.9,top:5.9,figures:[[-3.4,.3,2.1],[-3.3,1.5,2.1],[-2.6,1.9,2.3]]},
  {x:-2.1,z:1.1,top:7.5,figures:[[-2.35,1.5,2.4],[-2.2,.4,2.7]]}
] as const

// The lowest granite step carries everything above it. The kerb round the lawn is low enough to step over.
const solids=[solidBox('scene/shevchenko-kharkiv/wings',spot(plan,-.4,-.4),17.6,7.6,Math.cos(plan.yaw),-Math.sin(plan.yaw))]

export const scene:Scene={
  name:'kharkiv-shevchenko-monument',
  points:[plan.p,[28329,11525],[28323,11561],[28280,11538]],
  solids,
  margin:20,
  draw(w,s){
    pave(w,s,{...plan,x:[-21,21],z:[-21,30],cell:.75,tint:(x,z,i,j)=>{
      const r=Math.hypot(x,z)
      if(r<12.2||(r>20&&(z<4||Math.abs(x)>19.4)))return undefined
      if(r<13)return 0x85868a
      // Light granite strips cross the grey setts.
      return Math.abs(x)<.8||Math.abs(Math.abs(x)-9.4)<.5||(z>0&&Math.abs(z-20.6)<.5)?0x85868a:(i*5+j*3)%7?0x54565b:0x494b51
    }})
    const y=w.ground(...plan.p)
    s.at(plan.p[0],y,plan.p[1],plan.yaw)
    for(let i=0;i<64;i++){
      const a=i*Math.PI/32,b=a+Math.PI/32,x=12.1*Math.sin(a),z=12.1*Math.cos(a),x2=12.1*Math.sin(b),z2=12.1*Math.cos(b)
      const level=(u:number,v:number)=>w.ground(...spot(plan,u,v))-y+.1
      s.bar(x,level(x,z),z,x2,level(x2,z2),z2,.34,kerb)
    }
    // Low granite wings step down on both sides of the plinth.
    for(const [half,height,depth] of [[8.8,.45,7.6],[7.2,.8,6.6],[5.6,1.15,5.8]])s.put(-.4,height/2-.6,-.4,half*2,height+1.2,depth,half>8?worn:granite)
    s.put(0,1.1,0,1,3.9,1,granite,plinth)
    s.put(-.05,4.9,0,1,6.3,1,granite,shaft)
    for(const {x,z,top,figures} of ledges){
      s.put(x,(top+1)/2,z,1.7,top-1,1.9,granite,undefined,undefined,x*.12)
      for(const [u,v,h] of figures)figure(s,{x:u,y:top-.05,z:v,h,yaw:Math.atan2(u,v),lean:1,reach:(h*10)%3/6})
    }
    // The tall pointed bundle behind the topmost figure on the left.
    s.bar(-1.95,7.4,.7,-1.85,11.1,.75,.34,bronze,limb)
    s.put(0,11.24,-.1,2.3,.2,2.3,bronze)
    figure(s,{x:0,y:11.3,z:0,h:5.35,yaw:0,lean:1.35,girth:1.38})
    // The open coat hangs wider at the back and sides.
    s.put(0,13.4,-.28,2.15,3.6,1.25,bronze,coat,metal)
  }
}
