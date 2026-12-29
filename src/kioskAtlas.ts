import {grillMenu} from './grillMenu.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {uploadOnce} from './uploadOnce.ts'
import type {BoardLabel} from './shopBoardPlan.ts'

// One painted sheet for every street kiosk: fascia signs at the top and
// window displays below. Each tile has its own plane geometry so all kiosks
// of a page share one instanced mesh per tile. Lettering and colours are
// generic. No trademarks or photographs are copied into the build.
export type Sign='ice'|'grass'|'services'|'mayak'|'mall'|'pressa'|'presa'|'produkty'|'produkty-ua'|'tobacco'|'cigarettes'|'tsvety'|'kvity'|
  'bistro'|'shawarma'|'shawarma-dog'|'coffee'|'chebureki'|'beer'|'icecream'|'red'|'blue'|'meat'|'sausage'|'lavazza'|'takeaway'|'doner'|'grill'|'grey'
export type Display='drinks'|'tobacco'|'press'|'snacks'|'flowers'|'kitchen'|'shutter'|'posters'|'cup'|'cola'|'balls'|'menu'|'green-menu'|'yellow-menu'|'wrap'|'prep'
const signs:[Sign,string,string,string][]=[
  ['pressa','ПРЕССА','#f2c230','#173f86'],['presa','ПРЕСА','#f2c230','#173f86'],
  ['produkty','ПРОДУКТЫ','#2f7a3a','#ffffff'],['produkty-ua','ПРОДУКТИ','#efe6c8','#8b1e1e'],
  ['tobacco','ТАБАК · НАПИТКИ','#c8201f','#ffffff'],['cigarettes','СИГАРЕТЫ · ВОДА','#1b2f6b','#ffd23f'],
  ['tsvety','ЦВЕТЫ','#1f5d33','#ffffff'],['kvity','КВІТИ','#f6f4ee','#2a7a35'],
  ['bistro','БИСТРО','#8b1e1e','#fff7d9'],
  ['shawarma','ШАУРМА','#b8161b','#ffd23f'],['shawarma-dog','ШАУРМА · ХОТ-ДОГ','#ffcc2a','#b8161b'],
  ['coffee','КОФЕ · ЧАЙ','#4a2b1c','#f3dfb6'],['chebureki','ЧЕБУРЕКИ','#ffcc2a','#b8161b'],
  ['beer','ПИВО · ВОДЫ','#1b4fa0','#ffffff'],['icecream','МОРОЖЕНОЕ','#ffffff','#1f58b5'],
  ['red','','#d21a1f','#ffffff'],['blue','','#163f99','#ffffff'],['grey','','#8d9293','#ffffff'],
  // Liveries of two local meat chains, without their names.
  ['meat','М’ЯСО · КОВБАСИ','#4a2a1b','#ffffff'],['sausage','КОВБАСНІ ВИРОБИ','#efe4c6','#7a1a24'],
  ['doner','ДОНЕР-КЕБАБ','#ffd037','#ac1913'],['grill','ШАУРМА  •  ШАШЛЫК','#235834','#fff6d7'],
  ['grass','Grass club','#37683b','#faf4db'],['services','Принтер • Обмін валют • Ремонт годин','#184882','#fff4ce'],
  ['mayak','Маяк','#394443','#fa372d'],['mall','УНІВЕРМАГ «УКРАЇНА»','#e5b63d','#573420'],
  ['lavazza','LAVAZZA','#26275c','#ffffff'],['takeaway','COFFEE SHOP','#26275c','#ffffff'],
  ['ice','АЙС','#1c4086','#ffdb39']
]
const displays:Display[]=['drinks','tobacco','press','snacks','flowers','kitchen','shutter','posters','cup','cola','balls','menu','green-menu','yellow-menu','wrap','prep']
// Pack full rows to keep all existing tiles disjoint as the signs grow.
// The slot after the last sign holds the short words of the shop A-boards.
const boardLabels:Record<BoardLabel,[string,string]>={coffee:['КАВА','з собою'],sale:['ЗНИЖКИ','−20%'],cut:['СТРИЖКИ','без запису'],entry:['ВХІД','ласкаво просимо']}
const S=1024,signW=512,signH=64,tile=256,shelf=Math.ceil((signs.length+1)/2)*signH
const SH=shelf+Math.ceil(displays.length/4)*tile

let glow=0
let sheet:{material:T.MeshStandardMaterial,shut:T.MeshStandardMaterial,sign:Map<Sign,T.PlaneGeometry>,display:Map<Display,T.PlaneGeometry>,label:Map<BoardLabel,T.PlaneGeometry>}|undefined

