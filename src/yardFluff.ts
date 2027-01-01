import {distance,nearest,size,key,type Cell,type Edge,type World} from './geography.ts'
import {fluffSupply} from './streetSpecies.ts'
import {returnTime,type burnTrail} from './poplarBurn.ts'
import {calm} from './poplarPlan.ts'
import {terrainY,terrainStep} from './lawnField.ts'

/** How much dry fluff lies on the ground: the menu switch times the weather. */
export const groundFluff={value:1}
const verge=18
export const yardPages=new WeakMap<Cell,{cover:Uint8Array;quiet:Uint8Array}>()
// A camera-local window into world-space burn history. Four bits per metre
// leave room for the ground material's other uniforms without a new sampler.
const side=48
export const ashes={value:new Uint32Array(side*side/8)},ashOrigin={value:new Float32Array(3)}
export function ashWindow(trail:ReturnType<typeof burnTrail>,x:number,z:number){
  const origin=ashOrigin.value,bits=ashes.value
  origin[2]=0
  if(!trail.yard.size)return
  origin[0]=Math.round(x)-side/2
  origin[1]=Math.round(z)-side/2
  bits.fill(0)
  for(const b of trail.yard.values()){
    const i=Math.round(b.x)-origin[0],j=Math.round(b.z)-origin[1]
    if(i<0||i>=side||j<0||j>=side)continue
    const age=trail.now-trail.marks.get(b)!.start
    if(age<=0)continue
    const k=i+side*j,amount=smooth(age/.24)*smooth((returnTime-age)/45)
    bits[k>>3]|=Math.round(amount*15)<<((k&7)*4)
    origin[2]=1
  }
}
// A phone with the fewest uniforms WebGL2 allows keeps its ground and does
// without the burnt patches: together they would not fit its shader.
export const plainAshShader=`
uniform vec3 ashOrigin;
float ashAt(ivec2 p){return 0.;}
`
export const ashShader=`
uniform vec3 ashOrigin;
uniform highp uvec4 ashes[${side*side/32}];
float ashAt(ivec2 p){
  int k=p.x+p.y*${side};
  uint bits=ashes[k>>5][(k>>3)&3];
  return float((bits>>uint((k&7)*4))&15u)/15.;
}
`


// Match the broad patches of groundNoise in surface.ts. Fine fibres and
// individual grass blades are smaller than the interaction radius.
const fract=(x:number)=>x-Math.floor(x)
function hash(x:number,z:number){
  const a=fract(Math.fround(x*Math.fround(.1031))),b=fract(Math.fround(z*Math.fround(.1031)))
  const d=a*(b+33.33)+b*(a+33.33)+a*(a+33.33)
  return fract((a+b+2*d)*(a+d))
}
function smooth(t:number){
  t=Math.max(0,Math.min(1,t))
  return t*t*(3-2*t)
}
function noise(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j)
  return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
}
export function yardPile(w:World,x:number,z:number){
  const i=Math.floor(x/size),j=Math.floor(z/size),cell=w.cells.get(key(i,j))
  const page=cell&&yardPages.get(cell)
  if(!page)return false
  const {cover,quiet}=page,u=x-i*size,v=z-j*size,span=(size+2)*2
  const k=Math.floor((v+1)*2)*span+Math.floor((u+1)*2),turf=(cover[k]>>4)/15,hard=cover[k]&15
  const around=((cover[k-1]&15)+(cover[k+1]&15)+(cover[k-span]&15)+(cover[k+span]&15))/4
  const lip=(hard-around)/15
  if(!turf&&Math.abs(lip)<.02)return false
  const calmness=terrainY(u,v,size/terrainStep,n=>quiet[n]/255)
  const shelter=noise(x*.071+60,z*.071+60)*.65+noise(x*.29+8,z*.29+8)*.35
  const felt=turf*smooth((shelter-.42)/.24)*.8
  const drift=Math.max(smooth((lip-.02)/.38),.8*smooth((-lip-.08)/.37))*smooth((shelter-.3)/.25)
  const heap=Math.max(felt,drift)*smooth((calmness-.12)/.83)
  const clump=noise(x*.75+4,z*.75+4)*.4+noise(x*1.9,z*1.9)*.3+noise(x*5.3,z*5.3)*.3
  return heap*.93+(clump-.5)*1.3*smooth(heap/.25)>.52
}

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
  // Bake source density into the same field for aiming and rendering.
  for(let v=0;v<=steps;v++)for(let u=0;u<=steps;u++){
    const k=v*(steps+1)+u
    out[k]=Math.round(out[k]*(.36+.64*fluffSupply(x0+u*terrainStep,z0+v*terrainStep)))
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
   if(ashOrigin.z>0.&&fluff>0.&&camDist<22.&&all(lessThan(abs(st-ashOrigin.xy-24.),vec2(23.)))){
     vec2 cell=st-ashOrigin.xy;
     ivec2 p=ivec2(floor(cell));
     vec2 f=smoothstep(vec2(.24),vec2(.76),fract(cell));
     float scar=mix(mix(ashAt(p),ashAt(p+ivec2(1,0)),f.x),
                    mix(ashAt(p+ivec2(0,1)),ashAt(p+ivec2(1,1)),f.x),f.y);
     fluff*=1.-scar*(1.-smoothstep(18.,22.,camDist));
   }
   vec3 down=vec3(.54,.535,.515)*(.78+.44*lint);
   diffuseColor.rgb=mix(diffuseColor.rgb,down,fluff);
 }`
