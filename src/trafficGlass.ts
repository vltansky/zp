import {Vector4,Color} from 'three'
import {coatOf,factory,hexOf} from './carCoat.ts'
import {playerFleet} from './vehiclePose.ts'
import type {Player} from './motion.ts'

// Keep the closest cars, including cars behind the camera. The fleet has
// already solved the deck height and paint for each one before culling.
const limit=4
const vectors=()=>({value:Array.from({length:limit},()=>new Vector4())})
export const trafficGlass={
  glassCount:{value:0},glassCars:vectors(),glassAxes:vectors(),glassPaint:vectors(),
  glassNight:{value:0}
}
const {glassCars,glassAxes,glassPaint,glassCount}=trafficGlass
const distances=new Float32Array(limit)
let slots=0
// The menu keeps the two VIP cars last, `playerFleet` has them after the garage.
// The police car and the ambulance are white.
export const enamels=[...factory.slice(0,7),...factory.slice(11),...factory.slice(7,11)].map(([,n])=>new Color(n))
while(enamels.length<playerFleet.length)enamels.push(new Color(0xf1f1ec))
const own=new Color()
export function beginGlass(enabled:boolean,night:number,p?:Player){
  glassCount.value=0
  trafficGlass.glassNight.value=night
  slots=enabled?limit:0
  if(!enabled||!p?.drive||p.rollHit?.air)return
  const hex=hexOf(coatOf(p))
  glassCar(0,p.x,p.y,p.z,Math.sin(p.yaw),-Math.cos(p.yaw),hex===undefined?enamels[p.model]:own.setHex(hex),p.braking,p.speed,true)
}
export function glassCar(range:number,x:number,y:number,z:number,u:number,v:number,paint:Color,braking:boolean,speed:number,driver=false){
  if(!slots||range>=34)return
  let i=glassCount.value
  if(i===slots){
    i=0
    for(let j=1;j<slots;j++)if(distances[j]>distances[i])i=j
    if(distances[i]<=range)return
  }else glassCount.value++
  distances[i]=range
  glassCars.value[i].set(x,y,z,1-Math.max(0,range-26)/8)
  glassAxes.value[i].set(u,v,braking?1:0,speed)
  glassPaint.value[i].set(paint.r,paint.g,paint.b,driver?0:1)
}

// Intersect the reflected ray with a low body and a narrower glazed cabin.
// This stays live between street captures and needs no additional sampler.
export const glassMotion=`
  uniform int glassCount;
  uniform vec4 glassCars[4],glassAxes[4],glassPaint[4];
  uniform float glassNight;
  float shellHit(vec3 p,vec3 inv,vec3 halfSize){
    vec3 t=-p*inv,w=abs(inv)*halfSize;
    vec3 a=t-w,b=t+w;
    float nearHit=max(max(a.x,a.y),a.z);
    return nearHit>.02&&nearHit<min(min(b.x,b.y),b.z)?nearHit:100.;
  }
  // Clip the cabin against the raked windscreen and the side glass.
  float cabinHit(vec3 p,vec3 d,vec3 inv){
    vec3 t=-p*inv,w=abs(inv)*vec3(1.29,.24,.78);
    vec3 a=t-w,b=t+w;
    float lo=max(max(a.x,a.y),a.z),hi=min(min(b.x,b.y),b.z);
    if(lo>=hi)return 100.;
    vec4 slope=vec4(1.1,.55,.31,.31);
    vec4 room=vec4(1.29,1.29,.78,.78)-vec4(p.x,-p.x,p.z,-p.z)-slope*(p.y+.24);
    vec4 rate=vec4(d.x,-d.x,d.z,-d.z)+slope*d.y;
    vec4 entry=-room/max(-rate,vec4(.00001)),exitAt=room/max(rate,vec4(.00001));
    // A ray starting outside a pane can still enter it.
    entry=mix(entry,vec4(-100.),greaterThanEqual(rate,vec4(0.)));
    exitAt=mix(exitAt,vec4(100.),lessThan(rate,vec4(0.)));
    lo=max(lo,max(max(entry.x,entry.y),max(entry.z,entry.w)));
    hi=min(hi,min(min(exitAt.x,exitAt.y),min(exitAt.z,exitAt.w)));
    return lo>.02&&lo<hi?lo:100.;
  }
  vec3 inTraffic(vec3 base,vec3 eye,vec3 dir,bool mirrorView){
    float closest=38.;
    vec3 shade=base;
    for(int i=0;i<4;i++){
      if(i>=glassCount)break;
      if(mirrorView&&glassPaint[i].w<.5)continue;
      vec3 offset=eye-glassCars[i].xyz-vec3(0.,.72,0.);
      float along=-dot(offset,dir);
      if(along<0.||along>closest+2.4||dot(offset,offset)-along*along>5.4)continue;
      vec2 axis=glassAxes[i].xy,side=vec2(-axis.y,axis.x);
      vec3 p=vec3(dot(offset.xz,axis),offset.y,dot(offset.xz,side));
      vec3 d=vec3(dot(dir.xz,axis),dir.y,dot(dir.xz,side));
      vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))/max(abs(d),vec3(.0001));
      float body=shellHit(p+vec3(0.,.15,0.),inv,vec3(2.,.36,.84));
      float roof=cabinHit(p+vec3(.12,-.44,0.),d,inv);
      float t=min(body,roof);
      if(t>=closest)continue;
      closest=t;
      vec3 hit=p+t*d;
      vec3 paint=glassPaint[i].rgb*(1.-.84*glassNight);
      vec3 car=paint*(.52+.4*step(.19,hit.y))+.022;
      if(roof<body&&hit.y<.63&&abs(hit.x+.16)>.055)
        car=mix(vec3(.018,.034,.052),base,.19);
      if(body<=roof){
        float wheel=length(vec2(abs(hit.x)-1.22,hit.y+.42));
        if(wheel<.31)car=vec3(wheel<.16?.13:.012);
        if(abs(hit.x)>1.97){
          if(hit.y<-.22||(hit.x>0.&&abs(hit.z)<.39&&abs(hit.y+.08)<.09))car*=.24;
          if(abs(hit.y+.28)<.049&&abs(hit.z)<.24)car=vec3(.38);
        }
        if(abs(hit.x)>1.97&&abs(hit.y+.08)<.1&&abs(abs(hit.z)-.6)<.16)
          car=hit.x>0.?vec3(1.,.88,.68)*(.32+3.*glassNight):vec3(1.,.024,.009)*(.25+glassNight+2.*glassAxes[i].z);
      }
      shade=mix(base,car,glassCars[i].w);
    }
    return shade;
  }`
