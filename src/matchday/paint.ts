import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {uploadOnce} from '../uploadOnce.ts'

// Club cloth drawn afresh as text: no crest, Ukrainian words only.
const redInk='#b3201f',yellowInk='#e8c22a',blackInk='#15120f'

export function canvasTexture(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void,colour=true){
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d')!
  const scale=Math.max(w,h)>512?Math.min(1,device.textureSize/Math.max(w,h)):1
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));g.scale(scale,scale)
  draw(g)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  if(colour)map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}
function fit(g:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,size:number,font='bold'){
  g.font=`${font} ${size}px Arial`
  const w=g.measureText(text).width
  if(w>width)g.font=`${font} ${size*width/w}px Arial`
  g.fillText(text,x,y)
}

/** Four squares of lettering for the backs of shirts, white on black, top to bottom. */
export const backLetters=()=>canvasTexture(256,1024,g=>{
  g.fillStyle='#000';g.fillRect(0,0,256,1024)
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
  fit(g,'ФКМЗ',128,128,230,110)
  fit(g,'МЕТАЛУРГ',128,256+64,236,48);fit(g,'12',128,256+160,200,130)
  fit(g,'ЗАПОРІЖЖЯ',128,512+64,236,40);fit(g,'1935',128,512+160,220,96)
  fit(g,'МЕТАЛУРГ',128,768+128,236,56)
},false)

/** A knitted scarf, along u: fringed stripes at both ends, the name in the middle. */
export const scarfMap=()=>canvasTexture(512,64,g=>{
  g.fillStyle=redInk;g.fillRect(0,0,512,64)
  const bands=[blackInk,yellowInk,blackInk,yellowInk]
  for(const [i,c] of bands.entries()){g.fillStyle=c;g.fillRect(8+i*16,0,10,64);g.fillRect(494-i*16,0,10,64)}
  g.fillStyle=blackInk;g.fillRect(80,6,352,52)
  g.fillStyle=yellowInk;g.textAlign='center';g.textBaseline='middle'
  fit(g,'МЕТАЛУРГ',256,34,330,44)
})

/** The player's flag: red, yellow and black bands with the club's name. */
export const flagMap=()=>canvasTexture(1024,640,g=>{
  g.fillStyle=redInk;g.fillRect(0,0,1024,213)
  g.fillStyle=yellowInk;g.fillRect(0,213,1024,214)
  g.fillStyle=blackInk;g.fillRect(0,427,1024,213)
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=blackInk;fit(g,'МЕТАЛУРГ',512,326,930,190)
  g.fillStyle=yellowInk;fit(g,'ЗАПОРІЖЖЯ',512,538,760,110)
  g.fillStyle='#fff';fit(g,'ФКМЗ',512,112,700,120)
})

/** Stretched cloths for the supporters' end. */
export const bannerMap=(text:string,ground:string,ink:string,edge:string)=>canvasTexture(1024,128,g=>{
  g.fillStyle=ground;g.fillRect(0,0,1024,128)
  g.fillStyle=edge;g.fillRect(0,0,1024,10);g.fillRect(0,118,1024,10)
  g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle'
  fit(g,text,512,68,980,96)
})
export const ink={red:redInk,yellow:yellowInk,black:blackInk}

/** Soft puff for smoke, white with alpha. */
export const puffMap=()=>canvasTexture(128,128,g=>{
  const r=g.createRadialGradient(64,64,4,64,64,62)
  r.addColorStop(0,'rgba(255,255,255,.9)');r.addColorStop(.45,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=r;g.fillRect(0,0,128,128)
  // Lumps, so that overlapping puffs do not read as discs.
  for(let i=0;i<14;i++){
    const a=i*2.4,d=18+(i*37%23),x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,s=g.createRadialGradient(x,y,0,x,y,26)
    s.addColorStop(0,'rgba(255,255,255,.35)');s.addColorStop(1,'rgba(255,255,255,0)')
    g.fillStyle=s;g.fillRect(0,0,128,128)
  }
},false)
