import {Face} from '../masonry.ts'
import {inward,rake} from '../classicalParts.ts'
import {disc} from '../fittings.ts'
import {palace,piers,pierWidth} from './entrances/metalurhivPalace.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'

const cream=0xeadbc2,trim=0xfff9ee,stone=0x817d70,roof=0x984c40,bronze=0x97682e
// Semicircular band, including the inside of the barrel above the walk.
function arch(f:Face,c:number,y:number,r:number,h:number,d:number,t:number){
  for(let i=0;i<18;i++){
    const at=(k:number,s:number,z:number):[number,number,number]=>[c-s*Math.cos(k*Math.PI/18),y+s*Math.sin(k*Math.PI/18),z]
    f.poly(at(i,r,d),at(i+1,r,d),at(i+1,r+h,d),at(i,r+h,d),trim)
    f.poly(at(i,r,d-t),at(i+1,r,d-t),at(i+1,r,d),at(i,r,d),trim,.68)
    f.poly(at(i,r+h,d),at(i+1,r+h,d),at(i+1,r+h,d-t),at(i,r+h,d-t),trim)
    f.poly(at(i+1,r,d-t),at(i,r,d-t),at(i,r+h,d-t),at(i+1,r+h,d-t),trim)
  }
}

// Follow the crossfall of the square rather than lifting its low corner.
function paving(f:Face,elevation:Elevation){
  const pt=(x:number,d:number):[number,number,number]=>[x,elevation(...inward(f,x,d))+.055,d]
  const step=f.length/18
  for(let k=0;k<18;k++)for(let d=0;d<9;d+=3){
    const a=k*step,b=a+step
    f.poly(pt(a,d+3),pt(b,d+3),pt(b,d),pt(a,d),0xb49582)
  }
}

function arcade(f:Face,y:number,bottom:number,lod:number){
  const c=f.length/2
  for(const [i,[x,d]] of piers.entries()){
    const width=pierWidth(x)
    f.box(c+x,bottom,width,y+6-bottom,d+.65,1.3,trim,true)
    f.box(c+x,bottom,width+.06,y+.4-bottom,d+.68,1.36,stone,true)
    if(i===3||i===7)continue
    const [a,b]=piers[i+1]
    const g=new Face(inward(f,c+x,d),inward(f,c+a,b),f.batches),w=g.length
    g.box(w/2,y+5.9,w+1.2,1.47,.75,1.5,trim,true)
    for(const dy of [5.84,7.28])g.box(w/2,y+dy,w+1.32,.17,.88,1.76,trim,true)
    if(lod<2)g.box(w/2,y+7.13,w+1.32,.07,.8,1.6,stone,true)
    if(i>=4)g.text(['ПАЛАЦ','КУЛЬТУРИ','МЕТАЛУРГІВ'][i-4],w/2,y+6.16,.9,.79,bronze)
  }
  arch(f,c,y+7.4,2.27,.98,6.55,1.55)
  for(const s of [-1,1])f.box(c+s*2.9,y+5.9,1.32,1.54,6.55,1.55,trim,true)
}

function gable(f:Face,y:number,lod:number){
  const c=f.length/2,e=y+11.6,peak=y+16,half=11,depth=-17
  for(const s of [-1,1]){
    const x=c+s*half
    const side=new Face(inward(f,x,s<0?depth:0),inward(f,x,s<0?0:depth),f.batches)
    side.panel(-depth/2,y+9.9,-depth,1.7,0,cream)
    rake(f,c+Math.min(0,s*half),s<0?e:peak,c+Math.max(0,s*half),s<0?peak:e,.28,.36,.5,trim)
  }
  const back=new Face(inward(f,c+half,depth),inward(f,c-half,depth),f.batches)
  for(const face of [f,back]){
    const mid=face.length/2
    face.panel(mid,y+9.9,2*half,1.7,0,cream)
    face.poly([mid-half,e,0],[mid+half,e,0],[mid,peak,0],[mid,peak,0],cream)
  }
  f.poly([c-half,e+.25,.1],[c,peak+.25,.1],[c,peak+.25,depth],[c-half,e+.25,depth],roof)
  f.poly([c,peak+.25,.1],[c+half,e+.25,.1],[c+half,e+.25,depth],[c,peak+.25,depth],roof)
  if(lod===2)return
  arch(f,c,y+10.82,1.8,.38,.48,.52)
  for(const s of [-1,1])f.box(c+s*2.77,y+10.64,1.96,.29,.48,.52,trim)
  disc(f,c,y+10.95,1,trim,.12)
  disc(f,c,y+10.95,.74,bronze,.15)
  f.box(c,y+8.08,20,.16,.84,.89,trim)
  f.box(c,y+9.12,20,.14,.84,.89,trim)
  for(let i=-26;i<=26;i++)f.box(c+i*.375,y+8.21,i%5?.095:.32,.92,.76,.22,trim,true)
}

export const place:Place={name:'metalurhiv-palace',buildings:[[palace,{shell:({building,b,bottom,y,lod,cap,elevation})=>{
  // The curved part of the OSM ring is the freestanding arcade, not the lobby.
  const ring=building.p.slice(0,4)
  cap(b,ring,y+10,roof)
  for(let i=0;i<4;i++){
    const f=new Face(ring[i],ring[(i+3)%4],b),w=f.length,c=w/2
    f.panel(c,bottom,w,y+.7-bottom,0,stone,b.basement,2)
    f.panel(c,y+.7,w,9.3,0,cream,i?b.stucco:b.plain,2.4)
    const n=i%2?15:11
    for(let k=0;k<n;k++){
      const x=(k+.5)*w/n
      if(!i&&Math.abs(x-c)>11)continue
      f.roomWindow(x,y+4.9,2.25,2.5,.045,k%12)
      if(!i&&Math.abs(x-c)<5){
        f.box(x,y,2.54,3.18,.09,.12,stone)
        for(const s of [-1,1])f.pane(x+s*.55,y+.19,1.04,2.72,.13,k,trim)
      }else f.roomWindow(x,y+1.28,1.7,2.21,.045,(k+2)%12)
    }
    if(i)f.box(c,y+9.54,w+.48,.46,.36,.4,trim)
    else{
      for(const s of [-1,1])f.box(c+s*(c+11)/2,y+9.54,c-10.8,.46,.36,.4,trim)
      paving(f,elevation)
      gable(f,y,lod)
      arcade(f,y,bottom,lod)
    }
  }
  return true
}}]]}
