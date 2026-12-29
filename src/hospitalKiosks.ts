import * as T from 'three'
import {round} from './detailPlay.ts'
import type {Frame} from './kiosk.ts'
import {kioskAtlas,litSheet,type Display} from './kioskAtlas.ts'
import type {HospitalSign,HospitalUnit} from './hospitalRow.ts'
import {device} from './deviceProfile.ts'

const steel=0xbabbb5,white=0xe9e8e2,dark=0x303236,red=0xb21d1a,pane=0x39444a

// The fourteen fronts share one painted sheet, made when the row first loads.
// Lettering is redrawn. Two hidden or unreadable names are left out.
const signs:[name:HospitalSign,ground:string,text:[words:string,ink:string,x:number,y:number,width:number,px:number,font?:string][]][]=[
  ['bistro','#191a1f',[['БИСТРО','#f5f3ee',125,34,190,46],['ГРИЛЬ','#f5f3ee',398,34,170,46]]],
  ['vostok','#26181a',[['ШАУРМА','#ff9d1c',215,21,330,36,'Georgia, serif'],['ВОСТОЧНАЯ','#f4ead2',215,48,330,24,'Georgia, serif']]],
  ['grill','#1c1714',[['ШАУРМА · GRILL','#e3b341',256,35,380,42,'Georgia, serif']]],
  ['snack','#6d1f1b',[['SNACK','#ff8a2b',256,24,250,42,'Georgia, serif'],['ШАУРМА · ШАШЛЫК','#f5c14a',256,52,300,17]]],
  ['pizza','#16161a',[['good works','#e9e4da',95,35,130,20,'Georgia, serif'],['Pizza','#ff7a22',258,30,170,50,'italic'],['at the work time','#e9e4da',420,35,140,18,'Georgia, serif']]],
  ['shashlyk','#2c3a2b',[['ГРИЛЬ · ШАШЛЫК','#f3d32c',256,34,440,46]]],
  ['dener','#1b2350',[['ШАУРМА','#f3f1ea',85,22,130,24],['ДЕНЕР','#f3f1ea',85,47,120,20],['ДЕНЕР','#ffc21f',256,34,170,42,'Georgia, serif'],['ШАШЛЫК','#f3f1ea',425,22,140,24],['ПИЦЦА','#f3f1ea',425,47,120,20]]],
  ['baraka','#241613',[['Baraka','#ff7b22',256,34,230,50,'Georgia, serif']]],
  ['best','#201a17',[['ШАШЛЫЧОК','#e9e0d0',110,36,180,26],['BEST GRILL','#f07a23',345,34,270,44]]],
  ['cake','#f39a1f',[['ТОРТ','#fff3cf',256,34,210,50,'Georgia, serif']]],
  ['shop','#dcdedd',[['ПРОДТОВАРЫ','#40464a',256,34,300,34]]],
  ['dishes','#2a1712',[]]
]
const W=1024,row=64,H=Math.ceil(signs.length/2)*row
let sheet:{material:T.Material,sign:Map<HospitalSign,T.PlaneGeometry>}|undefined
export function hospitalSheet(){
  if(sheet)return sheet
  const canvas=document.createElement('canvas'),scale=Math.min(1,device.textureSize/W)
  canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(scale,scale)
  const disc=(x:number,y:number,r:number,c:string)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  const sign=new Map<HospitalSign,T.PlaneGeometry>()
  signs.forEach(([name,ground,text],i)=>{
    const x=i%2*W/2,y=Math.floor(i/2)*row
    g.fillStyle=ground;g.fillRect(x,y,W/2,row)
    if(name==='bistro'){
      disc(x+258,y+33,30,'#a92622');disc(x+258,y+33,24,'#e8d9b6');disc(x+250,y+31,9,'#8c3f1c');disc(x+266,y+37,8,'#4f7d34')
      for(let k=0;k<4;k++){g.fillStyle='#eceae4';g.fillRect(x+489+k*5,y+14,3,36)}
    }else if(name==='vostok'){
      // The cook with a tray at the right end.
      disc(x+455,y+30,13,'#e4b28c');disc(x+455,y+14,14,'#f6f4ee');g.fillStyle='#f6f4ee';g.fillRect(x+437,y+43,36,21);disc(x+485,y+48,12,'#c86f2a')
    }else if(name==='grill')for(const u of [40,472]){disc(x+u,y+32,17,'#e3b341');disc(x+u,y+32,10,'#1c1714')}
    else if(name==='snack')for(let k=0;k<16;k++){disc(x+16+k*32,y+6,8,'#c65324');disc(x+16+k*32,y+60,8,'#c65324')}
    else if(name==='cake')for(let k=0;k<6;k++){disc(x+25+k*92,y+(k%2?46:18),15,'#f7d23c');disc(x+25+k*92,y+(k%2?46:18),7,'#c62a4b')}
    else if(name==='dishes')for(let k=0;k<10;k++){
      const u=x+26+k*51
      g.fillStyle=['#d9a066','#b8472a','#8f9d4a','#d4c08a','#a5371f'][k%5];g.fillRect(u-24,y+4,48,56)
      disc(u,y+33,20,'#f1ece0');disc(u-4,y+31,10,k%2?'#8f3d1a':'#c4731f');disc(u+8,y+38,6,k%3?'#5f8f33':'#c9302a')
    }
    g.textAlign='center';g.textBaseline='middle'
    for(const [words,ink,tx,ty,width,px,font='Arial'] of text){
      g.font=font==='italic'?`italic bold ${px}px Georgia, serif`:`bold ${px}px ${font}`
      g.fillStyle=ink;g.fillText(words,x+tx,y+ty,width)
    }
    const plane=new T.PlaneGeometry(),uv=plane.getAttribute('uv') as T.BufferAttribute
    for(let k=0;k<uv.count;k++)uv.setXY(k,(x+2+uv.getX(k)*(W/2-4))/W,1-(y+2+(1-uv.getY(k))*(row-4))/H)
    sign.set(name,plane)
  })
  return sheet={material:litSheet(canvas),sign}
}

