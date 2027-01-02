import * as T from 'three'
import {device} from './deviceProfile.ts'

// Everything printed in a cabin shares one sheet: the instrument face above,
// the radio, the clock and the heater scale below. Layouts follow photos of
// each car (docs/car-cabins.md). Angles run clockwise from straight up.
const sheetSize=[1024,512] as const
const faceHeight=384
export type Dial={x:number;y:number;r:number;max:number;from:number;to:number}
// A face with the lower strip of its own sheet: screen, keys, climate panel.
// Where the warning lamps sit on the face: handbrake and main beam.
type Lamp=readonly [x:number,y:number,w:number,h:number]
export type Face={speed:Dial;rev?:Dial;lamps?:readonly [brake:Lamp,beam:Lamp];draw(g:CanvasRenderingContext2D):void}
export type Sheet=Face&{strip(g:CanvasRenderingContext2D):void}
export type G=CanvasRenderingContext2D
const white='#ece8dc',turn=Math.PI/180
export const font=(g:G,px:number,weight=600)=>{g.font=`${weight} ${px}px Arial, "Liberation Sans", sans-serif`}
export const dialAngle=(d:Dial,value:number)=>d.from+(d.to-d.from)*Math.max(0,Math.min(1,value/d.max))

export function disc(g:G,x:number,y:number,r:number,fill:string,line?:string){
  g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=fill;g.fill()
  if(line){g.strokeStyle=line;g.lineWidth=3;g.stroke()}
}
export const block=(g:G,x:number,y:number,w:number,h:number,fill:string,r=4)=>{g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
export function arc(g:G,x:number,y:number,r:number,from:number,to:number,color:string,width:number){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.arc(x,y,r,from-Math.PI/2,to-Math.PI/2);g.stroke()
}
// Ticks and figures. `scale` prints 10 for a thousand turns.
export function marks(g:G,d:Dial,{step,minor=2,scale=1,figure=.2,inner=.80,text=.62,outer=.94}:{step:number;minor?:number;scale?:number;figure?:number;inner?:number;text?:number;outer?:number}){
  g.strokeStyle=g.fillStyle=white;g.textAlign='center';g.textBaseline='middle'
  font(g,d.r*figure)
  const n=Math.round(d.max/step*minor)
  for(let i=0;i<=n;i++){
    const v=i*step/minor,a=dialAngle(d,v),s=Math.sin(a),c=-Math.cos(a),major=i%minor===0
    g.lineWidth=d.r*(major?.034:.018)
    g.beginPath();g.moveTo(d.x+s*d.r*(major?inner:inner+.05),d.y+c*d.r*(major?inner:inner+.05));g.lineTo(d.x+s*d.r*outer,d.y+c*d.r*outer);g.stroke()
    if(major)g.fillText(String(Math.round(v*scale)),d.x+s*d.r*text,d.y+c*d.r*text)
  }
}
export const label=(g:G,text:string,x:number,y:number,px:number,color=white)=>{g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';font(g,px,500);g.fillText(text,x,y)}
function mileage(g:G,x:number,y:number,digits:string,px:number,last='#b3402c'){
  const w=px*.72
  for(let i=0;i<digits.length;i++){
    block(g,x+(i-digits.length/2)*w,y-px*.62,w-2,px*1.24,i===digits.length-1?last:'#111',1)
    label(g,digits[i],x+(i-digits.length/2+.5)*w-1,y+1,px)
  }
}
// A small gauge with its needle at rest, printed: fuel, oil, charge, warmth.
export function small(g:G,x:number,y:number,r:number,mark:string,{from=-60,to=60,needle=.6,red=[.0,.15],green}:{from?:number;to?:number;needle?:number;red?:readonly number[];green?:readonly number[]}={}){
  const a=(v:number)=>(from+(to-from)*v)*turn
  arc(g,x,y,r*.74,a(0),a(1),white,r*.05)
  if(green)arc(g,x,y,r*.74,a(green[0]),a(green[1]),'#3f9a55',r*.14)
  arc(g,x,y,r*.74,a(red[0]),a(red[1]),'#c23a24',r*.14)
  for(let i=0;i<=4;i++){
    const q=a(i/4),s=Math.sin(q),c=-Math.cos(q)
    g.strokeStyle=white;g.lineWidth=r*.05;g.beginPath();g.moveTo(x+s*r*.62,y+c*r*.62);g.lineTo(x+s*r*.8,y+c*r*.8);g.stroke()
  }
  label(g,mark,x,y+r*.44,r*.34)
  const q=a(needle)
  g.strokeStyle='#e8562a';g.lineWidth=r*.07;g.beginPath();g.moveTo(x-Math.sin(q)*r*.12,y+Math.cos(q)*r*.12);g.lineTo(x+Math.sin(q)*r*.7,y-Math.cos(q)*r*.7);g.stroke()
  disc(g,x,y,r*.12,'#17171a')
}
export const lampRow=(g:G,x:number,y:number,w:number,colors:readonly string[],vertical=false)=>colors.forEach((c,i)=>{
  const at=i*(w+8)
  block(g,x+(vertical?0:at),y+(vertical?at*.72:0),w,w*.56,'#08080a',2)
  g.globalAlpha=.34;block(g,x+(vertical?0:at)+4,y+(vertical?at*.72:0)+4,w-8,w*.56-8,c,2);g.globalAlpha=1
})

export type FaceStyle='classic'|'samara'|'tavria'|'nexia'|'zaz'|'metal'|'lanos'
export const wide=(x:number,y:number,r:number,max:number,from=-128,to=128):Dial=>({x,y,r,max,from:from*turn,to:to*turn})
export const faces:Record<FaceStyle,Face>={
  // 2107: rev counter left, speed right, lamps between, four small gauges.
  classic:{speed:wide(676,196,138,180),rev:wide(340,196,138,8),lamps:[[508,140,34,18],[508,244,34,18]],draw(g){
    block(g,0,0,1024,faceHeight,'#26272a',0)
    block(g,20,18,984,348,'#303236',10)
    for(const d of [this.speed,this.rev!])disc(g,d.x,d.y,d.r+8,'#131315','#4d4d4a')
    marks(g,this.speed,{step:20,figure:.17})
    arc(g,340,196,138*.86,dialAngle(this.rev!,5.5),dialAngle(this.rev!,6),'#d7b13b',12)
    arc(g,340,196,138*.86,dialAngle(this.rev!,6),dialAngle(this.rev!,8),'#e4e0d3',12)
    marks(g,this.rev!,{step:1,scale:10,figure:.17})
    label(g,'km/h',676,300,22);label(g,'×100',340,284,18);label(g,'min⁻¹',340,304,18)
    mileage(g,676,148,'7851',25);mileage(g,676,248,'24092',25,'#111')
    lampRow(g,488,60,40,['#3a9b51','#d4a22e','#c23a24','#3a9b51','#c23a24','#2f62b8','#c23a24'],true)
    small(g,110,112,74,'econ',{needle:.5,red:[.82,1],green:[.2,.7]});small(g,110,284,74,'олива',{needle:.55})
    small(g,908,112,74,'бак',{needle:.66,red:[0,.14]});small(g,908,284,74,'12 V',{needle:.6,red:[0,.2],green:[.35,.8]})
  }},
  // 2109 with the high panel: speed, a block of lamps over two gauges, revs.
  samara:{speed:wide(212,206,150,180,-130,130),rev:wide(812,206,150,8,-130,130),lamps:[[354,357,52,26],[218,357,52,26]],draw(g){
    block(g,0,0,1024,faceHeight,'#0e0e10',0)
    g.strokeStyle='#4b4b47';g.lineWidth=3
    for(const x of [404,620]){g.beginPath();g.moveTo(x,14);g.lineTo(x,330);g.stroke()}
    g.beginPath();g.moveTo(404,152);g.lineTo(620,152);g.moveTo(14,330);g.lineTo(1010,330);g.stroke()
    marks(g,this.speed,{step:20,figure:.16});label(g,'km/h',62,36,24)
    arc(g,812,206,150*.87,dialAngle(this.rev!,5.6),dialAngle(this.rev!,6),'#d7b13b',14)
    arc(g,812,206,150*.87,dialAngle(this.rev!,6),dialAngle(this.rev!,8),'#bb3524',14)
    marks(g,this.rev!,{step:1,scale:10,figure:.16});label(g,'×100/min',960,36,20)
    mileage(g,212,150,'026539',24);mileage(g,212,278,'0184',24)
    block(g,416,26,70,40,'#3a0f0b');label(g,'STOP',451,47,22,'#8f3a30');block(g,416,82,70,40,'#33260b');label(g,'TEST',451,103,22,'#8d7437')
    for(let i=0;i<8;i++){block(g,500+i%4*29,26+(i>>2)*56,24,40,'#08080a',2);g.globalAlpha=.3;block(g,505+i%4*29,32+(i>>2)*56,14,28,i%3?'#d4a22e':'#c23a24',2);g.globalAlpha=1}
    small(g,456,276,86,'бак',{from:-50,to:50,needle:.68});small(g,568,276,86,'t°',{from:-50,to:50,needle:.45,red:[.86,1]})
    lampRow(g,120,340,60,['#3a9b51','#2f62b8','#3a9b51','#c23a24','#c23a24','#d4a22e','#c23a24','#c23a24','#3a9b51','#d4a22e'])
  }},
  // Tavria: a pale grey card, speed on the left, fuel and warmth on the right.
  tavria:{speed:wide(270,196,164,160,-126,126),lamps:[[512,187,60,32],[512,125,60,32]],draw(g){
    block(g,0,0,1024,faceHeight,'#2f3134',0)
    block(g,24,20,976,344,'#393b3e',14)
    disc(g,270,196,172,'#17181a','#55565a');disc(g,762,196,172,'#17181a','#55565a')
    marks(g,this.speed,{step:20,figure:.17});label(g,'km/h',270,316,26)
    mileage(g,270,258,'063218',26)
    small(g,762,176,140,'',{from:-128,to:-28,needle:.62,red:[0,.12]});small(g,762,176,140,'',{from:28,to:128,needle:.45,red:[.86,1]})
    label(g,'бак',664,262,24);label(g,'t°',862,262,28);disc(g,762,176,20,'#0c0c0d')
    lampRow(g,460,70,104,['#3a9b51','#2f62b8','#c23a24','#c23a24','#d4a22e'].slice(0,1))
    for(const [i,c] of ['#3a9b51','#2f62b8','#c23a24','#c23a24','#d4a22e'].entries()){block(g,474,40+i*62,76,46,'#0b0b0d',3);g.globalAlpha=.34;block(g,482,47+i*62,60,32,c,3);g.globalAlpha=1}
  }},
  // Nexia: revs, a large speed dial, then fuel and warmth.
  nexia:{speed:wide(524,204,166,180,-126,126),rev:wide(196,214,140,8,-122,122),lamps:[[354,350,34,20],[694,350,34,20]],draw(g){
    block(g,0,0,1024,faceHeight,'#101113',0)
    for(const [x,y,r] of [[524,204,174],[196,214,148],[848,214,148]])disc(g,x,y,r,'#17181b','#3b3d40')
    marks(g,this.speed,{step:20,figure:.155});label(g,'km/h',524,150,24);mileage(g,524,268,'087416',26,'#111')
    arc(g,196,214,140*.87,dialAngle(this.rev!,6),dialAngle(this.rev!,8),'#bb3524',14)
    marks(g,this.rev!,{step:1,figure:.19});label(g,'×1000',196,290,20)
    small(g,848,152,100,'бак',{from:-62,to:62,needle:.7});small(g,848,300,90,'t°',{from:-62,to:62,needle:.45,red:[.86,1]})
    for(const [i,c] of ['#3a9b51','#3a9b51'].entries()){g.globalAlpha=.3;g.fillStyle=c;const x=i?694:354,s=i?1:-1;g.beginPath();g.moveTo(x+20*s,36);g.lineTo(x-10*s,18);g.lineTo(x-10*s,54);g.fill();g.globalAlpha=1}
  }},
  // 968M: a square speed dial between two round ones, in black crackle.
  zaz:{speed:{...wide(512,262,196,160,-108,108)},lamps:[[932,240,32,32],[808,240,32,32]],draw(g){
    block(g,0,0,1024,faceHeight,'#141415',0)
    for(let i=0;i<2600;i++){g.fillStyle=i%2?'rgba(255,255,255,.035)':'rgba(0,0,0,.3)';g.fillRect(i*389%1024,i*197%faceHeight,3,2)}
    block(g,302,34,420,318,'#050505',18);block(g,314,46,396,294,'#24211f',12)
    for(let i=0;i<=16;i++){
      const v=i*10,a=dialAngle(this.speed,v),s=Math.sin(a),c=-Math.cos(a),k=Math.min(182/Math.max(.01,Math.abs(s)),c<0?198/Math.max(.01,-c):999)
      g.strokeStyle=white;g.lineWidth=i%2?3:6;g.beginPath();g.moveTo(512+s*(k-(i%2?14:24)),262+c*(k-(i%2?14:24)));g.lineTo(512+s*k,262+c*k);g.stroke()
      if(!(i%2)){g.fillStyle=white;g.textAlign='center';g.textBaseline='middle';font(g,30);g.fillText(String(v),512+s*(k-54),262+c*(k-44))}
    }
    label(g,'km/h',512,168,22);mileage(g,512,312,'028240',27,'#e4e0d3')
    for(const x of [154,870]){disc(g,x,196,136,'#060606','#3a3a38');disc(g,x,196,118,'#25262a')}
    small(g,154,196,108,'бак',{from:-46,to:46,needle:.62});small(g,870,196,108,'°C',{from:-46,to:46,needle:.42,red:[.86,1]})
    for(const [x,y,c] of [[92,240,'#d8d4c6'],[154,282,'#2c9a6a'],[216,240,'#2c9a6a'],[808,240,'#2f62b8'],[870,282,'#c23a24'],[932,240,'#c23a24']] as const){g.globalAlpha=.4;disc(g,x,y,19,c);g.globalAlpha=1}
  }},
  // 965: a half round speed scale to 120 and two small windows.
  metal:{speed:wide(512,214,176,120,-112,112),lamps:[[860,243,34,34],[164,243,34,34]],draw(g){
    block(g,0,0,1024,faceHeight,'#d8c794',0)
    g.fillStyle='#17100f';g.beginPath();g.arc(512,214,196,Math.PI*.82,Math.PI*2.18);g.closePath();g.fill()
    block(g,330,250,364,96,'#17100f',16)
    arc(g,512,214,108,dialAngle(this.speed,0),dialAngle(this.speed,60),'#3f8f62',9);arc(g,512,214,108,dialAngle(this.speed,60),dialAngle(this.speed,96),'#b8402a',9)
    marks(g,this.speed,{step:20,figure:.18,inner:.86,outer:.98,text:.72})
    mileage(g,512,300,'05324',34,'#e4e0d3')
    for(const [x,t] of [[164,'бак'],[860,'масло']] as const){
      block(g,x-104,56,208,112,'#17100f',16);label(g,t,x,142,26)
      g.strokeStyle=white;g.lineWidth=4
      for(let i=0;i<=4;i++){g.beginPath();g.moveTo(x-76+i*38,70);g.lineTo(x-76+i*38,i%2?84:94);g.stroke()}
      g.strokeStyle='#e8562a';g.lineWidth=6;g.beginPath();g.moveTo(x+18,126);g.lineTo(x+30,72);g.stroke()
      block(g,x-46,206,92,74,'#17100f',12);g.globalAlpha=.6;disc(g,x,243,20,x<512?'#2c9a6a':'#c23a24');g.globalAlpha=1
    }
  }},
  // Lanos without a rev counter: warmth, a large speed dial, fuel.
  lanos:{speed:wide(512,206,164,220,-128,128),lamps:[[89,357,38,18],[769,357,38,18]],draw(g){
    block(g,0,0,1024,faceHeight,'#0d0e10',0)
    disc(g,512,206,174,'#141518','#3f4245')
    marks(g,this.speed,{step:20,figure:.135,text:.64});label(g,'km/h',512,142,22);mileage(g,512,268,'142835',25,'#111');mileage(g,512,298,'0317',20)
    for(const x of [206,818])disc(g,x,206,120,'#141518','#3f4245')
    small(g,206,214,116,'t°',{from:-62,to:62,needle:.45,red:[.86,1]});small(g,818,214,116,'бак',{from:-62,to:62,needle:.6,red:[0,.14]})
    for(const [i,c] of ['#3a9b51','#3a9b51'].entries()){g.globalAlpha=.3;g.fillStyle=c;const x=i?664:360,s=i?1:-1;g.beginPath();g.moveTo(x+18*s,46);g.lineTo(x-10*s,30);g.lineTo(x-10*s,62);g.fill();g.globalAlpha=1}
    lampRow(g,66,344,46,['#c23a24','#c23a24','#d4a22e','#d4a22e']);lampRow(g,746,344,46,['#2f62b8','#c23a24','#c23a24','#d4a22e'])
  }}
}

// Regions of the sheet below the face, in pixels: x, y, width, height.
export const printed={radio:[0,388,400,124],clock:[404,388,124,124],heater:[532,388,300,124],badge:[836,388,188,60],switches:[836,452,188,60]} as const
// The display of the radio, in pixels of its own region.
export const radioPane=[78,10,244,44] as const
export function dialSheet(style:FaceStyle|Sheet){
  const canvas=document.createElement('canvas'),scale=device.mobile||device.textureSize<4096?Math.min(1,device.textureSize/sheetSize[0]*2):1.75
  canvas.width=sheetSize[0]*scale;canvas.height=sheetSize[1]*scale
  const g=canvas.getContext('2d')!
  g.scale(scale,scale)
  g.fillStyle='#101011';g.fillRect(0,0,...sheetSize)
  const face=typeof style==='string'?faces[style]:style
  g.save();face.draw(g);g.restore()
  if(typeof style==='string')strip(g,style)
  else{g.save();style.strip(g);g.restore()}
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,device.anisotropy)
  return map
}
function strip(g:G,style:FaceStyle){
  // A cassette player of the nineties or a push-button set of the eighties.
  g.save();g.translate(0,388)
  const old=style==='zaz'||style==='metal'
  block(g,0,0,400,124,'#0c0c0d',0);block(g,6,6,388,112,'#17181a',6)
  for(const x of [38,362]){disc(g,x,62,24,'#2a2b2d','#6d6b65');disc(g,x,62,14,'#111')}
  if(old){
    block(g,78,16,244,46,'#d4d0c0',3)
    g.fillStyle='#222';font(g,15);g.textAlign='center'
    for(let i=0;i<7;i++){g.fillText(String([5,6,7,8,10,14,20][i]),96+i*35,36);g.fillRect(95+i*35,44,2,12)}
    g.fillStyle='#c23a24';g.fillRect(214,18,3,42)
    for(let i=0;i<6;i++)block(g,80+i*41,78,35,24,'#3a3b3d',3)
  }else{
    // The display is a live card, see cabinLive.ts. Below it the cassette slot.
    block(g,radioPane[0]-3,radioPane[1]-3,radioPane[2]+6,radioPane[3]+6,'#5a5a57',4);block(g,...radioPane,'#07130d',2)
    block(g,78,64,244,22,'#050505',3);g.strokeStyle='#6a6a66';g.lineWidth=2;g.strokeRect(80,66,240,18)
    for(let i=0;i<6;i++){block(g,80+i*41,94,36,17,'#4b4c4f',2);label(g,String(i+1),98+i*41,103,13)}
  }
  g.restore();g.save();g.translate(466,450)
  disc(g,0,0,61,'#77756e');disc(g,0,0,55,'#0d0d0e')
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;g.strokeStyle=white;g.lineWidth=i%3?3:5
    g.beginPath();g.moveTo(Math.sin(a)*50,-Math.cos(a)*50);g.lineTo(Math.sin(a)*(i%3?43:38),-Math.cos(a)*(i%3?43:38));g.stroke()
  }
  g.restore();g.save();g.translate(532,388)
  block(g,0,0,300,124,'#141416',0)
  for(let i=0;i<3;i++){
    const y=26+i*36
    block(g,52,y-3,196,6,'#050505',3);g.strokeStyle='#8a877d';g.lineWidth=1.5;g.strokeRect(50,y-6,200,12)
    g.fillStyle='#c23a24';g.beginPath();g.moveTo(14,y+7);g.lineTo(38,y+7);g.lineTo(38,y-9);g.fill()
    g.strokeStyle=white;g.lineWidth=2.5;for(let k=0;k<3;k++){g.beginPath();g.moveTo(264+k*9,y+8);g.lineTo(264+k*9,y-8);g.stroke()}
  }
  g.restore()
  block(g,836,388,188,60,'#101011',0);block(g,842,396,176,44,'#8d8c86',4)
  g.fillStyle='#1b1b1c';g.textAlign='center';g.textBaseline='middle';font(g,30,700)
  g.fillText({classic:'2107',samara:'1500 S',tavria:'ТАВРІЯ',nexia:'NEXIA',zaz:'ЗАЗ-968М',metal:'ЗАЗ',lanos:'LANOS'}[style],930,419)
  for(let i=0;i<4;i++){
    const x=836+i*47;block(g,x,452,45,60,'#141416',3)
    g.strokeStyle=white;g.lineWidth=2.5;g.globalAlpha=.85;g.beginPath()
    if(i===0){g.moveTo(x+22,466);g.lineTo(x+34,488);g.lineTo(x+10,488);g.closePath()}
    else if(i===1)g.arc(x+22,480,8,0,7)
    else if(i===2)for(let k=0;k<3;k++){g.moveTo(x+12+k*9,490);g.quadraticCurveTo(x+18+k*9,480,x+12+k*9,470)}
    else g.rect(x+10,470,24,18)
    g.stroke();g.globalAlpha=1
  }
}
// A flat card with one region of the sheet, facing +z.
export function print(w:number,h:number,[x,y,rw,rh]:readonly number[]){
  const g=new T.PlaneGeometry(w,h,4,2),uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*rw)/sheetSize[0],1-(y+(1-uv.getY(i))*rh)/sheetSize[1])
  return g.toNonIndexed()
}
