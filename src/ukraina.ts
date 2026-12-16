import {displayGlass} from './shopGlass.ts'
import {Face,type Batches} from './masonry.ts'
import type {Point} from './types.ts'

export const ukrainaId=60908531
const limestone=0xbeb8a4, joint=0x827e70, cladding=0x829196, satin=0x68767b
const mullion=0x495455, roof=0x686b62, navy=0x164276, gold=0xb8a45c
const podiumHeight=7.25, blockHeight=21.2

function jointed(f:Face,x:number,y:number,w:number,h:number,d:number,tint:number,seam:number,lod:number){
  f.panel(x,y,w,h,d,tint,f.batches.paint,3.7,.9)
  const cols=Math.max(1,Math.round(w/2.04))
  const rows=Math.max(1,Math.round(h/1.08))
  if(lod<2)for(let i=1;i<cols;i++)f.panel(x-w/2+i*w/cols,y,.023,h,d+.009,seam)
  for(let i=1;i<rows;i++)f.panel(x,y+i*h/rows,w,.026,d+.011,seam)
}

function glazed(f:Face,x:number,y:number,w:number,h:number,d:number,cols:number,lod:number,tint:number,seed:number){
  f.box(x,y,w+.14,h+.14,d-.025,.15,mullion)
  f.pane(x,y+.065,w,h,d,(seed%4)+4,tint)
  if(lod<2)for(let i=1;i<cols;i++)f.box(x-w/2+i*w/cols,y+.04,.047,h+.06,d+.034,.062,mullion)
}

function podium(f:Face,y:number,lod:number,publicFace:boolean){
  const w=f.length, c=w/2
  f.box(c,y+3.83,w,.83,publicFace?1.02:.22,publicFace?1.09:.29,satin,true)
  if(!publicFace||w<2)return
  const bays=Math.max(1,Math.round(w/4.8)), bay=w/bays
  for(let i=0;i<bays;i++){
    const x=(i+.5)*bay
    displayGlass(f,x,y+.14,bay*.92,3.56,i%4)
    if(lod<2)for(let k=-1;k<=1;k++)f.box(x+k*bay*.23,y+.1,.06,3.62,.324,.11,mullion)
    f.box(x-bay/2+.067,y,.24,3.84,.36,.37,cladding)
    if(lod<2){
      f.panel(x,y+2.64,bay*.92,.061,.336,mullion)
      f.panel(x,y+.11,bay*.92,.22,.336,0x4d5555)
    }
    if(lod===0&&i%3===1){
      f.box(x,y+.29,.066,2.34,.349,.046,mullion)
      for(const side of [-1,1])f.box(x+side*.14,y+1.13,.054,.37,.39,.065,0xaeb0a4)
    }
  }
}

function stripe(f:Face,points:number[],y:number,d:number,far:boolean){
  const [a,b,c,e]=points
  for(const offset of [0,.30]){
    const h=offset===0?.135:.28
    const bend=far?-.78:.78
    const z=y+offset
    f.poly([a,z,d],[b,z,d],[b,z+h,d],[a,z+h,d],navy)
    f.poly([b,z,d],[c,z+bend,d],[c,z+bend+h,d],[b,z+h,d],navy)
    f.poly([c,z+bend,d],[e,z+bend,d],[e,z+bend+h,d],[c,z+bend+h,d],navy)
  }
}

function roofSign(f:Face,top:number,lod:number){
  const w=f.length,c=w/2
  const d=-.38
  const title='УКРАЇНА', step=w*.061
  for(const [i,ch] of [...title].entries()){
    const x=c+(i-3)*step
    f.text(ch,x,top+.37,step*1.18,d,gold)
    if(lod<2)f.box(x,top,.061,1.72,d-.12,.053,0x687271,true)
  }
  stripe(f,[w*.157,w*.244,w*.27,w*.295],top+.61,d,false)
  stripe(f,[w*.705,w*.73,w*.756,w*.843],top+1.39,d,true)
  f.text('ТОРГОВИЙ',w*.076,top+.55,w*.020,d,0x544f3f)
  f.text('ЦЕНТР',w*.921,top+.55,w*.020,d,0x544f3f)
  if(lod<2)for(const share of [.045,.113,.158,.24,.277,.726,.758,.839,.882,.954]){
    f.box(w*share,top,.043,share>.24&&share<.76?1.56:1.25,d-.064,.052,0x606b69,true)
  }
}

