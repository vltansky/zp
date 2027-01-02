import {garages,type Garage} from './tuningGarages.ts'
import {tr} from './i18n.ts'
import type {Point} from './types.ts'

type Label={garage:Garage;dx:number;dy:number;half:number}
export class GaragePins{
  private labels:Label[]=[]
  draw(g:CanvasRenderingContext2D,k:number,cx:number,cz:number,width:number,height:number,mini:boolean,visible:boolean){
    if(!mini)this.labels=[]
    if(!visible)return
    for(const garage of garages){
      const [x,z]=garage.p,u=(x-cx)*k,v=(z-cz)*k
      if(Math.abs(u)>width/2||Math.abs(v)>height/2)continue
      g.save();g.translate(x,z);g.scale(1/k,1/k)
      g.font='bold 12px system-ui'
      const name=mini?'':tr('СТО')+(k>=.17&&width>=460?' · '+garage.name:'')
      const half=mini?9:Math.ceil(g.measureText(name).width/2)+19
      const dx=mini?0:Math.max(half-width/2-u,Math.min(width/2-u-half,0))
      // At city scale, put the two labels on opposite sides of the centre.
      const below=k<.1&&garage===garages[0]
      const dy=mini?0:v<38-height/2||below&&v<height/2-38?24:-24
      if(!mini){
        this.labels.push({garage,dx,dy,half})
        g.strokeStyle='#ffca60';g.lineWidth=2;g.beginPath();g.moveTo(0,0);g.lineTo(dx,dy);g.stroke()
        g.beginPath();g.arc(0,0,4,0,2*Math.PI);g.fillStyle='#ffca60';g.fill()
      }
      g.translate(dx,dy)
      const h=mini?9:13
      g.beginPath();g.roundRect(-half,-h,half*2,h*2,9)
      g.fillStyle='#ffca60';g.fill();g.lineWidth=2;g.strokeStyle='#152321';g.stroke()
      g.fillStyle='#152321';g.textBaseline='middle';g.textAlign='left'
      if(name)g.fillText(name,25-half,0)
      g.translate(mini?0:13-half,0);g.rotate(.78)
      g.beginPath();g.arc(0,-3,4.5,-.96,Math.PI+.96);g.lineTo(-1.6,-3);g.lineTo(1.6,-3);g.closePath();g.fill()
      g.fillRect(-1.7,0,3.4,7);g.restore()
    }
  }
  hit([x,z]:Point,k:number){
    return this.labels.find(({garage:{p},dx,dy,half})=>{
      const u=(x-p[0])*k,v=(z-p[1])*k
      return Math.abs(u-dx)<=half&&Math.abs(v-dy)<=16||u*u+v*v<100
    })?.garage
  }
}
