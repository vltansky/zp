import * as T from 'three'
import {device} from './deviceProfile.ts'
import {light,tile} from './passageFinish.ts'
import type {Batch} from './street.ts'
import type {Subway} from './underpass.ts'
import {uploadOnce} from './uploadOnce.ts'

// Small shops let into the gallery walls. A 2012 walk describes a row of them
// under Stalevariv. Glazed fronts over a painted brick sill, roller shutters
// and a phone repair sign are on photographs of 2018 and 2025. The order of
// shops and their goods is a reconstruction. See docs/places/underpass-stalls.md.
export type Trade='phones'|'series'|'kids'|'press'|'pies'|'keys'|'shut'
const signs:{trade:Trade;name:string;note:string;back:string;ink:string}[]=[
  {trade:'phones',name:'РЕМОНТ',note:'мобільних телефонів',back:'#f0cf1e',ink:'#1c1b17'},
  {trade:'series',name:'СЕРІАЛИ',note:'фільми · музика · ігри',back:'#3c1f45',ink:'#f0dfb4'},
  {trade:'kids',name:'ОДЯГ',note:'дитячий та жіночий трикотаж',back:'#efe9df',ink:'#5a3f86'},
  {trade:'press',name:'ПРЕСА',note:'канцтовари · поповнення рахунку',back:'#1f5a9c',ink:'#ffffff'},
  {trade:'pies',name:'ПИРІЖКИ',note:'гарячі · чай · кава',back:'#b7352a',ink:'#fff0cf'},
  {trade:'keys',name:'КЛЮЧІ',note:'ремонт взуття · батарейки',back:'#2f6b45',ink:'#f4f0df'},
]
const shelves:Partial<Record<Trade,number>>={phones:0,keys:0,series:1,press:1,pies:3,kids:2}

/** Trades along one gallery, by wall side and section. Everything else stays a plain wall. */
export function stallPlan(straight:boolean,sections:number){
  const list:{j:number;side:-1|1;trade:Trade}[]=[]
  if(straight){
    // The end sections hold the gates and the spandrel, so shops start one in.
    const rows:Trade[][]=[['phones','kids','shut','press','keys'],['pies','series','kids','shut','phones']]
    for(const [k,side] of ([-1,1] as const).entries())for(let j=1;j<sections-1;j++){
      if((j+k)%6!==5)list.push({j,side,trade:rows[k][(j-1)%5]})
    }
  }else for(const [j,trade] of [[0,'series'],[1,'press'],[sections-2,'shut'],[sections-1,'phones']] as const){
    list.push({j,side:1,trade})
  }
  return list
}