function spit(f:Frame,u:number,v:number,lod:number){
  const {block}=f
  block([u,1.54,v],.62,1.05,.04,0x372720)
  for(const s of [-1,1])block([u+s*.27,1.55,v+.04],.054,.93,.038,0xf67525)
  block([u,1.01,v+.1],.66,.052,.3,steel)
  const n=lod===0?9:4
  for(let k=0;k<n;k++){
    const width=.21+k*.25/n
    block([u,1.09+(k+.5)*.8/n,v+.13],width,.8/n+.009,width,k%2?0x974726:0xc97738,0,round)
  }
}

// What hangs on, stands on or stands before each front. The local u grows to
// the north-west, which is to the right for somebody looking at the row.
type Look={wall?:number;door?:number;sill?:number;frame?:number;canopy?:number;spit?:number;menu?:number;fridge?:number;pipes?:[u:number,height:number,width:number][];box?:boolean}
const looks:Record<string,Look>={
  'hospital/cake':{sill:0xf0a63a,menu:1.2},
  'hospital/best':{door:1.2,spit:-1.6,menu:3.3,pipes:[[1.9,1.9,.62]],box:true,canopy:0x5aa6d8},
  'ts/1259':{wall:0xd9dad8,door:.4,frame:0xa03a24,sill:0xc8542b,canopy:0xd9602c,menu:-2.8,spit:2.6,pipes:[[-1.6,1.9,.22]]},
  'ts/1349':{pipes:[[1.9,2,.22]]},
  'ts/1299':{door:1.75,sill:0xe2e2dc,spit:-.4,pipes:[[-.7,1,.34]]},
  'hospital/vostok':{menu:-.75,spit:.85,sill:0x5a1f1a,pipes:[[-1.2,.45,.24],[1.3,.5,.24]]},
  'ts/1346':{sill:0xf0c82a,menu:.4,spit:1.35},
  'ts/1324':{door:-2.55,spit:.4,menu:1.5,fridge:2.85,pipes:[[-.1,1.3,.2],[.22,1.3,.2]]},
  'hospital/snack':{wall:0xc9ccca,door:-2,spit:-.4,fridge:2.05,pipes:[[-.1,1,.2],[.2,1,.2]]},
  'hospital/pizza':{pipes:[[-1.4,1.7,.18],[.9,2,.24]]},
  'ts/1301':{door:-1.95,sill:0xe6e5de,spit:.5,menu:1.7,pipes:[[1.9,3.1,.26]]},
  'hospital/dishes':{door:1.3,sill:0xdedfdc},
  'hospital/shop':{wall:0xc2c7c8}
}

