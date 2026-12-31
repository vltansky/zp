import trolleys from '../data/trolleyLines.json' with {type:'json'}
import {laterBuses,routes} from './busRoutes.ts'
import type {MapDetail} from './mapDetail.ts'

// Route membership is per boarding point. Even identically named platforms
// on the opposite side of the avenue can serve different lines.
const buses=new Map<string,Set<string>>()
for(const route of routes)if(!laterBuses.has(route.ref))for(const id of route.stops){
  const key='stop/'+id
  if(!buses.has(key))buses.set(key,new Set())
  buses.get(key)!.add(route.ref)
}
const departures=new Map<string,string[]>()
for(const route of trolleys)for(const id of route.stops.slice(0,-1)){
  const key='stop/'+id
  if(!departures.has(key))departures.set(key,[])
  departures.get(key)!.push(route.ref)
}
export function stopSign(r:MapDetail){
  // Cyrillic suffixes follow their base number regardless of import order.
  const refs=Array.from(buses.get(r.id)??[]).sort((a,b)=>parseInt(a)-parseInt(b)||a.length-b.length)
  const electric=departures.get(r.id)??[]
  return {name:r.name?.trim()??'',trolley:!!r.stop?.trolleybus||!!electric.length,buses:refs,electric}
}

function rows(name:string){
  if(!name)return []
  if(name.length<=15||!name.includes(' '))return [name]
  let best=0
  for(let i=1;i<name.length;i++)if(name[i]===' '&&Math.abs(i-name.length/2)<Math.abs(best-name.length/2))best=i
  return [name.slice(0,best),name.slice(best+1)]
}

// Draw directly into the existing 192 x 256 sign. The lower field follows
// the period layout without inventing intervals, service times or operators.
export function paintStopSign(g:CanvasRenderingContext2D,sign:ReturnType<typeof stopSign>){
  const white='#f2f0e4',ink='#181e24'
  const blue=g.createLinearGradient(0,0,42,256)
  blue.addColorStop(0,'#20508c')
  blue.addColorStop(.76,'#144789')
  blue.addColorStop(1,'#133f79')
  g.fillStyle=white;g.fillRect(0,0,192,256)
  g.fillStyle=blue
  g.beginPath();g.roundRect(4,4,184,248,7);g.fill()
  g.fillStyle=white;g.fillRect(14,14,164,sign.buses.length>6?84:148)
  g.fillStyle=ink
  const dense=sign.buses.length>6
  if(dense){g.save();g.scale(1,.58)}
  const y=sign.trolley?70:57
  g.beginPath();g.roundRect(31,y,130,55,7);g.fill()
  for(const u of [55,136]){
    g.beginPath();g.arc(u,y+56,11,0,Math.PI*2);g.fill()
  }
  if(sign.trolley)for(const u of [103,124]){
    g.strokeStyle=ink;g.lineWidth=4.5
    g.beginPath();g.moveTo(u,y+1);g.lineTo(u-57,39);g.stroke()
  }
  g.fillStyle=white
  for(let i=0;i<5;i++)g.fillRect(36+24.5*i,y+6,21,22)
  g.fillRect(32,y+42,4,6)
  g.fillRect(157,y+41,4,5)

  if(dense)g.restore()
  g.fillStyle=white
  const lines=rows(sign.name)
  g.textAlign='center';g.textBaseline='middle'
  const namesEnd=dense?142:(sign.buses.length||sign.electric.length)?212:248
  const lineHeight=lines.length===1?24:19
  g.font='bold '+lineHeight+'px Arial'
  for(const [i,line] of lines.entries()){
    g.fillText(line,96,((dense?100:164)+namesEnd)*.5+(i-(lines.length-1)*.5)*lineHeight,166)
  }
  if(dense){
    g.fillStyle=white;g.fillRect(13,143,166,98)
    g.fillStyle=ink;g.font='bold 18px Arial'
    const n=Math.ceil(sign.buses.length/5)+(sign.electric.length?1:0)
    if(sign.electric.length)g.fillText('Т  '+sign.electric.join('  '),96,241-49/n,157)
    for(let i=0;i*5<sign.buses.length;i++)g.fillText(sign.buses.slice(i*5,i*5+5).join('  '),96,143+98*(i+.5)/n,157)
  }else if(sign.buses.length||sign.electric.length){
    // A trolley pictogram is not evidence for a trolley route number.
    // Label the bus row independently on shared platforms.
    const y=lines.length?227:204
    g.fillRect(13,y-15,166,30)
    g.fillStyle=ink
    g.font='bold 24px Arial'
    const labels=[]
    if(sign.buses.length)labels.push('А '+sign.buses.join(' '))
    if(sign.electric.length)labels.push('Т '+sign.electric.join(' '))
    g.fillText(labels.join('  /  '),96,y+1,155)
  }
  for(const y of [10,246]){
    g.fillStyle='#20304a';g.beginPath();g.arc(96,y+1,3.4,0,2*Math.PI);g.fill()
    g.fillStyle='#b6b3a7';g.beginPath();g.arc(96,y,2.7,0,2*Math.PI);g.fill()
    g.fillStyle='#f9f9ee';g.fillRect(94,y-2,3,1)
  }
}
