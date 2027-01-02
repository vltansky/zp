import * as T from 'three'
import {device} from './deviceProfile.ts'
import {size} from './grid.ts'
import {nightPower} from './lampGlow.ts'
import {top} from './boxProjection.ts'
import type {World} from './geography.ts'

// Asphalt seen at a low angle mirrors a lamp as a long soft streak that runs
// towards the eye, and lacquer as a small hot point. The four-light pool ends
// 20 m from a pole, so a lit avenue had neither. The fixtures ahead of the
// camera are handed to the road and car shaders as plain numbers: no scene
// light, no texture and no extra pass.
export const streakSlots=device.mobile?4:8
const reach=130
// A turning camera must fade a lamp out before its slot goes to another one.
const fade=22
const lamps=Array.from({length:streakSlots},()=>new T.Vector4())
// xyz is the fixture, w its strength. Strongest first, zero ends the list.
export const streakUniforms={streakLamps:{value:lamps}}

interface Lamp {x:number;y:number;z:number;power:number;rank:number;open:number;seen:number}
let source:readonly number[]|undefined
let near:Lamp[]=[]
const centre=new T.Vector2(Infinity,Infinity)
const forward=new T.Vector3()

// Metres to the lamp, stretched towards the sides and the back: only a lamp
// ahead of the eye leaves a streak on the road in view.
export function lampRank(dx:number,dz:number,fx:number,fz:number){
  const d=Math.sqrt(dx*dx+dz*dz)
  return d*(1+1.6*(1-T.MathUtils.smoothstep((dx*fx+dz*fz)/(d+.01),-.2,.75)))
}

// One pole carries the road lamp and up to three heads over the pavement. They
// share a streak, or two near poles would take every slot.
export function lampPoles(heads:readonly number[],x:number,z:number,far:number){
  const poles:{x:number;y:number;z:number;power:number}[]=[]
  for(let i=0;i<heads.length;i+=4){
    const [hx,hy,hz]=[heads[i],heads[i+1],heads[i+2]],power=heads[i+3]<0?.2:1
    if(Math.hypot(hx-x,hz-z)>far)continue
    const pole=poles.find(p=>Math.hypot(p.x-hx,p.z-hz)<6)
    if(!pole)poles.push({x:hx,y:hy,z:hz,power})
    else if(power>pole.power)Object.assign(pole,{x:hx,y:hy,z:hz,power})
  }
  return poles
}

// Without this a yard would mirror the lamps of the avenue behind the house.
export function lampHidden(world:Pick<World,'near'|'height'>,ex:number,ey:number,ez:number,lamp:{x:number;y:number;z:number}){
  const dx=lamp.x-ex,dz=lamp.z-ez,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(size/2)))
  const x0=Math.min(ex,lamp.x),x1=Math.max(ex,lamp.x),z0=Math.min(ez,lamp.z),z1=Math.max(ez,lamp.z)
  let last
  for(let s=0;s<=steps;s++){
    const cell=world.near(ex+dx*s/steps,ez+dz*s/steps)
    if(cell===last)continue
    last=cell
    for(const wall of cell.walls){
      let ax=Infinity,bx=-Infinity,az=Infinity,bz=-Infinity
      for(const [x,z] of wall.p){ax=Math.min(ax,x);bx=Math.max(bx,x);az=Math.min(az,z);bz=Math.max(bz,z)}
      if(bx<x0||ax>x1||bz<z0||az>z1)continue
      for(let i=0,j=wall.p.length-1;i<wall.p.length;j=i++){
        const [px,pz]=wall.p[j],ux=wall.p[i][0]-px,uz=wall.p[i][1]-pz,den=dx*uz-dz*ux
        if(Math.abs(den)<1e-9)continue
        const t=((px-ex)*uz-(pz-ez)*ux)/den,u=((px-ex)*dz-(pz-ez)*dx)/den
        if(t>.01&&t<.99&&u>=0&&u<=1&&ey+(lamp.y-ey)*t<world.height(px,pz)+top(wall))return true
      }
    }
  }
  return false
}