function region(x:number,y:number,w:number,h:number){
  const g=new T.PlaneGeometry()
  const uv=g.getAttribute('uv') as T.BufferAttribute
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*w)/S,1-(y+(1-uv.getY(i))*h)/SH)
  return g
}

function paint(){
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/Math.max(S,SH))
  canvas.width=Math.round(S*scale);canvas.height=Math.round(SH*scale)
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(scale,scale)
  let seed=90173
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  const any=<V>(list:V[])=>list[Math.floor(rnd()*list.length)]
  const rect=(x:number,y:number,w:number,h:number,c:string|CanvasGradient)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  signs.forEach(([name,text,ground,ink],i)=>{
    const x=(i%2)*signW,y=Math.floor(i/2)*signH
    rect(x,y,signW,signH,ground)
    const fade=g.createLinearGradient(0,y,0,y+signH)
    fade.addColorStop(0,'#ffffff30');fade.addColorStop(.5,'#ffffff00');fade.addColorStop(1,'#00000038')
    rect(x,y,signW,signH,fade)
    g.fillStyle=ink
    if(name==='ice'){
      g.textAlign='center';g.textBaseline='middle';g.font='italic bold 26px Arial'
      g.fillStyle='#f7f7fa';g.fillText('Ситно!   Перекус!',x+153,y+36,271)
      g.font='bold 45px Arial';g.fillStyle=ink;g.fillText(text,x+398,y+40)
      g.beginPath();g.moveTo(x+332,y+22);g.lineTo(x+358,y+9);g.lineTo(x+376,y+15)
      g.lineTo(x+396,y+5);g.lineTo(x+439,y+17);g.lineTo(x+455,y+11);g.lineTo(x+475,y+22)
      g.strokeStyle='#eee6ef';g.lineWidth=6;g.stroke();g.strokeStyle='#7c418d';g.lineWidth=4;g.stroke()
    }else if(name==='mayak'){
      g.textAlign='center';g.textBaseline='middle';g.font='bold 55px Georgia, serif'
      g.save();g.translate(x+signW/2,y+signH/2);g.scale(2.22,1)
      g.fillText(text,0,1);g.restore()
    }else if(text){
      g.font='bold 44px Arial';g.textAlign='center';g.textBaseline='middle'
      g.fillText(text,x+signW/2,y+signH/2+2,signW-40)
    }else{
      // Soft-drink and beer bands: a white wave across a saturated ground.
      g.beginPath();g.moveTo(x,y+40)
      for(let k=0;k<=signW;k+=8)g.lineTo(x+k,y+36+Math.sin(k/60)*12)
      for(let k=signW;k>=0;k-=8)g.lineTo(x+k,y+44+Math.sin(k/60+.6)*10)
      g.fill()
    }
    rect(x,y,signW,3,'#00000055');rect(x,y+signH-3,signW,3,'#00000066')
  })
  Object.values(boardLabels).forEach(([title,note],i)=>{
    const x=signs.length%2*signW+i*128,y=Math.floor(signs.length/2)*signH
    rect(x,y,128,signH,'#f7f3e6')
    g.textAlign='center';g.textBaseline='middle'
    g.fillStyle='#1c1e22';g.font='bold 28px Arial';g.fillText(title,x+64,y+25,116)
    g.fillStyle='#a3231f';g.font='bold 15px Arial';g.fillText(note,x+64,y+50,112)
  })
  displays.forEach((name,i)=>{
    const x=(i%4)*tile,y=shelf+Math.floor(i/4)*tile
    g.save();g.beginPath();g.rect(x,y,tile,tile);g.clip()
    rect(x,y,tile,tile,'#2c2823')
    if(name==='drinks'||name==='snacks'||name==='tobacco'){
      for(let shelf=0;shelf<5;shelf++){
        const base=y+50+shelf*50
        for(let k=x+3;k<x+tile-6;){
          if(name==='drinks'){
            const w=10+rnd()*7,h=26+rnd()*20,c=any(['#3a7d2c','#b31d1d','#1d3f9a','#e9e5d6','#d98c12','#6d3a16','#9fc3d4','#262626'])
            rect(k,base-h+8,w,h-8,c);rect(k+w*.3,base-h,w*.4,9,c);rect(k+1,base-h*.55,w-2,7,any(['#ffffff','#f6d443','#e23a2a']))
            k+=w+2
          }else if(name==='snacks'){
            const w=18+rnd()*12,h=24+rnd()*16
            rect(k,base-h,w,h,any(['#f5c400','#d92c20','#1f7fd1','#2f9e44','#f07f1a','#7a3fb0']))
            rect(k+3,base-h+6,w-6,6,'#ffffffaa');k+=w+2
          }else{
            const w=14,h=20
            rect(k,base-h,w,h,any(['#f4f1ea','#cf1f25','#1f3e94','#d9b24a','#141414','#7bb0d6']))
            rect(k,base-h+12,w,4,'#ffffffbb');k+=w+1
          }
        }
        rect(x,base,tile,5,'#c9c4b6');rect(x,base+5,tile,4,'#00000080')
      }
      // Price cards and stickers stuck on the inside of the glass.
      for(let k=0;k<5;k++)rect(x+rnd()*220,y+rnd()*210,26,18,any(['#fff6a8','#ffffff','#ff4b3e']))
    }else if(name==='press'){
      rect(x,y,tile,tile,'#3a3733')
      for(let row=0;row<4;row++)for(let col=0;col<6;col++){
        const px=x+4+col*42,py=y+6+row*62
        rect(px,py,38,56,any(['#e8423a','#f2f2ee','#2b6cc4','#f0c419','#ef7fb0','#3aa35a','#e5e1d3']))
        rect(px+3,py+4,32,10,any(['#ffffff','#141414','#b31313']))
        rect(px+5,py+20,26,26,any(['#d8a07c','#8a6a5a','#c2c9d0','#e7b9a5']))
      }
      for(let k=0;k<6;k++)rect(x+k*43,y+tile-30,40,28,'#e9e6dc')
    }else if(name==='flowers'){
      rect(x,y,tile,tile,'#4f6a3e')
      for(let k=0;k<420;k++){
        const px=x+rnd()*tile,py=y+30+rnd()*tile*.8
        g.fillStyle=k<160?any(['#3d6b2f','#2c5223','#5c8a3d']):any(['#d0142c','#f6f2ea','#f7c51e','#e86aa4','#ff7b2e','#9c1d5c'])
        g.beginPath();g.arc(px,py,k<160?6:3+rnd()*4,0,7);g.fill()
      }
      for(let k=0;k<6;k++)rect(x+k*43+4,y+tile-46,32,44,any(['#3a4f6d','#6d6d6d','#3b3b3b']))
    }else if(name==='kitchen'){
      rect(x,y,tile,tile,'#d9d4c8')
      rect(x,y+8,tile,62,'#f2e64a')
      for(let k=0;k<3;k++){rect(x+10+k*82,y+16,70,46,'#ffffff');rect(x+14+k*82,y+20,62,22,any(['#c9873c','#b36b2a','#d9a35e']))}
      // A vertical grill with its stacked cone of meat.
      rect(x+30,y+90,70,150,'#8d8f90');rect(x+44,y+96,42,130,'#8a4d22');rect(x+48,y+100,10,120,'#b06a33')
      rect(x+120,y+150,130,90,'#bfc2c4');rect(x+120,y+140,130,10,'#9b9fa3')
    }else if(name==='shutter'){
      rect(x,y,tile,tile,'#b9bcb8')
      for(let k=0;k<tile;k+=8){rect(x,y+k,tile,2,'#8e918d');rect(x,y+k+2,tile,1,'#dfe2de')}
      for(let k=0;k<24;k++)rect(x+rnd()*tile,y+rnd()*tile,2+rnd()*30,1+rnd()*3,any(['#6a5a4a55','#3b6fb455','#c22a2a44']))
    }else if(name==='cup'){
      // Printed coffee-kiosk panel: a steaming cup on a dark ground.
      const ground=g.createLinearGradient(0,y,0,y+tile)
      ground.addColorStop(0,'#3b2216');ground.addColorStop(1,'#120a06');rect(x,y,tile,tile,ground)
      g.fillStyle='#f4efe6';g.beginPath();g.moveTo(x+64,y+92);g.lineTo(x+192,y+92);g.lineTo(x+176,y+222);g.lineTo(x+80,y+222);g.fill()
      g.fillStyle='#6b3b1f';g.beginPath();g.ellipse(x+128,y+94,62,12,0,0,7);g.fill()
      g.strokeStyle='#f4efe6';g.lineWidth=10;g.beginPath();g.arc(x+190,y+150,22,-1.4,1.4);g.stroke()
      g.strokeStyle='#ffffff66';g.lineWidth=5
      for(const k of [-24,0,24]){g.beginPath();g.moveTo(x+128+k,y+76);g.bezierCurveTo(x+110+k,y+50,x+146+k,y+40,x+128+k,y+14);g.stroke()}
    }else if(name==='cola'){
      rect(x,y,tile,tile,'#d21a1f')
      g.fillStyle='#ffffff';g.beginPath();g.moveTo(x,y+170)
      for(let k=0;k<=tile;k+=8)g.lineTo(x+k,y+160+Math.sin(k/40)*18)
      for(let k=tile;k>=0;k-=8)g.lineTo(x+k,y+180+Math.sin(k/40+.7)*14)
      g.fill()
      g.fillStyle='#4a0d0b';g.beginPath();g.moveTo(x+110,y+20);g.lineTo(x+146,y+20);g.lineTo(x+150,y+70)
      g.quadraticCurveTo(x+172,y+100,x+160,y+140);g.lineTo(x+96,y+140);g.quadraticCurveTo(x+84,y+100,x+106,y+70);g.fill()
    }else if(name==='balls'){
      rect(x,y,tile,tile,'#ffd21f')
      for(let k=0;k<12;k++){
        g.fillStyle=any(['#1d3f8f','#d81f26','#1f8f3a','#f07f1a'])
        g.beginPath();g.arc(x+32+(k%4)*64,y+40+Math.floor(k/4)*60,24,0,7);g.fill()
        g.fillStyle='#ffffff';g.font='bold 22px Arial';g.textAlign='center';g.textBaseline='middle'
        g.fillText(String(1+Math.floor(rnd()*49)),x+32+(k%4)*64,y+41+Math.floor(k/4)*60)
      }
      rect(x,y+212,tile,44,'#1d3f8f')
    }else if(name==='green-menu'||name==='yellow-menu'||name==='wrap'){
      grillMenu(g,x,y,name)
    }else if(name==='prep'){
      rect(x,y,256,256,'#433f39')
      for(let j=0;j<6;j++)for(let i=0;i<6;i++)
        rect(x+43*i,y+43*j,41,41,(j+i)%3?'#686158':'#615b52')
      for(let j=0;j<2;j++){
        const base=y+96+j*72
        rect(x,base,256,11,'#a8a498')
        rect(x,base+11,256,8,'#363330')
        for(let i=0;i<5;i++){
          const a=x+12+i*48
          rect(a,base-42,33,42,['#795440','#afae99','#553e30','#929388','#b37748'][(i+j)%5])
          rect(a-2,base-45,37,6,'#b8b5ab')
          rect(a+3,base-31,6,23,'#ffffff30')
        }
      }
      rect(x+21,y+38,207,6,'#fff1c7')
    }else if(name==='menu'){
      rect(x,y,tile,tile,'#1c1c1c')
      for(let k=0;k<9;k++){rect(x+16,y+20+k*25,120+rnd()*60,9,'#f2eee2');rect(x+206,y+20+k*25,34,9,'#ffd23f')}
    }else{
      rect(x,y,tile,tile,'#c9c6bc')
      for(let k=0;k<9;k++){
        const px=x+rnd()*190,py=y+rnd()*190,w=60+rnd()*40,h=50+rnd()*50
        rect(px,py,w,h,any(['#ffd21f','#1d58b8','#e33a2b','#ffffff','#26a843','#f28c1c']))
        rect(px+6,py+8,w*.7,8,any(['#ffffff','#141414']));rect(px+6,py+22,w*.5,5,'#00000066')
      }
    }
    g.restore()
  })
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return map
}

