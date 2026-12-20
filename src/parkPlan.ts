import {balkaGround,nearBalka,promenadeBarriers} from './labourParkPlan.ts'
import type {Point} from './types.ts'

// Fit the longitudinal axis through the two outer OSM fountain points.
// Local v increases downhill, toward the ponds.
const x0=517.68,z0=1606.5
export const slope=Math.atan2(467.2-x0,1664.56-z0)
export const bay=Math.hypot(467.2-x0,1664.56-z0)/5
const c=Math.cos(slope),s=Math.sin(slope)
export const terrace=(u:number,v:number):Point=>[x0+c*u+s*v,z0-s*u+c*v]
export function parkFountain(x:number,z:number){
  if(Math.hypot(x-533.2,z-1783.84)<1||Math.hypot(x-605.1,z-1880.78)<1)return 'pond'
  const v=(x-x0)*s+(z-z0)*c
  if(Math.abs((x-x0)*c-(z-z0)*s)<1&&v>-1&&v<bay*5+1)return 'cascade'
}
export const tread=bay/12
type Height=(x:number,z:number)=>number
export const catchDepth=2.38
export function cascadeLevels(height:Height){
  // The ground slopes both along and across the pools. Keep the upstream
  // clearance over the highest point of each rim, including the short apron.
  return Array.from({length:7},(_,i)=>{
    const start=(i-.5)*bay,length=i===6?catchDepth:bay
    let high=-Infinity
    for(const u of [-8.95,0,8.95])for(const v of [start,start+length/2,start+length]){
      high=Math.max(high,height(...terrace(u,v)))
    }
    return high+.32
  })
}
export const stepTop=(side:number,j:number,h:Height)=>h(...terrace(side*15,j*tread-bay/2))+.16
export function parkGround(x:number,z:number,y:number,h:Height){
  if(nearBalka(x,z,16))return balkaGround(x,z,y,h)
  if(x<440||x>550||z<1580||z>1690)return y
  const u=(x-x0)*c-(z-z0)*s,v=(x-x0)*s+(z-z0)*c
  if(Math.abs(u)<11||Math.abs(u)>19||v< -bay/2||v>=5.5*bay)return y
  return Math.max(y,stepTop(Math.sign(u),Math.floor((v+bay/2)/tread),h))
}
export const bridgeYaw=-Math.atan2(9.9,25.31)
export const bridgeLength=Math.hypot(9.9,25.31)
export const bridgePoint=(u:number,v:number):Point=>[
  536.925+u*Math.cos(bridgeYaw)+v*Math.sin(bridgeYaw),
  1824.07-u*Math.sin(bridgeYaw)+v*Math.cos(bridgeYaw)]
export function parkBarriers(line:(a:Point,b:Point,r:number)=>void){
  promenadeBarriers(line)
  for(const side of [-1,1]){
    line(bridgePoint(-bridgeLength/2,side*2.49),bridgePoint(bridgeLength/2,side*2.49),.12)
    for(const u of [-1.67,0,1.67]){
      const p=bridgePoint(u,side*(u?1.7:2.31))
      line(p,p,.2)
    }
  }
  for(let u=-8;u<=8;u+=2)line(terrace(u,-bay/2),terrace(u,bay*5.5),1.03)
  const end=bay*5.5+catchDepth/2,span=8.95-catchDepth/2
  line(terrace(-span,end),terrace(span,end),catchDepth/2)
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const p=terrace(side*21,j*10-2)
    line(p,p,.25)
  }
}