export function hospitalCounter(f:Frame,unit:HospitalUnit,lod:number,place:(u:number,v:number,radius:number)=>boolean){
  const w=unit.to-unit.from,d=unit.depth,v=d/2,half=w/2,h=unit.height
  const {block,face,rod,ground}=f,atlas=kioskAtlas(),look=looks[unit.id]??{},wall=look.wall??white
  const poster=(name:Display,u:number,y:number,z:number,width:number,high:number,turn=0)=>
    face(u,y,z,width,high,name==='shutter'?atlas.shut:atlas.material,0xffffff,turn,atlas.display.get(name)!)
  block([0,.09,0],w+.04,.27,d+.04,0x6a6762)
  block([0,h/2+.1,0],w-.02,h-.2,d,wall)
  block([0,h+.03,0],w+.12,.07,d+.2,0x838a8d)
  const strip=unit.sign==='snack'?h+.36:h-.24,board=unit.sign==='shop'?1.2:unit.sign==='snack'?3.1:w-.06
  if(unit.sign){
    const {material,sign}=hospitalSheet(),tall=unit.sign==='shop'?.15:unit.sign==='snack'?.72:unit.sign==='vostok'?.66:.5
    if(unit.sign!=='shop')block([0,strip,v+.02],board,tall+.03,.14,dark)
    // A long strip repeats the row of dishes instead of stretching it.
    const parts=unit.sign==='dishes'?3:1
    for(let k=0;k<parts;k++)face((k-(parts-1)/2)*board/parts,strip,v+.1,board/parts,tall,material,0xffffff,0,sign.get(unit.sign)!)
  }
  for(const [u,high,width] of look.pipes??[]){
    block([u,h+high/2,-.7],width,high,width,0xc3c6c6,0,look.box?undefined:round)
    block([u,h+high+.03,-.7],width*1.5,.07,width*1.5,0x7e8486,0,look.box?undefined:round)
  }
  const top=unit.sign&&unit.sign!=='snack'?h-.56:h-.2
  if(unit.front==='shutter'){
    // Closed on the day of the panorama: one ribbed roller shutter.
    const bays=lod===2?1:Math.round(w/2.2)
    for(let k=0;k<bays;k++)poster('shutter',(k-(bays-1)/2)*(w-.16)/bays,.25+(top-.25)/2,v+.02,(w-.16)/bays,top-.25)
  }else{
    const frame=look.frame??0xf4f4f0,n=Math.max(2,Math.round(w/1.25)),step=(w-.16)/n
    block([0,.62+(top-.62)/2,v+.012],w-.16,top-.62,.03,pane)
    block([0,.42,v+.03],w-.1,.4,.05,look.sill??0xe4e4df)
    if(lod<2)for(let k=0;k<=n;k++)block([-w/2+.08+k*step,.62+(top-.62)/2,v+.04],.07,top-.62,.06,frame)
    if(lod<2)block([0,top-.5,v+.04],w-.16,.05,.05,frame)
    if(look.door!==undefined){
      block([look.door,1.2,v+.045],.95,2.05,.05,frame)
      block([look.door,1.3,v+.06],.72,1.65,.05,0x55646b)
    }
    if(look.spit!==undefined&&lod<2)spit(f,look.spit,v+.055,lod)
    if(look.menu!==undefined)poster('yellow-menu',look.menu,1.35,v+.082,.98,1.15)
  }
  if(look.canopy!==undefined){
    const own=look.box?-half+1.6:0,wide=look.box?2.6:w+.1
    block([own,h-.62,v+.62],wide,.05,1.2,look.canopy)
    block([own,h-.72,v+1.21],wide,.2,.04,look.canopy)
    if(lod<2)for(const s of [-1,1])rod([own+s*(wide/2-.1),h-1.1,v+.05],[own+s*(wide/2-.1),h-.64,v+1.15],.03,steel)
  }
  if(lod===2)return
  f.shadow(0,0,w*1.1,d*1.35)
  if(look.fridge!==undefined&&place(look.fridge,v+.5,.4)){
    const y=ground(look.fridge,v+.5)
    block([look.fridge,y+1,v+.5],.68,1.98,.62,red)
    poster('drinks',look.fridge,y+.95,v+.82,.52,1.4)
    block([look.fridge,y+1.82,v+.82],.6,.22,.02,0xf3efe8)
  }
  if(unit.id==='ts/1299')for(const [u,color] of [[-1.7,red],[-1,0x4a3426]] as const)if(place(u,v+.75,.3)){
    // A red standing table and a chair before the dark blue front.
    const y=ground(u,v+.75)
    block([u,y+.5,v+.75],color===red?.12:.38,1,.12,color)
    block([u,y+(color===red?1.02:.48),v+.75],color===red?.6:.4,.05,color===red?.6:.4,color)
  }
  if(unit.id==='ts/1346'&&!lod){
    // A thin steel arch joins it to the next booth over the hospital walk.
    let last:[number,number,number]|undefined
    for(let k=0;k<=8;k++){
      const at:[number,number,number]=[-half-1.9*k/8,h+.02+.42*Math.sin(Math.PI*k/8),v-.3]
      if(last)rod(last,at,.035,steel)
      last=at
    }
  }
  if(lod)return
  for(const s of [-1,1])for(let k=0;k<d/.5;k++)block([s*(half-.004),1.35,-v+.25+k*.5],.012,2.3,.03,0xb5b6b2)
}
