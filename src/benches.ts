import {onShopPlot,shopPlots} from './shopPaving.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {detailFrame} from './detailPlay.ts'
import {terrainStep,terrainY} from './lawnField.ts'
import {drawProp} from './detailProps.ts'
import {timberMap} from './timberMap.ts'
import {husks,offset,seatShape,seatBlocks} from './benchPlan.ts'
import type {Batch,Blocker} from './street.ts'
import type {World} from './geography.ts'
import type {Point,Seat} from './types.ts'

const yAxis=new T.Vector3(0,1,0),xAxis=new T.Vector3(1,0,0)
const oak=new T.MeshStandardMaterial({map:timberMap(),roughness:.75})
// Use the longitudinal grain for the board's long side. The scan is dark
// stained timber, so retain its detail while allowing painted instance tints.
oak.customProgramCacheKey=()=>'bench-oak'
oak.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vMapUv=vec2(vMapUv.y*.067+fract(dot(instanceMatrix[3].xyz,vec3(.301,.429,.087))),vMapUv.x*1.33);`)
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    vec3 albedo=texture2D(map,vMapUv).rgb;
    float grain=clamp(.48+albedo.r*8.4+albedo.g*5.,.5,1.84);
    diffuseColor.rgb*=grain;`)
}
const board=new RoundedBoxGeometry(1.98,.044,.094,1,.007)
board.name='seat-board'
const iron=new T.MeshStandardMaterial({roughness:.49,metalness:.33})
const patina=0x292c2b

// One shared cast side per arm, built in the vertical plane of the bracket.
// The arch and the two opposing scrolls follow the institute courtyard photo.
function casting(){
  const parts:T.BufferGeometry[]=[]
  const tube=(points:[number,number][],n:number,r:number)=>{
    const curve=new T.CatmullRomCurve3(points.map(([z,y])=>new T.Vector3(0,y,z)))
    parts.push(new T.TubeGeometry(curve,n,r,6))
  }
  tube([[-.272,.003],[-.196,.253],[-.246,.43],[-.315,.875]],9,.022)
  tube([[.295,.006],[.232,.197],[.24,.397],[.285,.57],[.162,.648],[-.102,.669],[-.3,.796]],15,.022)
  tube([[-.248,.414],[.06,.397],[.264,.42]],5,.024)
  tube([[-.237,.137],[-.161,.228],[0,.263],[.177,.228],[.25,.138]],10,.016)
  for(const side of [-1,1]){
    const spiral:[number,number][]=[[0,.428]]
    for(let j=0;j<20;j++){
      const a=j*.388,r=.121-j*.0049
      spiral.push([side*(.119-Math.cos(a)*r),.536+Math.sin(a)*r*.91])
    }
    tube(spiral,20,.013)
  }
  return mergeGeometries(parts)
}
const scroll=casting()
const nut=new T.CylinderGeometry(.011,.011,.009,6)
const hues=[0x845134,0x936346,0x72412c,0x805338,0x885337]
type Blocked=(x:number,z:number,margin:number)=>boolean

