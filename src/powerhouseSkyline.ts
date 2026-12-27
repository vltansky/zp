import {ShapeUtils,Vector2} from 'three'
import type {World} from './geography.ts'
import type {Point} from './types.ts'
import {damFootprint} from './dniproHesFootprint.ts'
import {eastPowerhouseId} from './dniproHesPlan.ts'
import {powerhousePlan} from './powerhousePlan.ts'

// Use the spillway draw and its depth mapping. Negative station.z selects
// a hall instead of a gate. One continuous face avoids box ends at windows.
export function appendHalls(w:World,vertices:number[],coords:number[],indices:number[]){
  const tail=w.city.river?.levels[0]??14.5
  function hall(ring:Point[],west:boolean){
    const {roof,deck,bays,lower,upper}=powerhousePlan(ring,tail,west)
    const levels=[tail-2.4,deck,lower,upper,roof+.31,roof+.99]
    // The spillway is double sided, but the opposing wall of a narrow hall
    // can share its front depth. Wind both rings outward for face rejection.
    const outline=ring.map(([x,z])=>new Vector2(x,z))
    const reverse=!ShapeUtils.isClockWise(outline)
    const rim:number[]=[]
    for(const [i,[x,z]] of ring.entries()){
      const [a,b]=ring[(i+1)%ring.length]
      const length=Math.hypot(a-x,b-z)
      rim.push(vertices.length/3+8)
      const count=bays(length),kind=west?-1:-2
      for(const [k,y] of levels.entries()){
        const j=vertices.length/3
        vertices.push(x,y,z,a,y,b)
        coords.push(0,k,kind,count,k,kind)
        if(!k)continue
        if(reverse)indices.push(j-2,j,j-1,j,j+1,j-1)
        else indices.push(j-2,j-1,j,j,j-1,j+1)
      }
    }
    for(const [a,b,c] of ShapeUtils.triangulateShape(outline,[]))indices.push(rim[a],rim[c],rim[b])
  }
  hall(damFootprint.slice(44,50),true)
  const east=w.city.buildings.find(b=>b.id===eastPowerhouseId)
  if(east)hall(east.p,false)
}

export const hallGlazing=`
vec3 hallColor(vec2 uv,bool west){
  vec2 px=max(fwidth(uv),vec2(.0001));
  vec3 wall=west?vec3(.55,.254,.162):vec3(.57,.52,.45);
  float edge=abs(fract(uv.x+.5)-.5);
  float pier=1.-smoothstep(.077-.5*px.x,.077+.5*px.x,edge);
  vec2 panes=uv*vec2(6.,3.);
  vec2 line=abs(fract(panes+.5)-.5);
  vec2 aa=px*vec2(3.,1.5);
  vec2 frame=1.-smoothstep(vec2(.046)-aa,vec2(.046)+aa,line);
  frame=mix(frame,vec2(.092),smoothstep(.18,.5,aa));
  vec3 glass=mix(vec3(.055,.11,.14),vec3(.15,.24,.29),clamp(uv.y-2.,0.,1.));
  glass*=1.-.54*max(frame.x,frame.y);
  if(!west){
    float distanceToBar=min(abs(uv.y-2.436),abs(uv.y-2.891));
    glass=mix(glass,wall,1.-smoothstep(.024-.5*px.y,.024+.5*px.y,distanceToBar));
  }
  if(uv.y<1.)return vec3(.235,.207,.17)*(.75+.25*pier);
  if(uv.y>=4.)return vec3(.31,.28,.23);
  if(uv.y<2.||uv.y>=3.)return wall;
  return mix(glass,wall,pier);
}
`
