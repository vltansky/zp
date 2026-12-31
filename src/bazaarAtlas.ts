import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Sign} from './bazaarGrounds.ts'

// One painted sheet for every market: gate boards, row signs and three
// display walls. Gate names follow the official Ukrainian names, generic
// trade boards use Ukrainian labels in the existing atlas cells.
// Lettering is generic, no trademarks or photographs are copied.
export type Wall='garments'|'shoes'|'shutter'
const gates:[Sign,string,string,string][]=[
  ['kryty','КРИТИЙ РИНОК','#1f4fa8','#ffffff'],['voznesenivskyi','ВОЗНЕСЕНІВСЬКИЙ РИНОК','#1f4fa8','#ffe04a'],
  ['maly','МАЛИЙ РИНОК','#245f9e','#ffffff'],['tvarynnyi','ТВАРИННИЙ РИНОК','#2d6b36','#ffffff'],
  ['tsentralnyi','ЦЕНТРАЛЬНИЙ РИНОК','#1d4f93','#ffffff'],['velykyi','ВЕЛИКИЙ БАЗАР','#b3261e','#ffe04a'],
  ['rechovyi','РЕЧОВИЙ РИНОК','#204e8a','#ffffff'],['sotsmisto','РИНОК СОЦМІСТЕЧКА','#1f4fa8','#ffffff'],
  ['second','СЕКОНД-ХЕНД','#e8e2cf','#b3261e'],['pryvokzalnyi','ПРИВОКЗАЛЬНИЙ РИНОК','#2a5d9b','#ffffff'],
  ['avto','АВТОРИНОК','#e8e2cf','#1d3f8f']]
const trades:[Sign,string,string,string][]=[
  ['ovochi','ОВОЧІ · ФРУКТИ','#2f7a3a','#ffffff'],['ovoshchi','ФРУКТИ · ОВОЧІ','#f2d33a','#b3261e'],
  ['kvity','КВІТИ','#f6f4ee','#c21f4a'],['tsvety','КВІТИ','#2a6a3a','#ffffff'],
  ['miaso','М’ЯСО · МОЛОКО','#8b1e1e','#ffffff'],['moloko','МОЛОКО · СИР','#ffffff','#1f58b5'],
  ['ryba','РИБА','#1f58b5','#ffffff'],['odezhda','ОДЯГ · ВЗУТТЯ','#f2f0ea','#202020'],
  ['vzuttia','ВЗУТТЯ','#202a44','#ffd23f'],['khoz','ГОСПТОВАРИ','#e66a1f','#ffffff'],
  ['zoo','ЗООТОВАРИ','#ffd23f','#245f9e'],['secondhand','ОДЯГ З ЄВРОПИ','#b3261e','#ffffff'],
  ['zapchasti','ЗАПЧАСТИНИ','#202020','#ffd23f'],['produkty','ПРОДУКТИ','#efe6c8','#8b1e1e']]
const walls:Wall[]=['garments','shoes','shutter']
const S=1024,H=2112,gateH=128,tradeW=512,tradeH=64,tradeTop=gates.length*gateH,wallTop=tradeTop+Math.ceil(trades.length/2)*tradeH

let sheet:{material:T.MeshStandardMaterial,sign:Map<Sign,T.PlaneGeometry>,wall:Map<Wall,T.PlaneGeometry>}|undefined

function region(x:number,y:number,w:number,h:number){
  const g=new T.PlaneGeometry()
  const uv=g.getAttribute('uv') as T.BufferAttribute
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*w)/S,1-(y+(1-uv.getY(i))*h)/H)
  return g
}

function paint(){
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/Math.max(S,H))
  canvas.width=Math.round(S*scale);canvas.height=Math.round(H*scale)
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(scale,scale)
  let seed=40417
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  const any=<V>(list:V[])=>list[Math.floor(rnd()*list.length)]
  const rect=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const board=(x:number,y:number,w:number,h:number,text:string,ground:string,ink:string,size:number)=>{
    rect(x,y,w,h,ground)
    const fade=g.createLinearGradient(0,y,0,y+h)
    fade.addColorStop(0,'#ffffff26');fade.addColorStop(.5,'#ffffff00');fade.addColorStop(1,'#00000030')
    g.fillStyle=fade;g.fillRect(x,y,w,h)
    rect(x,y,w,4,'#00000055');rect(x,y+h-4,w,4,'#00000066')
    g.fillStyle=ink;g.font=`bold ${size}px Arial`;g.textAlign='center';g.textBaseline='middle'
    g.fillText(text,x+w/2,y+h/2+3,w-36)
  }
  gates.forEach(([,text,ground,ink],i)=>board(0,i*gateH,S,gateH,text,ground,ink,82))
  trades.forEach(([,text,ground,ink],i)=>board((i%2)*tradeW,tradeTop+Math.floor(i/2)*tradeH,tradeW,tradeH,text,ground,ink,42))
  walls.forEach((name,i)=>{
    const x=i*256,y=wallTop
    rect(x,y,256,256,'#3b3833')
    if(name==='garments'){
      // Jackets, dresses and jeans on hangers along two rails.
      for(const rail of [0,128]){
        rect(x,y+rail+8,256,4,'#9a9a96')
        for(let k=x+4;k<x+250;k+=20+rnd()*8){
          const w=18+rnd()*10,h=70+rnd()*40
          rect(k,y+rail+12,w,Math.min(h,112),any(['#1f2f5a','#7a1f2a','#2b2b2b','#c9c1ae','#3f6aa6','#e0d7c7','#5b3a29','#8a8f3c','#d95b8b']))
        }
      }
    }else if(name==='shoes'){
      for(let row=0;row<6;row++){
        rect(x,y+row*42+36,256,4,'#c9c4b6')
        for(let k=x+6;k<x+240;k+=30)rect(k,y+row*42+18,24,18,any(['#2a1d16','#4a2e1e','#141414','#7a5534','#e9e6dc','#7a1f2a']))
      }
    }else{
      rect(x,y,256,256,'#b2b5b1')
      for(let k=0;k<256;k+=8){rect(x,y+k,256,2,'#8b8e8a');rect(x,y+k+2,256,1,'#dadcd8')}
      // Tags and padlock rust on the lock-up shutters.
      for(let k=0;k<14;k++){
        g.strokeStyle=any(['#2a5fb0cc','#c22a2acc','#1a1a1acc','#2f8a3fcc']);g.lineWidth=3+rnd()*5
        g.beginPath();g.moveTo(x+rnd()*256,y+120+rnd()*120)
        for(let j=0;j<4;j++)g.quadraticCurveTo(x+rnd()*256,y+100+rnd()*150,x+rnd()*256,y+110+rnd()*140)
        g.stroke()
      }
      rect(x+118,y+236,20,14,'#6b4a2f')
    }
  })
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}

export function bazaarAtlas(){
  if(!sheet){
    const material=new T.MeshStandardMaterial({map:paint(),roughness:.66,metalness:.04})
    sheet={material,sign:new Map(),wall:new Map()}
    gates.forEach(([name],i)=>sheet!.sign.set(name,region(2,i*gateH+2,S-4,gateH-4)))
    trades.forEach(([name],i)=>sheet!.sign.set(name,region((i%2)*tradeW+2,tradeTop+Math.floor(i/2)*tradeH+2,tradeW-4,tradeH-4)))
    walls.forEach((name,i)=>sheet!.wall.set(name,region(i*256+1,wallTop+1,254,254)))
  }
  return sheet
}

export const signNames=[...gates,...trades].map(s=>s[0])