let turn=0
const ranked:Lamp[]=[]
export function updateLampStreaks(heads:readonly number[],camera:T.Camera,world:Pick<World,'near'|'height'>){
  if(nightPower.value<.001){
    if(lamps[0].w)for(const lamp of lamps)lamp.w=0
    return
  }
  const e=camera.matrixWorld.elements,x=e[12],y=e[13],z=e[14]
  if(heads!==source||(x-centre.x)**2+(z-centre.y)**2>24*24){
    // A streamed page replaces the list. Keep what is known of lamps that stay.
    const known=new Map<string,Lamp>()
    for(let i=0;i<near.length;i++){const l=near[i];known.set(`${l.x},${l.z}`,l)}
    source=heads;centre.set(x,z)
    near=lampPoles(heads,x,z,reach+24).map(pole=>{
      const old=known.get(`${pole.x},${pole.z}`)
      return {...pole,rank:0,open:old?.open??-1,seen:old?.seen??-1}
    })
  }
  forward.set(-e[8],0,-e[10])
  if(forward.lengthSq()<1e-6)forward.set(e[4],0,e[6])
  forward.normalize()
  // Only the top streakSlots+1 lamps are consumed; select in O(N) without sorting all poles.
  const want=streakSlots+1,fx=forward.x,fz=forward.z
  let found=0
  for(let j=0;j<near.length;j++){
    const lamp=near[j],r=lamp.rank=lampRank(lamp.x-x,lamp.z-z,fx,fz)
    if(found===want&&r>=ranked[found-1].rank)continue
    let k=found<want?found++:found-1
    while(k>0&&r<ranked[k-1].rank){ranked[k]=ranked[k-1];k--}
    ranked[k]=lamp
  }
  // Walls move past slowly, so one known lamp is checked again per frame.
  // A lamp that has just come into range is checked at once.
  turn=(turn+1)%streakSlots
  const limit=found>streakSlots?Math.min(reach,ranked[streakSlots].rank):reach
  // At dusk the sky still outshines a mirrored lamp. The shaders multiply by
  // nightPower once more, so a streak grows later than the light of its lamp.
  const dusk=nightPower.value
  for(let i=0;i<streakSlots;i++){
    const lamp=i<found?ranked[i]:undefined,slot=lamps[i]
    if(!lamp||lamp.rank>=limit){slot.w=0;continue}
    if(lamp.seen<0||i===turn)lamp.seen=lampHidden(world,x,y,z,lamp)?0:1
    lamp.open=lamp.open<0?lamp.seen:lamp.open+T.MathUtils.clamp(lamp.seen-lamp.open,-.08,.08)
    // A zero would end the list for the lamps behind this one.
    slot.set(lamp.x,lamp.y,lamp.z,Math.max(1e-4,dusk*lamp.power*lamp.open*T.MathUtils.smoothstep(limit-lamp.rank,0,fade)))
  }
}

export const streakHead=`uniform vec4 streakLamps[${streakSlots}];\n`

// Goes after the direct lights. `mask` is the share of smooth road, `lobe`
// the spread of its microscopic slopes: small for a worn or wet track.
// The lamps close by already shine through the pool, hence the wide falloff.
// A half vector close to the normal at a low angle stretches the lobe along
// the line to the eye by itself, as it does on a real road.
export const roadStreaks=(mask:string,lobe:string)=>`
 if(nightPower>.001&&streakLamps[0].w>0.&&inProbe<.5){
   float streakMask=${mask};
   if(streakMask>.01){
     vec3 streakEye=normalize(cameraPosition-terrainPosition);
     vec3 streakUp=transformDirectionByInverseViewMatrix(normal,viewMatrix);
     float streakLobe=${lobe},streak=0.;
     streakLobe*=streakLobe;
     for(int i=0;i<${streakSlots};i++){
       vec4 lamp=streakLamps[i];
       if(lamp.w<=0.)break;
       vec3 beam=lamp.xyz-terrainPosition;
       float span=dot(beam,beam);
       beam*=inversesqrt(span);
       vec3 bend=normalize(beam+streakEye);
       float rise=max(.02,dot(bend,streakUp)),meet=max(.05,dot(beam,bend)),away=1.-meet;
       rise*=rise;
       float mirror=.04+.96*away*away*away*away*away;
       streak+=lamp.w*mirror*exp((1.-1./rise)/streakLobe)/(rise*rise*meet*meet)*max(0.,dot(beam,streakUp))/(span+400.);
     }
     reflectedLight.directSpecular+=vec3(1.,.53,.21)*(14.*nightPower*streakMask*exposure*streak/streakLobe);
   }
 }
`

// `ray` is the mirrored view ray in world space. A tight core reads as the
// lamp itself, a wide skirt as its spread over polished but imperfect lacquer.
export const coatLamps=`
  if(nightPower>.001&&streakLamps[0].w>0.){
    vec3 coatPoint=carWorld();
    float coatGlint=0.;
    for(int i=0;i<${streakSlots};i++){
      vec4 lamp=streakLamps[i];
      if(lamp.w<=0.)break;
      vec3 beam=lamp.xyz-coatPoint;
      float span=dot(beam,beam),off=dot(ray,beam)*inversesqrt(span)-1.;
      coatGlint+=lamp.w*(exp(off*900.)+.07*exp(off*48.))*600./(span+600.);
    }
    outgoingLight+=vec3(1.,.66,.34)*(12.*nightPower*coatGlint*(.05+.5*edge+fresnel)*(1.-.85*grime)*(1.-.6*worn)*specOpen);
  }
`
