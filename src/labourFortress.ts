import {hillPaving} from './places/entrances/labourPark.ts'
import * as T from 'three'
import type {Site} from './landmarks.ts'
import type {World} from './geography.ts'
import type {Point} from './types.ts'
import {texture} from './surface.ts'
import brick from '../assets/brick_wall_diffuse.webp'
import {wallRuns,wallRing,fortressTowers,fortressGate,cornerYaw,towerSize,towerHeight,
  wallHeight,wallThickness,merlonHeight} from './labourFortressPlan.ts'

const block=new T.BoxGeometry()
// The scan holds about 32 courses, so one repeat covers 2.4 m of wall.
// Project it in world space: the boxes are scaled per instance.
const masonry=new T.MeshStandardMaterial({map:texture(brick),roughness:.93})
masonry.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 vBrickPos;varying vec3 vBrickNormal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 brickPos=vec4(transformed,1.);
    vec3 brickNormal=objectNormal;
    #ifdef USE_INSTANCING
    brickPos=instanceMatrix*brickPos;
    brickNormal=mat3(instanceMatrix)*brickNormal;
    #endif
    vBrickPos=(modelMatrix*brickPos).xyz;
    vBrickNormal=normalize(mat3(modelMatrix)*brickNormal);
  `)
  s.fragmentShader='varying vec3 vBrickPos;varying vec3 vBrickNormal;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 brickN=normalize(vBrickNormal);
    vec2 across=normalize(vec2(-brickN.z,brickN.x)+vec2(1e-4,0.));
    vec2 brickUv=abs(brickN.y)>.7?vBrickPos.xz:vec2(dot(vBrickPos.xz,across),vBrickPos.y);
    diffuseColor*=texture2D(map,brickUv/2.4);
  `)
}
masonry.customProgramCacheKey=()=>'labour-fortress-brick'

// Weathered red brick from the undated Wikimapia photo of the ruin.
const reds=[0x9a5844,0x8f4f3c,0xa1604a,0x874836]
const tone=(i:number)=>reds[(i*7+3)%reds.length]

function gateGeometry(){
  const {width:w,depth:d}=fortressGate,h=fortressGate.height+sunk
  const shape=new T.Shape()
  shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(w/2,h);shape.lineTo(-w/2,h);shape.lineTo(-w/2,0)
  // The passage floor stays below grade, so the threshold never shows.
  const r=.66,spring=1.55+sunk,floor=.1,hole=new T.Path()
  hole.moveTo(-r,floor);hole.lineTo(r,floor);hole.lineTo(r,spring)
  hole.absarc(0,spring,r,0,Math.PI,false)
  hole.lineTo(-r,floor)
  shape.holes.push(hole)
  const geo=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:10})
  geo.translate(0,0,-d/2)
  return geo
}
let gate:T.BufferGeometry|undefined
const sunk=.4

const lowest=(w:World,ps:Point[])=>Math.min(...ps.map(p=>w.ground(...p)))

// Battlements: blocks of 0.6 m with 0.5 m gaps, centred on the run.
function merlons(s:Site,length:number,y:number,depth:number,seed:number){
  const count=Math.max(1,Math.floor((length+.5)/1.1))
  const start=-(count-1)*1.1/2
  for(let i=0;i<count;i++){
    // Some blocks in the photo are chipped down to the coping.
    if((seed+i*5)%11===4)continue
    s.put(start+i*1.1,y+merlonHeight/2,0,.6,merlonHeight,depth,tone(seed+i),block,masonry)
  }
}

export function drawFortress(w:World,s:Site){
  hillPaving(s,w.height)
  let seed=0
  for(const [a,b] of wallRuns()){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0])
    const mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    const base=lowest(w,[a,mid,b])-.4,top=Math.max(...[a,mid,b].map(p=>w.ground(...p)))+wallHeight
    s.at(mid[0],base,mid[1],yaw)
    s.put(0,(top-base)/2,0,len+.02,top-base,wallThickness,tone(seed++),block,masonry)
    s.put(0,top-base+.03,0,len+.04,.06,wallThickness+.06,0x7a4232,block,masonry)
    merlons(s,len,top-base+.06,wallThickness,seed++)
  }
  for(const k of fortressTowers){
    const p=wallRing[k],h=towerSize/2
    const base=lowest(w,[p,[p[0]-h,p[1]-h],[p[0]+h,p[1]+h],[p[0]-h,p[1]+h],[p[0]+h,p[1]-h]])-.4
    const rise=w.ground(...p)-base+towerHeight
    s.at(p[0],base,p[1],cornerYaw(k))
    s.put(0,rise/2,0,towerSize,rise,towerSize,tone(seed++),block,masonry)
    for(const [u,v] of [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]){
      const o=(towerSize-.6)/2
      s.put(u*o,rise+merlonHeight/2,v*o,.6,merlonHeight,.6,tone(seed+u+2*v),block,masonry)
    }
  }
  const g=wallRing[fortressGate.at],{width,depth,height}=fortressGate
  s.at(g[0],w.ground(...g)-sunk,g[1],cornerYaw(fortressGate.at))
  s.put(0,0,0,1,1,1,tone(5),gate??=gateGeometry(),masonry)
  for(const side of [-1,0,1])for(const face of [-1,1])
    s.put(side*(width/2-.35),height+sunk+merlonHeight/2,face*(depth/2-.3),.6,merlonHeight,.6,tone(side+face),block,masonry)
}
