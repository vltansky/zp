import {isTransportPrint,transportPrint,type StreetPrint} from './transportPrints.ts'
import {stopPrint} from './stopPrints.ts'
import type {StopPrint} from './septemberStops.ts'
import type {Rear2016} from './sobornyiAds2016.ts'
import type {Design} from './sobornyiAds2015.ts'
import {demosPortrait,pen} from './sobornyiPrints2016.ts'
import {archivePrint} from './sobornyiPrints.ts'
import {isRoadPrint,roadsidePrint} from './roadsidePrints.ts'
import type {RoadPrint} from './roadsideAds.ts'
import * as T from 'three'
import type {Batch} from './street.ts'
import type {Artwork} from './avenueLayout.ts'
import {uploadOnce} from './uploadOnce.ts'
import {device} from './deviceProfile.ts'

const plate=new T.PlaneGeometry(),up=new T.Vector3(0,1,0)
// Each print is bound to a documented location in avenueLayout. Its texture
// outlives individual tiles and contains no third-party photograph.
export type AdPrint='demos'|'jewellery'|'bank'|'welcome'|'miraton'|'field'|`sep:${Design}`
type Print=StreetPrint|StopPrint|`road:${RoadPrint}`|AdPrint|Artwork|'red-ad'|'yellow-ad'|`cafe:${string}`|'menu'
const stock=new Map<Print,T.MeshStandardMaterial>()
function print(kind:Print){
  const existing=stock.get(kind)
  if(existing)return existing
  const c=document.createElement('canvas')
  if(isTransportPrint(kind)){
    transportPrint(c,kind)
  }else if(kind==='tea'||kind==='station'||kind==='lotos'||kind==='taxi'||kind==='notices'){
    stopPrint(c,kind)
  }else if(kind.startsWith('road:')&&isRoadPrint(kind.slice(5))){
    roadsidePrint(c,kind.slice(5) as RoadPrint)
  }else if(kind.startsWith('sep:')){
    archivePrint(c,kind.slice(4) as Design)
  }else{
    const w=kind==='optics'?1024:kind==='menu'?128:512,h=kind==='optics'?256:kind.startsWith('cafe:')?112:kind==='menu'?224:768
    const scale=Math.min(1,device.textureSize/Math.max(w,h))
    c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
    const g=c.getContext('2d')!
    if(scale<1)g.scale(c.width/w,c.height/h)
    const rect=(x:number,y:number,w:number,h:number,color:string)=>{
      g.fillStyle=color;g.fillRect(x,y,w,h)
    }
    const oval=(x:number,y:number,w:number,h:number,color:string,angle=0)=>{
      g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fillStyle=color;g.fill()
    }
    const label=(text:string,x:number,y:number,size:number,color='#fff',width=470)=>{
      g.font='bold '+size+'px Arial';g.textAlign='center';g.fillStyle=color;g.fillText(text,x,y,width)
    }
    if(kind==='demos'){
    rect(0,0,512,768,'#151315')
    g.fillStyle='#eec577';g.textAlign='center'
    g.save();g.scale(2,1);g.font='bold 126px Georgia, serif'
    for(const [i,letter] of [...'DEMOS'].entries())g.fillText(letter,128,143+i*142)
    g.restore()
  }else if(kind==='jewellery'){
    demosPortrait(pen(g),512,768)
  }else if(kind==='bank'){
    rect(0,0,512,768,'#fff8e4')
    rect(0,0,512,172,'#255078')
    label('Індустріалбанк',256,110,65)
    label('25',256,485,316,'#255078')
    label('років',256,622,117,'#ba812f')
    rect(0,722,512,46,'#255078')
  }else if(kind==='welcome'||kind==='miraton'||kind==='field'){
    // Horizontal prints share the stock sheet, with square lettering on a 2:1 face.
    g.scale(1,3)
    if(kind==='miraton'){
      rect(0,0,512,256,'#bd2833')
      label('Розпродаж',256,112,79)
      rect(0,164,512,92,'#242125')
      label('MIRATON',256,231,62)
    }else{
      rect(0,0,512,256,'#619ccd')
      for(let i=0;i<18;i++)rect(i*29,178+(i*41)%54,28,90,kind==='field'?'#456134':'#294867')
      if(kind==='welcome'){
        label('Вас вітає місто',256,85,43)
        label('Запоріжжя!',256,155,70)
      }
    }
  }else if(kind==='red-ad'){
    // Colour fields from the 2012 views. Avoid copying dated prices.
    rect(0,0,512,768,'#fff4e0')
    rect(0,0,512,413,'#ae2927')
    oval(135,258,86,93,'#fcefe5')
    oval(322,241,114,135,'#74a743',.29)
    label('Завжди',255,102,79)
    label('на зв’язку',256,540,78,'#b21f27')
    label('life:)',392,714,73,'#b21f27',165)
  }else if(kind==='yellow-ad'){
    rect(0,0,512,768,'#302b24')
    rect(12,18,488,208,'#edbc39')
    label('ЗНИЖКИ',256,160,104,'#272122')
    label('%',256,523,326,'#edbc39')
    rect(12,584,488,54,'#faf0d2')
    rect(12,665,488,70,'#edbc39')
  }else if(kind==='menu'){
    // One chalk board shared by every cafe: a heading and blank lines,
    // no invented dishes or prices.
    rect(0,0,128,224,'#5a3f2a');rect(7,7,114,210,'#23292a')
    g.font='bold 27px Arial';g.textAlign='center';g.fillStyle='#f3ecd8';g.fillText('МЕНЮ',64,44,104)
    g.fillStyle='#e5b867';g.fillText('КАВА',64,84,104)
    for(let i=0;i<5;i++)rect(22,112+i*20,i%2?62:84,3,'#cfc9b8')
  }else if(kind.startsWith('cafe:')){
    rect(0,0,512,112,'#263730')
    rect(0,102,512,7,'#eab668')
    label(kind.slice(5),256,54,69,'#fff4d8')
  }else if(kind==='ukrtelecom'){
    // June 2017. Retain the observed colour fields and legible headline.
    // The tree hides part of the price and conditions, so omit that offer.
    rect(0,0,512,768,'#343872')
    rect(0,84,512,458,'#a3c875')
    label('Укртелеком',352,59,40)
    for(const [i,color] of ['#4caad4','#70ba57','#b54476'].entries())
      oval(105+26*i,41+i*4,18,17,color)
    oval(220,521,330,46,'#343872',-.13)
    oval(143,404,106,111,'#55617b')
    oval(198,239,71,122,'#513940',.24)
    oval(209,357,89,158,'#c5e2ed',.18)
    oval(224,220,48,66,'#e3ae8c',.16)
    oval(199,165,23,61,'#65423b',.84)
    oval(222,212,5,3,'#553637')
    oval(252,210,4,3,'#553637')
    oval(239,247,12,3,'#a35951')
    oval(169,362,32,117,'#94b7da',.29)
    oval(212,416,65,19,'#e9b596',-.29)
    oval(256,316,40,17,'#e9b596',.62)
    g.save();g.translate(289,411);g.transform(1,-.1,-.26,1,0,0)
    rect(-62,-8,194,15,'#303b50');rect(0,-135,153,134,'#555e78')
    g.restore()
    rect(38,569,436,64,'#b44265');rect(38,638,436,61,'#196760')
    label('Легке переключення',256,612,34)
  }else if(kind==='travel'){
    rect(0,0,512,768,'#ffbe45')
    label('Barcelona',305,109,66,'#9d4322')
    label('Tel Aviv',201,217,95,'#628331')
    label('Istanbul',332,301,60,'#703426')
    label('Antalya',337,428,67,'#af4922')
    rect(0,497,512,13,'#482d21')
    label('Milan',147,628,83,'#552e25')
    label('Munich',214,705,49,'#63823b')
    for(const [x,y] of [[69,419],[117,446],[387,674]]){
      oval(x,y-106,16,19,'#a63818')
      oval(x,y-57,22,42,'#a63818',-.15)
      rect(x-10,y-37,9,58,'#a63818');rect(x+6,y-37,9,58,'#a63818')
      rect(x+31,y-9,42,32,'#a63818')
    }
  }else{
    // Central Optics, August 2021. The eye and slogan span several
    // transom panes above the entrance, behind the metal dividers.
    rect(0,0,1024,256,'#071837')
    oval(653,142,352,109,'#5fbdec',-.02)
    oval(650,140,270,95,'#aee3fb')
    oval(634,133,98,98,'#065894')
    for(let i=0;i<160;i++){
      const a=i*Math.PI/80
      oval(634+Math.cos(a)*69,133+Math.sin(a)*69,22,1.7,i%3?'#449ee6':'#98f1ff',a)
    }
    oval(634,133,43,43,'#052247');oval(662,109,19,19,'#eafaff')
    for(const [i,line] of ['НАМ','ДОВІРЯЮТЬ','ЯК СВОЇМ','ОЧАМ'].entries())label(line,143,53+i*50,33,'#fff',260)
    }
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const material=new T.MeshStandardMaterial({map,roughness:.8})
  stock.set(kind,material)
  return material
}

// The same print on a moving vehicle, whose fleet draws its own instances.
export const rearAd=(kind:Rear2016)=>print(`sep:${kind}`)

export function menu(batch:Batch,x:number,y:number,z:number,q:T.Quaternion,width:number,height:number){
  batch.stamp(plate,print('menu'),x,y,z,width,height,1,q,0xffffff)
}

export function poster(batch:Batch,kind:Print,x:number,y:number,z:number,angle:number,width:number,height:number,geometry:T.BufferGeometry=plate){
  batch.stamp(geometry,print(kind),x,y,z,width,height,1,new T.Quaternion().setFromAxisAngle(up,-angle),0xffffff)
}