function adPanels(f:Face,y:number,lod:number){
  const w=f.length, left=w*.083, right=w*.921
  f.box(left,y+4.69,w*.113,12.67,.097,.061,0xa64e29)
  for(const [i,ch] of [...'АЛЛО'].entries()){
    f.text(ch,left,y+13.12-i*1.37,1.38,.112,0xf0e6d5)
  }
  f.text('ТЦ «УКРАЇНА»',left,y+5.29,.42,.113,0xe5c9ae)
  f.box(right,y+4.69,w*.113,12.67,.097,.061,0x85375c)
  f.panel(right,y+4.69,w*.113,1.19,.107,0xb49c56)
  f.text('ДЕТСКИЙ МИР',right,y+14.9,.65,.111,0xeed084)
  f.text('ІГРАШКИ',right,y+13.64,.46,.111,0xddb6c9)
  f.text('ДИТЯЧИЙ ОДЯГ',right,y+7.6,.47,.111,0xe1bbcf)
  // Painted display forms suggest the period banner. The photographed
  // illustration is replaced by simple geometric shapes.
  const d=.113
  f.poly([right-.95,y+9.14,d],[right+.95,y+9.14,d],
    [right+.48,y+12.13,d],[right-.48,y+12.13,d],0xc7adbc)
  f.poly([right-1.53,y+10.94,d],[right-1.02,y+10.44,d],
    [right-.29,y+11.77,d],[right-.49,y+12.12,d],0xc7adbc)
  f.poly([right+1.02,y+10.44,d],[right+1.53,y+10.94,d],
    [right+.49,y+12.12,d],[right+.29,y+11.77,d],0xc7adbc)
  f.panel(right,y+12.14,.65,.65,d,0xd7b4a1)
  f.box(w*.5,y+4.69,w*.719,3.04,.118,.13,0xa3b2b7)
  f.text('YABLOKI',w*.526,y+5.04,2.23,.135,0x3e4c50)
  const x=w*.409
  f.box(x,y+5.15,1.59,1.65,.141,.039,0x87944c)
  f.poly([x-.06,y+6.24,.146],[x+.11,y+6.24,.146],
    [x+.69,y+7.32,.146],[x+.25,y+7.07,.146],0xc7bd63)
  if(lod<2)f.text('ДИТЯЧІ ТОВАРИ',right,y+5.19,.35,.111,0x5a4639)
}

function front(f:Face,y:number,top:number,lod:number){
  const w=f.length, c=w/2
  podium(f,y,lod,true)
  jointed(f,c,y+4.66,w,top-y-4.66,.051,cladding,0x69777a,lod)
  jointed(f,c,y+7.64,w*.683,top-y-7.63,.075,limestone,joint,lod)
  const bay=w*.683/6
  for(let i=0;i<6;i++){
    const x=c+(i-2.5)*bay
    for(const [row,level] of [10.02,13.17,16.3].entries()){
      glazed(f,x,y+level,bay*.72,1.07,.129,5,lod,0x8b9da0,i+row)
      f.box(x,y+level-.051,bay*.78,.083,.157,.13,0xa2a296)
    }
    if(lod<2){
      for(const h of (i%2?[12.41,15.56]:[11.96,15.09,19.18])){
        const xMark=x+bay*(i%2?.34:-.32)
        f.poly([xMark-.34,y+h,.089],[xMark+.4,y+h+.26,.089],
          [xMark+.12,y+h+.52,.089],[xMark-.2,y+h+.4,.089],0x8d8a79)
        f.panel(xMark,y+h-.29,.053,.76,.091,0x737566)
      }
    }
  }
  f.box(c,top-.115,w,.164,.172,.27,0x888d86,true)
  adPanels(f,y,lod)
  roofSign(f,top,lod)
}