export function drawBench(batch:Batch,w:World,lod:number,blocks:Blocker[],p:Point,a:number,
  blocked:Blocked,seat:Seat={},id=0){
  if(blocked(...p,.52))return
  const [x,z]=p,y=w.ground(x,z),c=Math.cos(a),s=Math.sin(a)
  const start=blocks.length
  batch.beginProp?.('bench',x,y,z)
  const {length,arms,back,forged}=seatShape(seat)
  const {block,rod,shadow,ground}=detailFrame(batch,p,-a,w.ground)
  const near=lod===0,post=length/2-(forged?.065:.16)
  const seed=id||Math.abs(Math.round(x*213+z*53))
  // Black slats and black castings, as by the Shevchenka fountains in 2016.
  const hue=new T.Color(seat.iron?0x24272a:forged?0x744635:hues[seed%hues.length])
  const rotation=new T.Quaternion().setFromAxisAngle(yAxis,a)
  const plank=(h:number,d:number,tilt:number,n:number)=>{
    batch.plank=n
    const col=hue.clone().multiplyScalar(.83+((seed+n*19)%7)*.048)
    if(!near){
      block([0,h,d],length,tilt?.092:.044,tilt?.044:.094,col.getHex())
      return
    }
    const q=rotation.clone().multiply(new T.Quaternion().setFromAxisAngle(xAxis,tilt))
    batch.stamp(board,oak,x+d*s,y+h,z+d*c,length/1.98,1,1,q,col)
    for(const side of [-post,post]){
      const delta=d+Math.sin(tilt)*.022
      batch.stamp(nut,iron,x+side*c+delta*s,y+h+Math.cos(tilt)*.022,z-side*s+delta*c,1,1,1,q,0x504e42)
    }
  }
  for(let i=0;i<5;i++)plank(.462,(i-2)*.102,0,i)
  if(back)for(let i=0;i<3;i++)plank(.61+.111*i,-.244-i*.02,1.39,i+5)
  batch.plank=undefined
  for(const u of [-post,post]){
    if(forged&&near){
      batch.stamp(scroll,iron,x+u*c,y,z-u*s,1,1,1,rotation,patina)
      for(const d of [-.272,.295]){
        const base=ground(u,d)
        block([u,Math.min(0,base)*.5,d],.048,Math.abs(base)+.054,.055,patina)
        block([u,base+.014,d],.075,.03,.082,patina)
        shadow(u,d,.42,.37)
      }
    }else{
      for(const d of [-.218,.218]){
        rod([u,ground(u,d)-.035,d],[u,.428,d*.87],.05,patina)
        if(near){
          block([u,ground(u,d)+.015,d],.095,.034,.102,patina)
          shadow(u,d,.42,.37)
        }
      }
      block([u,.41,0],.063,.064,.523,patina)
      if(back)rod([u,.397,-.229],[u,.877,-.318],.048,patina)
      if(arms){
        for(const d of [-.19,.19])rod([u,.411,d],[u,.667,d],.03,patina)
        block([u,.666,0],.053,.039,.456,patina)
      }
    }
  }
  shadow(0,0,length+.69,1.16)
  blocks.push(...seatBlocks(p,a,length))
  batch.endProp?.(blocks,start)
  // Husks are millimetres thick, so they sit on the drawn 4 m terrain
  // triangles where those rise above the smooth ground, as on a lawn.
  if(near)for(const [u,v,turn,tone] of husks(seed,length)){
    const hx=x+u*c+v*s,hz=z-u*s+v*c
    const i=Math.floor(hx/terrainStep)*terrainStep,j=Math.floor(hz/terrainStep)*terrainStep
    const mesh=terrainY(hx-i,hz-j,1,k=>w.height(i+k%2*terrainStep,j+Math.floor(k/2)*terrainStep))
    block([u,Math.max(w.ground(hx,hz),mesh)-y+.0013,v],.0105,.0024,.0058,tone,turn)
  }
  if(!seat.bin||w.city.details?.some(r=>r.kind==='waste_basket'&&Math.hypot(r.p[0][0]-x,r.p[0][1]-z)<2.2))return
  // bin=yes asserts presence, not which end. Only use a clear end, and
  // leave individually surveyed baskets to the details layer.
  for(const sign of seat.binEnd?[seat.binEnd,-seat.binEnd]:forged&&a> -2?[-1,1]:[1,-1]){
    const spot=offset(p,a,(length*.5+.36)*sign)
    const [u,v]=spot
    if(blocked(u,v,.28)||w.wall(u,v,.28)||w.wet(u,v)||onShopPlot(shopPlots(w,w.near(u,v)),u,v))continue
    if(blocks.some(([bx,bz,r])=>Math.hypot(u-bx,v-bz)<r+.24))continue
    batch.beginProp?.('bin',u,w.ground(u,v),v)
    if(forged){
      const bin=detailFrame(batch,spot,-a,w.ground)
      bin.block([0,.47,0],.36,.38,.335,0x737979)
      bin.block([0,.653,0],.384,.031,.362,0x595d5a)
      bin.block([0,.67,0],.332,.006,.313,0x232524)
      for(const t of [-.2,.2]){
        bin.block([t,.302,0],.024,.64,.026,patina)
        bin.block([t,.026,0],.032,.04,.338,patina)
      }
      bin.block([0,.141,0],.402,.027,.03,patina)
      bin.shadow(0,0,.73)
    }else drawProp(batch,{id:'seat/'+seed,kind:'waste_basket',angle:-a,p:[spot]},w.ground,lod)
    blocks.push([u,v,.24,.08])
    batch.endProp?.(blocks,blocks.length-1)
    break
  }
}
