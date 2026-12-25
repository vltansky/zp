import {dealerId,fuelShopId} from '../centre/worksPlan.ts'
import {Face,type Batches} from '../masonry.ts'
import type {Building,Elevation} from '../types.ts'
import type {Place} from './place.ts'

// Car dealer and fuel station at Рекордна, from the August 2016 panorama.
// Only the street front is known. The back and the ends are plain.
function shell(b:Batches,{p}:Building,elevation:Elevation,h:number,col:number){
  const g=p.map(q=>elevation(...q)),low=Math.min(...g)-.3,y=Math.max(...g)+.12
  const fs=p.map((q,i)=>new Face(q,p[(i+1)%4],b)),[f,e]=fs,L=f.length,D=e.length
  for(const w of fs){w.panel(w.length/2,low,w.length,y+h-low,0,col);w.box(w.length/2,y+h-.05,w.length+.2,.2,.1,.25,0x8c8b87)}
  f.poly([0,y+h,0],[L,y+h,0],[L,y+h,-D],[0,y+h,-D],0x6f6d69)
  return {fs,y,L}
}
export const place:Place={name:'navigatorDealer',buildings:[
  [dealerId,{replace:({b,building,elevation,lod})=>{
    const {fs:[f,,back],y,L}=shell(b,building,elevation,7.2,0xb4b1a8)
    // Eight upper windows, the white sign band, shop glass below.
    for(let i=0;i<8;i++)f.pane(1.6+i*(L-3.2)/7,y+4.55,1.5,1.5,.04,3+i%4,0x7c8d97)
    f.box(L/2,y+3.05,L,.95,.16,.16,0xe9e9e5)
    for(let i=0;i<6;i++)if(i!==3)f.pane(1.7+i*3,y+.45,2.6,2.3,.05,4+i%3,0x71828c)
    f.box(10.7,y,2,2.7,.12,.12,0xb3282b);f.pane(10.7,y+.1,1.4,2.3,.14,5,0x8d9ca4)
    // Arched glass awning over the middle.
    for(let k=0;k<6;k++){
      const a=-1+k/3,q=a+1/3,x=L/2+a*2.6,u=L/2+q*2.6,h=(v:number)=>y+4.05+.45*(1-v*v)
      f.poly([x,h(a),1.3],[u,h(q),1.3],[u,h(q)+.1,.1],[x,h(a)+.1,.1],0x9fb2ba)
      f.poly([u,h(q)-.04,1.3],[x,h(a)-.04,1.3],[x,h(a)+.06,.1],[u,h(q)+.06,.1],0x7d8d94,.7)
    }
    for(let i=0;i<6;i++)back.pane(1.6+i*3,y+4.5,1.4,1.4,.04,2+i%4,0x7c8d97)
    if(lod<2){
      f.text('Great Wall',3.4,y+3.3,.48,.18,0xb3282b,true);f.text('КОМЕТА-АВТО',L-3.6,y+3.34,.4,.18,0x3a4a5c,true)
      f.text('РЕСУРС ИНВЕСТ',L/2,y+6.35,.72,.12,0x33508c,true)
    }
    return true
  }}],
  [fuelShopId,{replace:({b,building,elevation})=>{
    const {fs:[f],y,L}=shell(b,building,elevation,4,0xc9c7c0)
    for(let i=0;i<4;i++)f.pane(2.2+i*4.6,y+.5,3.4,2.4,.05,4+i%3,0x71828c)
    f.box(L-2,y,1.3,2.4,.07,.07,0xe4e4e0)
    return true
  }}]]}
