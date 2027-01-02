import {key,size} from './grid.ts'
import {terrainStep} from './lawnField.ts'
import {Euler,type Matrix4,type Mesh} from 'three'
import type {World} from './geography.ts'
import type {Motorist} from './traffic.ts'

const angles=new Euler()
type Placed=Pick<Motorist,'x'|'z'|'u'|'v'>&{y?:number;lane?:Pick<Motorist['lane'],'road'>}
// A car on a street keeps its own level under a raised road deck. On a
// bridge lane, or without a lane, the top surface carries it. A bus the player
// took knows its own height.
const level=(w:World,{x,y,z,lane}:Placed)=>y!==undefined?y:lane&&!lane.road.bridge?w.height(x,z):undefined
// Both the cabin and people on its steps need the same axle heights.
// Sampling the ground under each passenger leaves them floating on slopes.
export function vehiclePose(out:Matrix4,w:World,car:Motorist){
  const {x,z,u,v}=car,y=level(w,car)
  const pitch=Math.atan2(w.ground(x+u*1.4,z+v*1.4,y,true)-w.ground(x-u*1.4,z-v*1.4,y,true),2.8)
  const roll=Math.atan2(w.ground(x+v*.85,z-u*.85,y,true)-w.ground(x-v*.85,z+u*.85,y,true),1.7)
  return out.makeRotationFromEuler(angles.set(roll,-Math.atan2(v,u),pitch,'YZX')).setPosition(x,w.ground(x,z,y,true)+.012,z)
}

// Front and rear contacts follow each model's actual hub positions in
// the garage. The collision envelope stays common to all passenger cars.
export const tracks=[[1.446,.966,.716],[1.285,1.28,.63],[1.17,1.15,.655],[1.25,1.12,.716],
  [1.409,.999,.70],[1.436,1.037,.66],[1.335,1.155,.72],[1.1625,.9975,.614],[1.155,.868,.576],
  [1.28,1.24,.695],[1.32,1.16,.725],[1.33,1.37,.753],[1.56,1.44,.817],[.7,.7,0],
  [1.533,1.297,.76],[1.48,1.366,.812]] as const

// Only bare terrain uses the streamed triangles. Keep the collision floor
// on elevated decks and during page replacement. Never retain an evicted page.
type RoadPages=ReadonlyMap<number,{ground:Pick<Mesh,'geometry'>}>
const tileCols=size/terrainStep
export function tyreSurface({pages,world}:{pages:RoadPages;world:World}){
  return (x:number,z:number,previous:number)=>{
    const floor=world.ground(x,z,previous,true)
    const i=Math.floor(x/size),j=Math.floor(z/size)
    const positions=pages.get(key(i,j))?.ground.geometry.attributes.position
    if(!positions)return floor
    const u=(x-i*size)/terrainStep,v=(z-j*size)/terrainStep,ti=Math.floor(u),tj=Math.floor(v)
    const a=u-ti,b=v-tj,k=tj*(tileCols+1)+ti,arr=positions.array,s=positions.itemSize
    const y=a+b<=1?arr[k*s+1]*(1-a-b)+arr[(k+1)*s+1]*a+arr[(k+tileCols+1)*s+1]*b:
      arr[(k+tileCols+2)*s+1]*(a+b-1)+arr[(k+1)*s+1]*(1-b)+arr[(k+tileCols+1)*s+1]*(1-a)
    return Math.abs(y-floor)>.002&&world.height(x,z)===floor?y:floor
  }
}

// The playable 968M follows the Nexia. Traffic has three extra models in
// between. The 965 and the Lanos come next: only the player drives them.
// The VIP BMW and Audi close the list.
export const garageFleet=[0,1,2,3,7,8,9,14,15] as const
// What others can be seen in: the garage, then the bodies taken from the street,
// the 2104, the 2101, the Octavia, the Aveo, the police car and the ambulance.
// Only append: the places travel online, see sharedRide.ts.
export const playerFleet=[...garageFleet,4,5,6,10,11,12] as const
// Upper end of each model's share of `shape`, paired with the stable traffic ID below.
const bands=[.22,.47,.61,.74,.78,.87,.93,.975,1]
const streetModels=[0,1,2,3,10,4,5,6,7]
export function movingModel(shape:number){
  // npcSync transmits shape to the nearest thousandth and caps it at .999.
  // Use that same precision locally at the boundaries between two bodies.
  const value=Math.min(.999,Math.round(shape*1000)/1000)
  return streetModels[bands.findIndex(end=>value<end)]??-1
}
export const markLift=.007

export type Surface=ReturnType<typeof tyreSurface>
export class WheelSupport{
  pitch=0
  bank=0
  height=0
  twist=0
  private fl=0
  private fr=0
  private rl=0
  private rr=0
  copy(src:WheelSupport){
    this.pitch=src.pitch;this.bank=src.bank;this.height=src.height;this.twist=src.twist
    this.fl=src.fl;this.fr=src.fr;this.rl=src.rl;this.rr=src.rr
  }
  contact(axle:number,side:number){
    return (axle>0?(side<0?this.fl:this.fr):(side<0?this.rl:this.rr))+markLift
  }
  fit(ground:Surface,x:number,y:number,z:number,u:number,v:number,model:number,clearance=0){
    const [front,rear,half]=tracks[model],base=front+rear
    const fl=ground(x+u*front+v*half,z+v*front-u*half,y)
    const fr=half===0?fl:ground(x+u*front-v*half,z+v*front+u*half,y)
    const rl=ground(x-u*rear+v*half,z-v*rear-u*half,y)
    const rr=half===0?rl:ground(x-u*rear-v*half,z-v*rear+u*half,y)
    // Shadows follow the road even when the suspension hits its travel limit.
    this.fl=fl;this.fr=fr;this.rl=rl;this.rr=rr
    // A rigid chassis spans the two axles. On a crest the centre of the
    // road is above that chord, and the origin is rarely midway between hubs.
    const nose=(fl+fr)/2,tail=(rl+rr)/2
    this.pitch=Math.atan2(nose-tail,base)
    this.bank=half===0?0:Math.atan2((fr-fl+rr-rl)*Math.cos(this.pitch),4*half)
    // The remaining error after fitting a plane has opposite signs on
    // adjacent wheels. Limit cross-axle travel to the arch clearance.
    this.twist=Math.max(-.04,Math.min(.04,(fl-fr-rl+rr)/4))
    // A wide tread meets the uphill edge before its centre. The diagonal
    // mesh fixture bounds this allowance at half the travel (20 mm).
    this.height=(nose*rear+tail*front)/base+Math.max(clearance,Math.abs(this.twist)*.5)
  }
}

export function trafficCarPose(out:Matrix4,w:World,car:Placed,model:number,road:Surface=(x,z,y)=>w.ground(x,z,y,true),support=new WheelSupport()){
  const {x,z,u,v}=car
  support.fit(road,x,w.ground(x,z,level(w,car),true),z,u,v,model,.012)
  return out.makeRotationFromEuler(angles.set(-support.bank,-Math.atan2(v,u),support.pitch,'YZX')).setPosition(x,support.height,z)
}

// Distant passenger cars past wheel-tilt visibility use one centre ground
// sample instead of five world.ground + four terrainY wheel fits.
export function trafficCarPoseFast(out:Matrix4,w:World,car:Placed,support:WheelSupport){
  const {x,z,u,v}=car
  const y=w.ground(x,z,level(w,car),true)+.012
  support.height=y;support.pitch=0;support.bank=0;support.twist=0
  return out.makeRotationY(-Math.atan2(v,u)).setPosition(x,y,z)
}
