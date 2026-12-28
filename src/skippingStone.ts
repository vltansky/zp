import type {Player} from './motion.ts'
import type {World} from './geography.ts'

function openWater(w:World,x:number,z:number,y:number){
  return w.wet(x,z,y)&&!w.pierStep(x,z)&&w.riverside(x,z)
}

// Aim along the view, with a low sidearm release. The first contact is
// eight metres out, so looking down at the ripples doesn't spoil the throw.
export function stoneTarget(p:Player){
  if(p.drive||p.seat||p.swim||p.trip||p.ride||p.passage||p.roof||p.craft?.active||
    p.inClub||p.belowStreet||p.vault||p.clubAction||Math.abs(p.vertical)>.05)return
  const u=Math.sin(p.yaw),v=-Math.cos(p.yaw),x=p.x+8*u,z=p.z+8*v,w=p.world
  if(!openWater(w,x,z,p.y))return
  const surface=w.height(x,z),drop=p.y+1.1-surface
  if(drop<.6||drop>3.5)return
  const speed=16,time=8/speed,up=4.905*time-drop/time
  for(let i=1;i<16;i++){
    const t=i*time/16,a=p.x+u*speed*t,b=p.z+v*speed*t
    if(w.ground(a,b,p.y)>p.y+1.1+t*(up-4.905*t)||!p.free(a,b,false,p.yaw,true))return
  }
  return {u,v,speed,up}
}

export class SkippingStone{
  x=0;y=0;z=0
  private flight?:ReturnType<typeof stoneTarget>
  get airborne(){return !!this.flight}
  throw(p:Player){
    if(this.flight)return false
    this.flight=stoneTarget(p)
    if(!this.flight)return false
    this.x=p.x;this.y=p.y+1.1;this.z=p.z
    return true
  }
  step(w:World,dt:number,splash:(x:number,y:number,z:number,power:number)=>void){
    const f=this.flight
    if(!f)return
    // Short steps catch narrow banks and keep the last hops at low frame rates.
    while(dt>1e-9){
      const t=Math.min(dt,1/120)
      dt-=t
      this.x+=f.u*f.speed*t;this.z+=f.v*f.speed*t
      this.y+=t*(f.up-4.905*t);f.up-=9.81*t
      const surface=w.height(this.x,this.z)
      if(this.y>surface+1e-6)continue
      if(!openWater(w,this.x,this.z,surface)||Math.abs(this.y-surface)>.25){
        this.flight=undefined
        return
      }
      this.y=surface
      splash(this.x,surface,this.z,f.speed*.17)
      if(f.speed<7||-f.up>f.speed*.5){
        this.flight=undefined
        return
      }
      f.up=-f.up*.69
      f.speed*=.81
    }
  }
}
