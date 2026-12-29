import {MathUtils,Vector4} from 'three'
import type {Player} from './motion.ts'
import type {Motorist} from './traffic.ts'
import {beamLevel,nightPower} from './lampGlow.ts'

export const roomSeconds={value:0}
type Position={x:number;z:number}
const pair=()=>({value:[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]})
export const spillUniforms={beamSources:pair(),brakeSources:pair(),spillAxes:pair()}

// The two nearest passing cars share the wall budget. The player's real
// spotlight already lights the facade. Reserve one brake slot for the driver.
export function streetSpill(eye:Position,cars:Motorist[],p:Player,dt:number,enabled:boolean){
  if(enabled)roomSeconds.value+=dt
  const {beamSources:{value:beams},brakeSources:{value:brakes},spillAxes:{value:axes}}=spillUniforms
  beams[0].w=beams[1].w=brakes[0].w=brakes[1].w=0
  if(!enabled)return
  const level=beamLevel(nightPower.value),red=.18+nightPower.value*1.6
  let first:Motorist|undefined,second:Motorist|undefined,stop:Motorist|undefined
  let a=900,b=900,c=900,r=400,next=400
  for(const car of cars){
    if(car.service||(level<=.03&&!car.braking))continue
    const dx=eye.x-car.x,dz=eye.z-car.z,d=dx*dx+dz*dz
    if(d<a){c=b;b=a;second=first;a=d;first=car}
    else if(d<b){c=b;b=d;second=car}
    else if(d<c)c=d
    if(car.braking){
      if(d<r){next=r;r=d;stop=car}
      else if(d<next)next=d
    }
  }
  // Fade competing sources before their slots change hands.
  if(level>.03){
    for(let i=0;i<2;i++){
      const car=i?second:first
      if(!car)break
      const {x,z,u,v}=car
      const fade=MathUtils.smoothstep(Math.sqrt(c)-Math.sqrt(i?b:a),0,3)
      beams[i].set(x+2*u,p.world.height(x,z)+.65,z+2*v,level*fade)
      axes[i].setX(u).setY(v)
    }
  }
  if(stop){
    const {x,z,u,v}=stop
    const fade=MathUtils.smoothstep(Math.sqrt(next)-Math.sqrt(r),0,2)
    brakes[0].set(x-2*u,p.world.height(x,z)+.66,z-2*v,red*fade)
    axes[0].z=-u;axes[0].w=-v
  }
  if(p.drive&&p.braking){
    const u=-Math.sin(p.yaw),v=Math.cos(p.yaw)
    brakes[1].set(p.x+2*u,p.y+.66,p.z+2*v,red)
    axes[1].z=u;axes[1].w=v
  }
}

// Added to vertex irradiance before interpolation. Keep a cutoff above the
// bonnet and reject the reverse side of each wall or following vehicle.
export function spillShader(wall:boolean){
  const sources=wall?'beamSources':'brakeSources'
  return `
  uniform vec4 ${sources}[2],spillAxes[2];
  float spillAt(vec3 point,vec3 n,vec4 source,vec2 axis){
    vec3 delta=point-source.xyz;
    float along=dot(delta.xz,axis);
    if(along<.12||along>${wall?'22.':'7.'}||abs(delta.y)>2.6)return 0.;
    float side=abs(dot(delta.xz,vec2(axis.y,-axis.x)));
    float cone=1.-smoothstep(.7,${wall?'1.5+.58*along':'1.35+.32*along'},side);
    float vertical=1.-smoothstep(.35,2.6,abs(delta.y));
    float facing=max(0.,-dot(n,delta))*inversesqrt(dot(delta,delta)+.01);
    return source.w*cone*vertical*facing*(1.-smoothstep(${wall?'7.,22.':'1.,7.'},along));
  }
  `
}
