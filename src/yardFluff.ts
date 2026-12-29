import {distance,nearest,size,type Edge,type World} from './geography.ts'
import {calm} from './poplarPlan.ts'
import {terrainStep} from './lawnField.ts'

/** How much dry fluff lies on the ground: the menu switch times the weather. */
export const groundFluff={value:1}
const verge=18

// Traffic keeps the verge of a busy street clean. Baked beside the lamp light
// in the ground worker, so neither frame nor fragment looks for roads.
export function quietGrid(w:World,i:number,j:number){
  const steps=size/terrainStep,x0=size*i,z0=size*j,out=new Uint8Array((steps+1)**2).fill(255)
  const busy=new Set<Edge>()
  // Both pages of a seam need the roads just beyond it.
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)
    for(const e of w.at(a,b).edges)if(calm(e.r)<1)busy.add(e)
  for(const {a,b,r} of busy){
    const reach=r.w/2+verge,least=calm(r)
    const from=(p:number,q:number,o:number)=>Math.max(0,Math.ceil((Math.min(p,q)-reach-o)/terrainStep))
    const to=(p:number,q:number,o:number)=>Math.min(steps,Math.floor((Math.max(p,q)+reach-o)/terrainStep))
    for(let v=from(a[1],b[1],z0);v<=to(a[1],b[1],z0);v++)for(let u=from(a[0],b[0],x0);u<=to(a[0],b[0],x0);u++){
      const x=x0+u*terrainStep,z=z0+v*terrainStep
      const t=Math.max(0,Math.min(1,(distance([x,z],nearest(x,z,a,b))-r.w/2)/verge))
      const k=v*(steps+1)+u
      out[k]=Math.min(out[k],Math.round(255*(least+(1-least)*t*t*(3-2*t))))
    }
  }
  return out
}

// Fluff lies the way wind leaves it: a felt between the blades of a sheltered
// lawn, and a torn drift where grass or a wall stops it on the asphalt. It is
// part of the ground, so it never appears as the player comes near. Reads the
// names of surface.ts; a coarse level of the mask tells how close an edge is.
export const fluffGround=`
 float fluff=0.;
 if(groundFluff>0.&&quietGround>.12&&water<.4&&camDist<260.){
   vec3 around=textureLod(map,vMapUv,log2(maskSide/128.)+.15).rgb;
   float turf=clamp(m.r,0.,1.),hard=clamp(m.g+m.b,0.,1.);
   // Against its own surroundings, so a lane of mixed surface has no edge.
   float lip=hard-clamp(around.g+around.b,0.,1.);
   float near=1.-smoothstep(18.,60.,camDist);
   // Some corners collect it, others are blown clean.
   float shelter=groundNoise(st*.071+60.)*.65+groundNoise(st*.29+8.)*.35;
   float clump=groundNoise(st*.75+4.)*.4+groundNoise(st*1.9)*.3+groundNoise(st*5.3)*.3;
   // Threads and crumbs, a centimetre or three across.
   float lint=mix(.5,groundNoise(st*15.)*.45+groundNoise(st*38.)*.55,near);
   float felt=turf*smoothstep(.42,.66,shelter)*.8;
   float drift=max(smoothstep(.02,.4,lip),.8*smoothstep(.08,.45,-lip))*smoothstep(.3,.55,shelter);
   float heap=max(felt,drift)*smoothstep(.12,.95,quietGround);
   fluff=smoothstep(.5,.78,heap*.93+(clump-.5)*1.3*smoothstep(0.,.25,heap)+(lint-.5)*.5);
   // Blades and broad leaves stand above the felt and part it.
   float leaves=smoothstep(.42,.6,groundNoise(st*vec2(8.,6.)+2.)*.5+groundNoise(st*21.+9.)*.5);
   fluff*=1.-turf*mix(.5,.92*leaves,near);
   fluff*=groundFluff*.9*(1.-.7*marking);
   vec3 down=vec3(.54,.535,.515)*(.78+.44*lint);
   diffuseColor.rgb=mix(diffuseColor.rgb,down,fluff);
 }`