export function kioskAtlas(){
  if(!sheet){
    const map=paint(),finish={map,roughness:.62,metalness:.05}
    // The same sheet lights itself after dark. Shutters keep a plain copy.
    const material=new T.MeshStandardMaterial({...finish,emissiveMap:map,emissive:0xfff0d2,emissiveIntensity:glow})
    sheet={material,shut:new T.MeshStandardMaterial(finish),sign:new Map(),display:new Map(),label:new Map()}
    signs.forEach(([name],i)=>sheet!.sign.set(name,region((i%2)*signW+2,Math.floor(i/2)*signH+2,signW-4,signH-4)))
    Object.keys(boardLabels).forEach((name,i)=>sheet!.label.set(name as BoardLabel,region(signs.length%2*signW+i*128+1,Math.floor(signs.length/2)*signH+1,126,signH-2)))
    displays.forEach((name,i)=>sheet!.display.set(name,region((i%4)*tile+1,shelf+Math.floor(i/4)*tile+1,tile-2,tile-2)))
  }
  return sheet
}

// Another painted sheet of booth signs that lights up with this one.
const others:T.MeshStandardMaterial[]=[]
export function litSheet(canvas:HTMLCanvasElement){
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const material=new T.MeshStandardMaterial({map,roughness:.62,metalness:.05,emissiveMap:map,emissive:0xfff0d2,emissiveIntensity:glow})
  others.push(material)
  return material
}

export function setKioskLight(night:number){
  glow=.62*night
  for(const material of others)material.emissiveIntensity=glow
  if(sheet)sheet.material.emissiveIntensity=glow
}

export const signColor=(name:Sign)=>parseInt(signs.find(s=>s[0]===name)![2].slice(1),16)