function returnWall(f:Face,y:number,top:number,lod:number){
  const w=f.length
  const band=w*.39
  jointed(f,band*.5,y+podiumHeight,band,top-y-podiumHeight,.056,cladding,0x69777a,lod)
  jointed(f,(w+band)/2,y+podiumHeight,w-band,top-y-podiumHeight,.056,limestone,joint,lod)
  for(const [i,h] of [8.25,11.19,14.26,16.91].entries()){
    glazed(f,w*.535,y+h,w*.248,1.25,.124,4,lod,0x84969c,i)
  }
  f.box(band*.52,y+7.45,band*.78,10.65,.105,.054,0x6e909f)
  f.text('ОРБІТА',band*.52,y+16.42,.77,.123,0xcbb8a4)
  f.text('ТУР',band*.52,y+15.64,.62,.123,0xeee2d3)
  f.box(band*.52,y+11.9,band*.76,1.02,.123,.051,0x814933)
  f.text('ПОДОРОЖІ',band*.52,y+12.14,.47,.137,0xe6ccae)
}

function storeSigns(f:Face,y:number){
  const w=f.length
  for(const [label,share,color,ink] of [
    ['MEGASPORT',.19,0x839291,navy],['OGGI',.42,0x474743,0xe3dfd0],
    ['ВЗУТТЯ',.63,0x745347,0xe6d8c2],['ОДЯГ',.84,0x585755,0xe5dcce]
  ] as const){
    f.panel(w*share,y+4.81,w*.18,1.49,.076,color)
    f.text(label,w*share,y+5.14,.72,.093,ink)
  }
}

// Archive street views walk121 and walk126 (2015) show the Sobornyi
// elevation and Zaitseva return. Color, setback and heights are estimated
// from the photos. Lettering and banner motifs are generated from geometry.
// https://img-fotki.yandex.ru/get/5204/11705260.24/0_11610a_5ef6fbbf_XL.jpg
// https://img-fotki.yandex.ru/get/9802/11705260.24/0_11610f_e3485fa0_XL.jpg
export function ukraina(b:Batches,ring:Point[],y:number,bottom:number,lod:number,
  cap:(b:Batches,ring:Point[],top:number,tint:number)=>void){
  const low=y+podiumHeight,top=y+blockHeight
  // The long northeast-facing edge runs from the east wing toward Zaitseva.
  const faces=ring.map((a,i)=>new Face(a,ring[(i+1)%ring.length],b))
  const streetIndex=faces.findIndex(f=>f.length>110&&f.u<0&&f.v<0)
  const street=faces[streetIndex]
  cap(b,ring,low,roof)
  for(const [i,f] of faces.entries()){
    f.panel(f.length*.5,bottom,f.length,low-bottom,0,cladding,b.paint)
    if(f===street)continue
    podium(f,y,lod,streetIndex>=0&&[1,2,3,4,5,6,7,8,9].includes((i-streetIndex+ring.length)%ring.length))
  }
  if(!street)return
  const end=street.length-.39,start=end-55.7,depth=-25.4
  const point=(x:number,d:number):Point=>[street.x+x*street.u-d*street.v,street.z+x*street.v+d*street.u]
  const high=[point(start,0),point(end,0),point(end,depth),point(start,depth)]
  cap(b,high,top,roof)
  for(const [i,a] of high.entries()){
    const f=new Face(a,high[(i+1)%high.length],b)
    jointed(f,f.length*.5,low,f.length,top-low,0,i===0?cladding:limestone,joint,lod)
    if(i===0)front(f,y,top,lod)
    if(i===1)returnWall(f,y,top,lod)
  }
  const lowerFront=new Face(point(0,0),point(start,0),b)
  podium(lowerFront,y,lod,true)
  jointed(lowerFront,start*.5,y+4.66,start,podiumHeight-4.66,.05,cladding,0x677478,lod)
  storeSigns(lowerFront,y)
}
