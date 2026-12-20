import type {periodVehicle} from './periodFleet.ts'
import {shuttleDoor} from './busDoors.ts'

type Panel=(x:number,y:number,z:number,w:number,h:number,d:number,colour:number)=>void
const black=0x23272d,silver=0xbfc1be,ivory=0xf9efd3

// The three donors own door apertures, wheel tracks and interiors. Keep
// fascia and belt lines in the same vehicle coordinates at every LOD.
export function periodTrim(v:NonNullable<ReturnType<typeof periodVehicle>>,panel:Panel,near:boolean,dx:number,dz:number){
  const {name,paint,band}=v
  if(v.body==='Bogdan'){
    const paz=name==='PAZ-32054',baz=name==='BAZ-A079',ataman=name==='Ataman A09204'
    if(band){
      for(const side of [-1,1]){
        const x=side>0?.12:0,width=side>0?5.04:7
        panel(x,1.16,side*1.128,width,paz?.068:.225,.022,band)
        if(paz)panel(x,1.04,side*1.128,width,.032,.022,band)
      }
      panel(3.588,1.16,0,.026,paz?.068:.225,2.13,band)
      if(baz)panel(3.583,.74,0,.04,.32,2.14,band)
    }
    if(!near||!(paz||baz||ataman))return
    panel(3.603,.89,0,.03,paz?.43:.24,paz?.95:1.1,black)
    for(let i=-1;i<=1;i++)panel(3.625,.89+i*(paz?.11:.055),0,.02,.015,.88,silver)
    if(paz){
      panel(3.495,1.91,0,.08,1.12,.04,black)
      for(const side of [-1,1])for(let i=0;i<5;i++)
        panel(-1.92+i*.93,1.83,side*1.124,.036,1.04,.026,silver)
    }
    if(ataman)for(const side of [-1,1])panel(3.593,.98,side*.88,.04,.32,.145,ivory)
    return
  }
  if(band){
    // Split the lower blue panel at the sliding door and above the arches.
    panel(0,.97,-.967,5.4,.43,.018,band)
    panel(-1.42,1,.977,2.64,.45,.018,band)
    panel(1.945,1,.977,1.59,.45,.018,band)
    panel(shuttleDoor+dx,1,1.002+dz,1.15,.45,.018,band)
    panel(-2.857,1,0,.026,.45,1.68,band)
  }
  const lt=name.startsWith('LT'),box=v.body==='Ruta'
  if(box){
    const dolphin=name.startsWith('BAZ')
    panel(-.73,2.345,0,4.24,dolphin?.14:.23,1.96,paint)
    for(const side of [-1,1]){
      panel(-.75,2.145,side*.972,4.2,.105,.04,dolphin?black:paint)
      panel(-2.79,1.7,side*.951,.14,1.25,.092,paint)
      if(near&&dolphin)panel(-1.76,1.73,side*.961,.063,.82,.05,black)
    }
    if(near){
      panel(2.9,.88,0,.028,dolphin?.21:.29,.91,black)
      for(const side of [-1,1])panel(2.92,.88,side*.61,.035,.14,.24,ivory)
    }
  }
  if(!near)return
  if(lt){
    panel(2.88,.91,0,.098,.265,1.53,black)
    panel(2.94,.91,0,.02,.108,.108,silver)
    for(const side of [-1,1]){
      panel(2.94,.91,side*.61,.02,.175,.27,ivory)
      panel(2.94,.91,side*.79,.02,.17,.075,0xd67521)
    }
  }
  if(name==='W904'||name==='LT46')for(const side of [-1,1])
    panel(-1.78,.74,side*.985,1.03,.085,.067,black)
}