const up=new T.Vector3(0,1,0)
let material:T.MeshStandardMaterial|undefined
const cells=new Map<number,T.PlaneGeometry>()
// Eight sign strips above four shelf cells: one texture for every shop.
function cell(index:number){
  let g=cells.get(index)
  if(!g){
    const [u,v,w,h]=index<8?[index%2*.5,1-((index>>1)+1)/8,.5,.125]:[(index-8)%2*.5,.25-((index-8)>>1)*.25,.5,.25]
    g=new T.PlaneGeometry()
    const uv=g.getAttribute('uv')
    for(let i=0;i<uv.count;i++)uv.setXY(i,u+w*(.004+.992*uv.getX(i)),v+h*(.008+.984*uv.getY(i)))
    cells.set(index,g)
  }
  return g
}
function finish(){
  if(material)return material
  const scale=Math.min(1,device.textureSize/1024),canvas=document.createElement('canvas')
  canvas.width=canvas.height=Math.round(1024*scale)
  const g=canvas.getContext('2d')!
  g.scale(scale,scale)
  let state=90173
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296
  const rect=(x:number,y:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const pick=(...c:string[])=>c[Math.floor(rnd()*c.length)]
  for(const [i,s] of signs.entries()){
    const x=i%2*512,y=(i>>1)*128
    rect(x,y,512,128,s.back);rect(x+6,y+6,500,3,s.ink);rect(x+6,y+119,500,3,s.ink)
    g.fillStyle=s.ink;g.textAlign='center'
    g.font='bold 62px Arial';g.fillText(s.name,x+256,y+66,470)
    g.font='bold 27px Arial';g.fillText(s.note,x+256,y+103,470)
  }
  // Roller shutter in the seventh strip.
  for(let k=0;k<32;k++){rect(0,384+k*4,512,3,k%2?'#a9a89f':'#b7b5ab');rect(0,387+k*4,512,1,'#5f5e59')}
  // Painted brick sill in the eighth.
  for(let r=0;r<4;r++)for(let k=-1;k<9;k++){
    rect(512+Math.max(0,k*60+(r%2)*30),384+r*32,58,30,pick('#c79a35','#a9453a','#4f6f98','#c08f9b','#91a9b5','#cfa749','#b7603f'))
  }
  // Glass cases with phones and small goods.
  const shelf=(x:number,y:number,rows:number,back:string,draw:(l:number,b:number,h:number)=>number)=>{
    g.save();g.beginPath();g.rect(x,y,512,256);g.clip()
    rect(x,y,512,256,back)
    const step=256/rows
    for(let r=0;r<rows;r++){
      const b=y+step*(r+1)-7
      for(let l=x+8;l<x+500;)l+=draw(l,b,step-14)
      rect(x,b,512,5,'#d6d3c8');rect(x,b+5,512,5,'#00000066')
    }
    g.restore()
  }
  shelf(0,512,5,'#d5d9da',(l,b,h)=>{
    const w=11+rnd()*9,k=h*(.55+rnd()*.35)
    rect(l,b-k,w,k,pick('#23262a','#2f3238','#e9e9e6','#8c2f35','#2c4d74'));rect(l+2,b-k+4,w-4,k*.55,pick('#7fa8c4','#9fb7bd','#46586b'))
    if(rnd()>.6)rect(l,b-7,w,6,'#fff2a0')
    return w+5+rnd()*6
  })
  shelf(512,512,4,'#5a4a3c',(l,b,h)=>{
    const w=24+rnd()*12
    rect(l,b-h,w,h,pick('#a23a34','#e2c35a','#33567f','#ded7c8','#3c6a4b','#c98f9d','#22252c'))
    rect(l+3,b-h+4,w-6,h*.2,pick('#fff3c8','#f4f4ef','#c7332c'));rect(l+4,b-h*.6,w-8,h*.4,pick('#c79b7a','#7f93a4','#d8b9a0','#5e5148'))
    return w+3
  })
  g.save();g.beginPath();g.rect(0,768,512,256);g.clip()
  rect(0,768,512,256,'#e3ded2')
  for(let r=0;r<2;r++){
    const y=780+r*124
    rect(0,y,512,4,'#8b8b88')
    for(let x=4;x<500;){
      const w=34+rnd()*16,h=72+rnd()*34
      g.fillStyle=pick('#d28aa0','#8f3440','#e8dfcf','#3f5f8c','#6b8f6a','#d9b04a','#6d5a86','#31343b')
      g.beginPath();g.moveTo(x+w*.32,y+6);g.lineTo(x+w*.68,y+6);g.lineTo(x+w,y+24);g.lineTo(x+w*.84,y+34)
      g.lineTo(x+w*.9,y+h);g.lineTo(x+w*.1,y+h);g.lineTo(x+w*.16,y+34);g.lineTo(x,y+24);g.fill()
      if(rnd()>.5)rect(x+w*.25,y+38,w*.5,12,pick('#ffffff99','#00000033','#f2d44a'))
      x+=w*.86
    }
  }
  g.restore()
  // Bakery case: buns in trays below bottles and paper cups.
  shelf(512,768,4,'#e8dcc0',(l,b,h)=>{
    if(b<880){
      const w=16+rnd()*6
      rect(l+w*.3,b-h,w*.4,h*.3,'#e9e6dc');rect(l,b-h*.75,w,h*.75,pick('#b23b2c','#2f6a43','#d8a63a','#3c6ea0','#6b4326'));rect(l,b-h*.5,w,h*.22,'#f3eede')
      return w+4
    }
    const w=30+rnd()*10
    rect(l-3,b-5,w+8,5,'#8d9294')
    g.fillStyle=pick('#b9772f','#a8652a','#c98d42','#94561f')
    g.beginPath();g.ellipse(l+w/2,b-12,w/2,11,0,0,Math.PI*2);g.fill()
    g.fillStyle='#e6b673aa';g.beginPath();g.ellipse(l+w*.42,b-17,w*.27,4,0,0,Math.PI*2);g.fill()
    return w+4
  })
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return material=new T.MeshStandardMaterial({map,roughness:.6,emissiveMap:map,emissive:0x6d6960})
}

type Slab=(m:T.Material,x:number,h:number,z:number,w:number,b:number,d:number,color:number)=>void
type Block=(p:[number,number,number],w:number,h:number,d:number,color:number)=>void
/** One shop between x0 and x1. `v` is the wall face, `out` points into the ground. */
export function stall(batch:Batch,s:Subway,floor:number,slab:Slab,block:Block,x0:number,x1:number,side:-1|1,trade:Trade,lod:number){
  const v=side*s.width/2,x=(x0+x1)/2,w=x1-x0,angle=s.angle+(side>0?Math.PI:0)
  const at=(d:number)=>v+side*d
  const q=new T.Quaternion().setFromAxisAngle(up,-angle)
  const sheet=(index:number,u:number,y:number,d:number,a:number,b:number)=>{
    const p=s.point(u,at(d))
    batch.stamp(cell(index),finish(),p[0],floor+y,p[1],a,b,1,q,0xffffff)
  }
  const white=0xe3e2dc,top=2.12
  // Sign box over the opening, clear of heads.
  block([x,2.37,at(-.06)],w,.46,.16,0x8d8b84)
  const index=signs.findIndex(s=>s.trade===trade)
  if(index>=0)sheet(index,x,2.37,-.15,Math.min(w-.12,2.6),.42)
  for(const u of [x0+.045,x1-.045])block([u,top/2,at(0)],.09,top,.12,white)
  if(trade==='shut'){
    sheet(6,x,1.06,.02,w-.18,top)
    block([x,top-.06,at(-.05)],w-.1,.17,.14,0x85837b)
    return
  }
  const door=.92,right=side>0,l=right?x0+.09:x0+.09+door,r=right?x1-.09-door:x1-.09,m=(l+r)/2,n=r-l
  sheet(7,m,.34,-.01,n,.68)
  block([m,.34,at(.07)],n,.68,.13,0x9c8c79)
  block([m,.71,at(-.02)],n,.06,.22,white)
  for(const k of [0,1,2])block([l+k*n/2,1.41,at(0)],.06,1.36,.07,white)
  block([m,1.74,at(0)],n,.05,.07,white)
  block([x,top-.03,at(0)],w,.07,.1,white)
  // The room behind: goods on the back wall, a counter, a lamp.
  const deep=1.35
  slab(tile,x,1.3,at(deep+.06),w,2.6,.1,0xd8d2c3)
  for(const u of [x0-.03,x1+.03])slab(tile,u,1.3,at(deep/2),.06,2.6,deep,0xcfc8b8)
  slab(tile,x,-.05,at(deep/2),w,.1,deep,0x8f8577)
  slab(tile,x,2.6,at(deep/2),w,.08,deep,0xd9d5ca)
  sheet(8+shelves[trade]!,x,1.36,deep-.02,w-.1,1.9)
  slab(light,x,2.5,at(.7),w*.6,.05,.14,0xffffff)
  if(lod)return
  block([m,.47,at(.42)],n-.1,.92,.42,0xa08a6b)
  block([m,.95,at(.4)],n-.06,.04,.5,0xd8d4c8)
  // The door stands open against the inner side wall.
  const hinge=right?x1-.12:x0+.12
  block([hinge,1.03,at(.5)],.05,2.04,.84,white)
  block([hinge,1.36,at(.5)],.056,1.2,.66,0x6f858d)
}
