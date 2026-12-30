import {inArea} from './geography.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Point} from './types.ts'

/** The largest upright rectangle of these proportions inside a mapped outline. */
export function footprint(p:Point[],aspect:number,maxLength:number){
  if(p.length<3)return
  const polygon={type:'detail',p}
  let angle=0,longest=0
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i],[x2,z2]=p[(i+1)%p.length],length=Math.hypot(x2-x,z2-z)
    if(length>longest){longest=length;angle=Math.atan2(z2-z,x2-x)}
  }
  const c=Math.cos(angle),s=Math.sin(angle)
  const u=p.map(([x,z])=>x*c+z*s),v=p.map(([x,z])=>z*c-x*s)
  const uMin=Math.min(...u),uMax=Math.max(...u),vMin=Math.min(...v),vMax=Math.max(...v)
  const w=uMax-uMin,h=vMax-vMin
  const initial=Math.min(w,h*aspect,maxLength)*.88
  for(const scale of [1,.82,.64,.46,.30]){
    const length=initial*scale,width=length/aspect
    for(const [a,b] of [[.5,.5],[.3,.5],[.7,.5],[.5,.3],[.5,.7]]){
      const cx=uMin+w*a,cz=vMin+h*b
      const point=(u:number,v:number):Point=>[(cx+u)*c-(cz+v)*s,(cx+u)*s+(cz+v)*c]
      if([-1,0,1].every(i=>[-1,0,1].every(j=>inArea(...point(i*length/2,j*width/2),polygon)))){
        return {point:point(0,0),angle,length,width}
      }
    }
  }
}

/** Where the lines, goals and hoops of a mapped pitch are drawn. */
export function sportCourt(record:MapDetail){
  const sport=record.sport?.split(';')[0]?.trim().toLowerCase()
  if(sport!=='soccer'&&sport!=='football'&&sport!=='basketball'&&sport!=='tennis'&&sport!=='volleyball')return
  const aspect=sport==='tennis'?2.17:sport==='volleyball'?2:1.66
  const max=sport==='basketball'?28:sport==='volleyball'?18:sport==='tennis'?24:105
  const plot=record.court??footprint(record.p,aspect,max)
  return plot&&plot.length>=7?{...plot,sport}:undefined
}
