import {distance,isDrive,isRail,nearest,type Cell,type Edge,type World} from './geography.ts'
import type {Point} from './types.ts'

// Use the same six-metre panels and support exclusions as the street mesh.
// Unlike streamed furniture, a pier has a top and must never block its track.
export function railSupport(c:Cell,e:Edge,j:number,mid:Point,clear:number){
  if(clear<=2.2||c.edges.some(o=>o.r!==e.r&&!o.r.bridge&&
    (isDrive(o.r)||o.r.type==='track'||o.r.type==='footway'||o.r.type==='path'||isRail(o.r))&&
    distance(nearest(...mid,o.a,o.b),mid)<o.r.w*.5+2.1))return
  const station=e.start+(j+.5)*e.len/Math.ceil(e.len/6)
  if(station<6.5||station>e.total-6.5)return 'end'
  if(j%3===1)return 'pier'
}

export function retainingWidth(width:number,lift:number){
  return lift>1.2?width+2+Math.min(2.8,lift*.48):width+1.1+Math.min(1.6,lift*.26)
}

// A rail deck can be reached from its own bank. Never select it for a
// placement probe or pull a passing vehicle up from the road below.
export function railFloor(w:World,edges:Edge[],x:number,z:number,previous:number){
  let y=-Infinity
  for(const e of edges){
    const {a,b,len,r}=e
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const along=(x-a[0])*u+(z-a[1])*v,side=Math.abs((x-a[0])*v-(z-a[1])*u)
    const half=w.riverBridges.has(r.id)?1.91:r.w*.5+.25
    if(side>half||along<-.1||along>len+.1)continue
    const deck=w.railHeight(e,Math.max(0,Math.min(1,along/len)))
    if(previous>=deck-.45)y=Math.max(y,deck)
  }
  return y
}

export function railBlocked(w:World,edges:Edge[],x:number,z:number,radius:number,level:number|undefined,actor:boolean,lazyY?:number,lazyDrive=false){
  let resolved=level
  for(const e of edges){
    const {a,b,len,r}=e
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const along=(x-a[0])*u+(z-a[1])*v,side=Math.abs((x-a[0])*v-(z-a[1])*u)
    if(side>r.w*.5+2.4+radius||along< -radius||along>len+radius)continue
    if(resolved===undefined){
      if(lazyY===undefined)continue
      resolved=w.ground(x,z,lazyY,lazyDrive)
    }
    const t=Math.min(1,Math.max(0,along/len)),top=w.railHeight(e,t)
    if(resolved>=top-.45)continue
    const river=w.riverBridges.has(r.id)
    if(r.bridge&&resolved+(actor?1.7:0)>top-(river?.37:.79)&&side<radius+(river?1.91:r.w*.5+.35))return true
    if(river)continue
    const n=Math.ceil(len/6),j=Math.min(n-1,Math.floor(t*n)),f=(j+.5)/n
    const mid:Point=[a[0]+f*len*u,a[1]+f*len*v]
    const lift=w.railHeight(e,f)-w.height(...mid)
    if(!r.bridge){
      if(lift>.25&&side<radius+retainingWidth(r.w,lift)*.5)return true
      continue
    }
    const support=railSupport(w.near(...mid),e,j,mid,lift)
    if(support==='end'&&side<radius+(r.w+1.1)*.5)return true
    if(support==='pier'&&Math.abs(along-f*len)<radius+.625&&side<radius+(r.w+.45)*.5)return true
  }
  return false
}
