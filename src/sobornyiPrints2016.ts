import {device} from './deviceProfile.ts'
import {finishPrint,wash} from './printSurface.ts'
import {boards2016,cases2016,cloths2016,flagSize,flags2016,rears2016,walls2016,type Rear2016,type Wall2016,type Board2016,type Case2016,type Cloth2016,type Flag2016,type Print2016} from './sobornyiAds2016.ts'

const all=new Set<string>([...cases2016,...boards2016,...cloths2016,...flags2016,...walls2016,...rears2016])
export const isPrint2016=(id:string):id is Print2016=>all.has(id)
const has=<T extends string>(list:readonly T[],id:string):id is T=>list.some(k=>k===id)
type Pen=ReturnType<typeof pen>
const wallHeight:Record<Wall2016,number>={sharmWall:496,waveWall:538,fishWall:611,demosWall:328,exchangeWall:499}

// Redrawn from August 2016 street panoramas: layout, colours and the words
// that could be read. Photographs, faces and small print are not copied, and
// Russian copy is given in Ukrainian (docs/no-russian-content.md).
export function print2016(c:HTMLCanvasElement,id:Print2016){
  const upright=has(cases2016,id),cloth=has(cloths2016,id),flag=has(flags2016,id),wall=has(walls2016,id),rear=has(rears2016,id)
  const [fw,fh]=flag?flagSize(id):[1,1]
  const w=upright||wall?192:cloth?1024:flag?fw>2?512:256:512,h=upright?288:wall?wallHeight[id]:rear?160:cloth?80:flag?Math.round(w*fh/fw):256
  const detail=upright||wall?2:1,scale=Math.min(1,device.textureSize/Math.max(w*detail,h*detail))
  c.width=Math.max(1,Math.round(w*detail*scale));c.height=Math.max(1,Math.round(h*detail*scale))
  const g=c.getContext('2d')!
  g.scale(c.width/w,c.height/h)
  const p=pen(g)
  if(upright)drawCase(p,id)
  else if(cloth)drawCloth(p,id)
  else if(flag)drawFlag(p,id)
  else if(wall)drawWall(p,id,h)
  else if(rear)drawRear(p,id)
  else drawBoard(p,id)
  finishPrint(g,w,h,cloth?'banner':upright?'glass':'panel')
}

export function pen(g:CanvasRenderingContext2D){
  const rect=(x:number,y:number,w:number,h:number,color:string|CanvasGradient)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  const oval=(x:number,y:number,w:number,h:number,color:string|CanvasGradient,angle=0)=>{
    g.beginPath();g.ellipse(x,y,w,h,angle,0,2*Math.PI);g.fillStyle=color;g.fill()
  }
  const ring=(x:number,y:number,r:number,width:number,color:string)=>{
    g.beginPath();g.ellipse(x,y,r,r,0,0,2*Math.PI);g.lineWidth=width;g.strokeStyle=color;g.stroke()
  }
  const text=(line:string,x:number,y:number,size:number,width:number,color='#fff',font='bold SIZEpx Arial',align:CanvasTextAlign='center')=>{
    g.font=font.replace('SIZE',String(size));g.textAlign=align;g.fillStyle=color;g.fillText(line,x,y,width)
  }
  const shape=(color:string|CanvasGradient,...at:number[])=>{
    g.beginPath()
    for(let i=0;i<at.length;i+=2)g.lineTo(at[i],at[i+1])
    g.closePath();g.fillStyle=color;g.fill()
  }
  const bars=(x:number,y:number,widths:number[],step:number,height:number,color:string)=>{
    for(const [i,w] of widths.entries())rect(x,y+i*step,w,height,color)
  }
  // Head and shoulders without a face.
  const person=(x:number,y:number,s:number,hair:string,skin:string,clothes:string)=>{
    oval(x,y+6*s,17*s,24*s,hair)
    shape(clothes,x-38*s,y+88*s,x-31*s,y+48*s,x-9*s,y+35*s,x+9*s,y+35*s,x+31*s,y+48*s,x+38*s,y+88*s)
    rect(x-6*s,y+18*s,12*s,22*s,skin)
    oval(x,y+5*s,12*s,17*s,skin)
    shape(hair,x-15*s,y+4*s,x-10*s,y-14*s,x+4*s,y-18*s,x+15*s,y-6*s,x+15*s,y+8*s,x+6*s,y-8*s)
  }
  const phone=(x:number,y:number,w:number,h:number,screen:string|CanvasGradient,angle=0,body='#191d28')=>{
    g.save();g.translate(x,y);g.rotate(angle)
    rect(-w/2,-h/2,w,h,body);rect(-w*.45,-h*.42,w*.9,h*.83,screen)
    rect(-w*.11,h*.44,w*.22,h*.028,'#7b8290');g.restore()
  }
  return {g,rect,oval,ring,text,shape,bars,person,phone}
}

const serif='bold SIZEpx Georgia, serif',plain='SIZEpx Arial',gold='#dfb871',ink='#20242e',white='#fff'
function heart({shape,oval}:Pen,x:number,y:number,s:number,color:string){
  oval(x-s*.5,y,s*.56,s*.56,color);oval(x+s*.5,y,s*.56,s*.56,color)
  shape(color,x-s*1.02,y+s*.2,x+s*1.02,y+s*.2,x,y+s*1.45)
}

function drawCase(p:Pen,id:Case2016){
  const {g,rect,oval,ring,text,shape,bars,person,phone}=p
  if(id==='galaxy'){
    rect(0,0,192,288,wash(g,0,288,'#e4e6e8','#d5d8db','#bcc0c5'))
    text('SAMSUNG',147,43,13,64,ink)
    shape('#7d838a66',62,186,152,166,178,178,86,197)
    shape('#20242c',36,58,82,72,160,163,154,176,80,185,71,178)
    shape(wash(g,60,180,'#4a6fb5','#27438a','#101a38'),40,64,73,74,131,168,83,178)
    shape('#8f98a5',82,72,86,72,164,164,160,163)
    text('Galaxy S7 edge | S7',96,226,17,150,ink,plain)
  }else if(id==='brainAcademy'){
    rect(0,0,192,288,'#f6f7f9')
    rect(0,0,192,63,'#1f64ae');text('BRAIN',96,31,29,150);text('ACADEMY',96,54,19,150)
    text('Маркетинг',96,97,31,170,'#1f64ae')
    text('Навчись заробляти',96,124,18,174,ink);text('мозками',96,147,24,174,ink)
    for(const [i,color] of ['#ee8a2b','#d8413a','#5ba545'].entries()){
      rect(14,170+i*32,164,24,color);rect(22,179+i*32,112-i*19,6,'#ffffffc9')
    }
  }else if(id==='yabluko'){
    rect(0,0,192,288,wash(g,0,288,'#d5d8dc','#a5aab1','#787e87'))
    text('YABLUKO',96,44,33,168,ink)
    phone(66,150,58,122,wash(g,90,210,'#efc5b9','#806a9e'),-.12)
    phone(121,157,58,122,wash(g,90,210,'#9dd0df','#43608f'),.09,'#e7e8ea')
    bars(38,241,[116,82],16,6,'#f6f7f8')
  }else if(id==='stepAcademy'){
    rect(0,0,192,288,wash(g,0,288,'#48b4dd','#2a94c6'))
    rect(14,14,45,38,white);text('ШАГ',36,41,21,40,'#1c78ad')
    text('СТАРТ',141,30,23,88);text('занять',141,50,18,88);text('ВЕРЕСЕНЬ',141,66,12,88)
    oval(102,139,58,55,'#f6b82d');oval(102,139,41,39,'#f8d468')
    // The white robot of the poster, one arm forward.
    rect(98,118,40,45,'#f3f5f7');oval(118,100,22,18,'#f3f5f7');rect(104,94,28,9,'#2b3a4c')
    shape('#e2703a',37,113,98,125,98,142,41,126);oval(37,119,13,12,'#f3f5f7')
    rect(100,163,13,25,'#ccd4da');rect(122,163,13,25,'#ccd4da')
    text('МАЛА',96,221,23,170,'#fff27a');text("КОМП'ЮТЕРНА",96,243,23,176,'#fff27a');text('АКАДЕМІЯ',96,265,23,170,'#fff27a')
  }else if(id==='laserThree'||id==='laserGift'||id==='laserSale'){
    const red=id!=='laserThree',sale=id==='laserSale'
    rect(0,0,192,288,sale?'#fdf7f5':red?wash(g,0,288,'#d5303c','#a3142a'):wash(g,0,288,'#1f8fcb','#0d4f92'))
    const tone=sale?'#c71f32':white
    text('ЛАЗЕРНА',96,45,32,170,tone);text('ЕПІЛЯЦІЯ',96,77,32,170,tone)
    if(sale){
      oval(96,157,72,58,'#cf2438');text('−40%',96,177,56,132)
    }else if(red){
      rect(39,132,114,78,'#f8e9dd');rect(88,132,16,78,'#e9b64c');rect(33,116,126,24,'#fff6ec');rect(88,116,16,24,'#e9b64c')
      oval(76,104,23,11,'#e9b64c',.4);oval(116,104,23,11,'#e9b64c',-.4)
    }else{
      text('3',61,192,128,80,'#ffd84c');text('за ціною',133,152,23,92);text('1',133,196,51,60)
    }
    bars(30,239,[132,96],17,7,sale?'#7f8694':'#ffffffb5')
  }else if(id==='sunflower'){
    rect(0,0,192,288,'#fbfaf4')
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7;oval(102+Math.cos(a)*42,128+Math.sin(a)*42,24,11,'#f4bd2c',a)
    }
    oval(102,128,26,26,'#7a4b22');shape('#5f9a45',97,164,106,164,101,232,92,232);oval(77,209,25,9,'#5f9a45',.5)
    bars(26,30,[140,102],19,9,'#6b7484');bars(33,250,[126],1,9,'#6b7484')
  }else if(id==='elzy'){
    rect(0,0,192,288,wash(g,0,288,'#123a7d','#2064ae','#b02332'))
    for(let i=0;i<5;i++)person(32+i*32,142+i%2*9,.72,i%2?'#1b1720':'#33231f','#c99578','#141a2c')
    rect(0,201,192,87,'#a91f2e')
    text('ОКЕАН',96,58,48,174);text('ЕЛЬЗИ',96,103,48,174)
    text('18',39,259,48,52);text('ВЕРЕСНЯ',125,255,24,108)
  }else if(id==='freeborn'){
    // The soldier's portrait beside the emblem is left out.
    rect(0,0,192,288,wash(g,0,288,'#8f9499','#c5c8c9','#7d8387'))
    oval(96,121,70,70,'#f4f2ea');ring(96,121,62,6,'#2b67a9');ring(96,121,54,4,'#f2c53c')
    text('25',96,133,59,90,'#2b67a9');text('РОКІВ',96,156,20,90,'#8a6b18')
    text('НАРОДЖЕНІ',96,231,27,176);text('ВІЛЬНИМИ',96,260,27,176)
  }else if(id==='theatre'){
    rect(0,0,192,288,'#e8782f');text('ТЕАТР МОЛОДІ',96,29,23,176)
    for(let i=0;i<9;i++)person(16+i%2*160,58+Math.floor(i/2)*52,.42,'#3a231c','#dda883',['#8c2a3b','#325f8f','#d9b23c'][i%3])
    rect(38,42,116,232,'#59c2b8');text('АКЦІЯ!',96,136,31,108,'#c3262f');text('50 грн.',96,174,29,108,'#c3262f')
    bars(52,62,[88,70,82],15,6,'#17635f');bars(52,202,[88,76,88,60],15,6,'#17635f')
  }else if(id==='vegetables'){
    rect(0,0,192,288,'#f7f7f3');bars(26,24,[140,104],18,9,'#5b6d7a')
    oval(96,146,77,48,'#dfe3e4');oval(96,142,65,38,white)
    for(let i=0;i<16;i++)oval(52+(i*37)%90,124+(i*17)%36,13,9,['#5b9a3c','#d7402f','#f0a02f','#7fb850'][i%4],i)
    oval(96,238,29,29,white);ring(96,238,26,4,'#2b67a9');ring(96,238,20,3,'#f2c53c');text('U C',96,245,19,34,'#2b67a9')
  }else if(id==='charity'){
    rect(0,0,192,288,wash(g,0,288,'#fbf3e6','#f2d9bd'))
    text('ЗАПОРІЗЬКИМ',96,42,24,176,'#28589a');text('ДІТЯМ',96,77,39,176,'#28589a')
    heart(p,96,127,37,'#d43b3f');oval(66,204,37,13,'#f0c4a0',.35);oval(126,204,37,13,'#f0c4a0',-.35)
    text('потрібна',96,250,25,176,'#a7313a');text('допомога',96,275,25,176,'#a7313a')
  }else if(id==='enough'){
    rect(0,0,192,288,'#f6cc34');shape('#d5362e',0,171,192,124,192,288,0,288)
    person(96,82,1.23,'#3b2a22','#e0ac85','#2b62a7')
    text('…ДОСТАТНЬО',96,247,26,176)
  }else if(id==='cartoon'){
    rect(0,0,192,288,wash(g,0,288,'#4caadb','#9ed7ee'));oval(96,282,130,72,'#f0913a')
    for(const [i,[x,y,shirt]] of ([[56,132,'#d8453f'],[106,117,'#f6d24a'],[148,144,'#4d9c57']] as const).entries()){
      rect(x-16,y+20,32,50,shirt);oval(x,y,23,24,'#f3c9a3');oval(x,y-15,23,11,i%2?'#6b4327':'#2f2622')
      oval(x-8,y+1,2.6,4,ink);oval(x+8,y+1,2.6,4,ink)
      g.beginPath();g.arc(x,y+6,9,.3,Math.PI-.3);g.lineWidth=2.5;g.strokeStyle='#a43c33';g.stroke()
    }
    bars(24,31,[144,112],23,12,white);bars(37,250,[118],1,11,white)
  }else if(id==='goldPair'||id==='goldOffer'||id==='goldWedding'){
    const wedding=id==='goldWedding'
    rect(0,0,192,288,wedding?wash(g,0,288,'#f5ede1','#d9c3a2'):id==='goldOffer'?wash(g,0,288,'#59443a','#a38c74','#cdb99b'):wash(g,0,288,'#181318','#47302a','#171216'))
    if(id==='goldPair'){
      person(73,96,1.3,'#1c1414','#c18f6d','#0f0d12');person(122,109,1.18,'#4a2c1c','#dcab86','#642330')
    }else if(id==='goldOffer'){
      person(128,105,1.35,'#241a16','#b98f6c','#1b1816');person(74,128,1.18,'#d9b57c','#dfb793','#efe3cf')
      shape(white,120,157,136,157,128,184);rect(121,156,14,6,'#141210')
    }else{
      ring(77,131,33,8,gold);ring(114,145,33,8,wedding?'#b98b3f':'#f3dba6')
      shape('#f4fbff',114,94,123,103,114,115,105,103)
    }
    if(id==='goldOffer'){
      text('ЗОЛОТИЙ ВІК',96,40,24,166,'#f0dcb4',serif);text('ювелірний завод',96,57,12,140,'#f0dcb4',plain)
      oval(110,292,104,66,'#f1e6d2');text('АКЦІЯ',118,257,34,130,'#b4242c',serif);text('2 = 1',118,280,24,110,'#b4242c',serif)
    }else{
      rect(0,238,192,50,wedding?'#5b1f2b':'#0f0c10');text('ЗОЛОТИЙ ВІК',96,271,26,176,gold,serif)
    }
  }else if(id==='sand'){
    rect(0,0,192,288,wash(g,0,288,'#f6ead0','#ecd9b2'));bars(29,46,[134,98],25,11,'#a98c5f');rect(29,112,134,106,'#dfc798');bars(41,243,[110],1,10,'#a98c5f')
  }else if(id==='watch'){
    rect(0,0,192,288,wash(g,0,288,'#1d232b','#38414c','#101419'))
    rect(75,38,42,212,'#15181d');for(let i=0;i<9;i++)rect(77,42+i*24,38,3,'#3e454f')
    oval(96,144,52,52,'#adb4bc');oval(96,144,43,43,'#11151b')
    for(let i=0;i<12;i++)oval(96+Math.sin(i*Math.PI/6)*36,144-Math.cos(i*Math.PI/6)*36,2.5,2.5,white)
    shape(white,93,146,99,146,97,115);shape(white,95,141,96,148,121,154)
    bars(52,266,[88],1,8,'#dadfe4')
  }else if(id==='traveller'){
    rect(0,0,192,288,wash(g,0,288,'#1c86c8','#8fd3ee','#2aa3c6'));oval(147,68,21,21,'#ffe48a')
    oval(54,266,120,43,'#f2dca6');shape('#7a5230',58,238,65,238,75,142,69,142)
    for(let i=0;i<6;i++)oval(72+Math.cos(i*1.05)*21,141+Math.sin(i*1.05)*11,24,6,'#35783e',i*1.05)
    text('ДОРОЖНИК',96,38,28,176);text('відпочинок',82,82,25,132,'#0d4f86')
  }else if(id==='bakery'){
    rect(0,0,192,288,wash(g,0,288,'#cfeaf6','#a4d5ec'))
    oval(96,161,69,42,'#c98237');oval(96,150,66,36,'#e3a452')
    for(let i=0;i<13;i++)oval(47+(i*37)%98,134+(i*13)%22,3,2,'#fbe7bb',.6)
    rect(29,167,134,11,'#5c9a3f');rect(33,176,126,14,'#7c3f22');oval(96,193,64,14,'#dc9a4b')
    bars(28,42,[136,96],24,12,'#2b6f9d');bars(41,245,[110],1,11,'#2b6f9d')
  }else if(id==='cosmetics'){
    rect(0,0,192,288,'#fdf3f3');rect(0,0,192,68,'#d2223b');bars(26,24,[140],1,20,white)
    person(70,126,1.32,'#4a2d20','#eabb98','#fafafa')
    for(const [x,h,color] of [[127,65,'#e78fa4'],[149,88,'#d2223b'],[171,54,'#f1c5ce']] as const){rect(x-9,221-h,18,h,color);rect(x-5,210-h,10,12,'#c9ccd2')}
    rect(0,236,192,52,'#d2223b');bars(37,253,[118],1,14,white)
  }else if(id==='sharm'){
    rect(0,0,192,288,'#f8d22f');text('ШАРМ',96,64,53,172,'#9a1f39',serif)
    rect(0,92,192,109,'#c9223a');text('ЦІНИ',96,136,43,172);text('НАВПІЛ',96,183,43,172)
    text('ЛІКВІДАЦІЯ',96,246,28,172,ink)
  }else{
    rect(0,0,192,288,wash(g,0,288,'#2a2b33','#15161c'))
    person(96,101,1.72,'#1b1512','#c99a78','#39404f')
    shape(white,84,163,108,163,96,211);shape('#7d1f2c',92,168,100,168,103,205,96,216,89,205)
    rect(0,226,192,62,'#101116');text('ЦЕЗАР',96,257,31,172,gold,serif);text('чоловічий одяг',96,277,16,172)
  }
}

function drawBoard(p:Pen,id:Board2016){
  const {g,rect,oval,ring,text,shape,bars,person,phone}=p
  if(id==='galaxyBoard'){
    rect(0,0,512,256,wash(g,0,256,'#0c1c4b','#173a86','#0a1538'))
    text('SAMSUNG',134,50,37,240);text('20 років в Україні',134,91,28,240,'#a9d2ff')
    phone(300,142,62,136,wash(g,75,205,'#3c78c8','#f0b98a'),-.05)
    ring(371,161,24,12,'#22262f');rect(359,149,24,24,'#58b4e6')
    phone(447,142,58,128,wash(g,75,205,'#e9d1b4','#8b6fae'),.05,'#d8c08a')
    text('Galaxy S7 edge + Gear Fit2',134,164,18,238);text('Galaxy A5 + Charm',134,195,18,238)
    bars(30,223,[190],1,7,'#7793cf')
  }else if(id==='whiteBoard'){
    // Blank in August 2016: joins of the unprinted sheets.
    rect(0,0,512,256,'#eceae4');for(const x of [128,256,384])rect(x,0,2,256,'#cfccc4')
  }else if(id==='clinicPoppies'){
    rect(0,0,512,256,wash(g,0,170,'#79bce8','#d5ecf6'));rect(0,142,512,114,wash(g,142,256,'#7fa24c','#46712f'))
    for(let i=0;i<58;i++){
      const near=(i*23)%100/100,x=(i*137)%512,y=154+near*92
      oval(x,y,4+near*11,3+near*8,i%3?'#d62b25':'#ee4b33');oval(x,y,1+near*3,1+near*2,'#331318')
    }
    text('ПРОЗРІННЯ',256,54,45,470,'#17508f');text('Ми даруємо щастя',256,97,32,470,'#17508f');text('бачити світ!',256,130,32,470,'#17508f')
  }else if(id==='clinicBridge'){
    rect(0,0,512,256,wash(g,0,256,'#8cc6ea','#e3f1f7','#4f92ba'))
    g.lineWidth=7;g.strokeStyle='#65727d';g.beginPath();g.ellipse(168,193,142,96,0,Math.PI,2*Math.PI);g.stroke()
    rect(0,183,512,9,'#65727d');for(let i=0;i<10;i++){const x=42+i*28,q=(x-168)/142;rect(x,193-96*Math.sqrt(1-q*q),3,96*Math.sqrt(1-q*q),'#65727d')}
    rect(300,0,212,256,'#ffffffe6');text('ПРОЗРІННЯ',406,63,34,192,'#17508f');oval(406,114,54,26,'#d3e8f5');oval(406,114,24,24,'#2a78b8');oval(406,114,10,10,ink)
    bars(328,167,[156,124,92],23,10,'#17508f')
  }else if(id==='wog'){
    rect(0,0,512,256,wash(g,0,256,'#0d8a4c','#056034'));person(113,86,1.95,'#5d3820','#e4b48e','#f4f1e6')
    text('WOG',363,139,117,266);bars(256,177,[214,158],26,13,'#c9e9b0')
  }else if(id==='kyrylivka'){
    // The performer's name is left out.
    rect(0,0,512,256,'#0f0d15');for(let i=0;i<9;i++)shape(i%2?'#8a2fb255':'#2b6fd455',60+i*49,0,i*71-70,256,i*71-18,256)
    text('КИРИЛІВКА',256,76,63,470);text('26 СЕРПНЯ',256,143,57,470,'#ffd33d');text('закриття сезону',256,201,43,470)
  }else if(id==='arista'){
    rect(0,0,512,256,'#c61e2f');oval(398,128,99,99,white);oval(398,128,79,79,'#c61e2f');text('−50%',398,147,57,146)
    text('ARISTA',153,97,61,270,white,serif);text('АКЦІЯ',153,180,67,270)
  }else if(id==='giordano'){
    rect(0,0,512,256,'#17233f');text('GIORDANO',256,133,87,470,white,plain);rect(66,160,380,3,white);text('пр. Соборний, 159',256,211,36,440,'#cfd7e8',plain)
  }else if(id==='summerSale'){
    rect(0,0,512,256,'#cf1f2d');text('ЛІКВІДАЦІЯ',256,62,59,480);text('ЛІТНІХ КОЛЕКЦІЙ',256,108,43,480);text('−70%',256,228,122,430,'#ffe14a')
  }else if(id==='dentist'){
    rect(0,0,512,256,wash(g,0,256,'#d8f3ea','#a5dfd0'));person(118,82,1.83,'#5d3a24','#edc09d',white);person(213,71,1.97,'#2c211c','#dcaa85','#f2f6f7')
    shape(white,361,44,385,57,409,44,430,63,423,104,410,143,397,143,386,111,374,143,361,143,347,104,341,63);bars(313,173,[146,114,82],25,12,'#2d8f7d')
  }else if(id==='eva'){
    rect(0,0,512,256,wash(g,0,256,'#fb9a26','#ef6a16'));text('eva',256,177,196,430);bars(153,216,[206],1,12,'#ffe3bf')
  }else if(id==='cucinelli'){
    rect(0,0,512,256,wash(g,0,256,'#dcdddf','#c3c5c8'));person(93,75,2.05,'#3a2c24','#cfa485','#f8f7f4')
    text('BRUNELLO CUCINELLI',335,105,31,316,'#4b4d52',serif);rect(206,135,258,2,'#4b4d52');text('CUPSULA',335,188,43,300,'#4b4d52',plain)
  }else if(id==='foxtrot'){
    rect(0,0,512,256,'#1a4fa3');shape('#ffd21f',292,0,512,0,512,256,222,256);text('ФОКСТРОТ',134,82,47,246)
    text('знижки',117,150,37,220,'#ffd21f');bars(28,192,[166,122],23,10,'#a9c4ee');text('до 25%',384,163,75,236,'#c4202b')
  }else if(id==='svoje'){
    rect(0,0,512,256,wash(g,0,256,'#2a83c9','#0f4a8f'));for(let i=0;i<22;i++)oval(326+(i*53)%180,40+(i*37)%180,3+i%4,3+i%4,'#ffffff4d')
    text('СВОЄ',166,112,87,300);text('РІДНЕ',166,199,87,300)
    rect(376,96,60,148,'#e8f2f8');rect(389,42,34,58,'#d3e4ee');rect(389,30,34,18,'#d43a35');rect(376,140,60,58,'#1d64ad')
  }else if(id==='redPhones'){
    rect(0,0,512,256,'#c81f2c');for(const [i,x] of [87,166,245].entries())phone(x,130,67,143,wash(g,66,196,i%2?'#f4c26a':'#8fc7e8',i%2?'#b14a77':'#304f92'),(i-1)*.06)
    bars(314,72,[164,130,146],40,17,white)
  }else if(id==='wittchen'){
    rect(0,0,512,256,'#f7f5f1');rect(47,109,132,95,'#7b2f22');rect(47,109,132,28,'#622318');g.lineWidth=9;g.strokeStyle='#622318';g.beginPath();g.ellipse(113,109,35,41,0,Math.PI,2*Math.PI);g.stroke();rect(105,127,16,18,gold)
    text('WITTCHEN',347,103,54,300,ink,serif);text('City Mall',347,167,33,280,'#6b6460',plain);text('АВРОРА',347,209,38,280,'#6b6460')
  }else if(id==='collections'){
    rect(0,0,512,256,'#f7f5f4');rect(0,0,190,256,'#e9e4e4');person(94,76,1.9,'#4a2f22','#dca888','#c9252f');rect(38,176,112,80,'#27428c')
    oval(377,31,92,21,'#d42a30');bars(322,27,[110],1,8,white)
    text('РОЗПРОДАЖ',350,99,46,310,'#c41f2b');text('КОЛЕКЦІЙ',350,143,46,310,'#c41f2b')
    bars(204,163,[210,160],16,7,'#6b7484');text('−50%  −80%',350,238,43,310,'#c41f2b')
  }else if(id==='firePrice'){
    rect(0,0,512,256,'#140f10');for(let i=0;i<16;i++)shape(i%2?'#f2801f':'#d8431b',i*34-22,256,i*34+7,174-(i*29)%61,i*34+36,256)
    text('25,99',256,150,146,470,'#ffc52e')
  }else{
    rect(0,0,512,256,wash(g,0,256,'#2f7fc0','#174f8e'));text('LISOD',256,122,108,440);text('Лікарня ізраїльської онкології',256,184,28,460)
  }
}

function drawCloth({g,rect,oval,text,bars}:Pen,id:Cloth2016){
  if(id==='solinger'){
    rect(0,0,1024,80,'#fbf6ea');rect(0,0,286,80,'#b9202e');text('ЗОЛІНГЕР',143,56,50,262)
    text('СУПЕРМАРКЕТ КРАСИ',646,34,34,700,'#b9202e');text('машинки для стрижки • фени • плойки',646,69,30,710,ink)
  }else if(id==='landscapeFair'){
    rect(0,0,1024,80,'#64264c');rect(9,8,1006,64,'#f6d43b');text('16–17 вересня',182,56,42,316,'#64264c');text('ЛАНДШАФТНА ВИСТАВА',664,58,52,650,'#2f6b37')
  }else if(id==='interior'){
    rect(0,0,1024,80,'#8f8a97');rect(0,0,690,80,'#5b2b6b');text('ШПАЛЕРИ · ШТОРИ · ЛЮСТРИ',345,57,46,660);text('Interior Center',857,54,41,306,white,serif)
  }else{
    rect(0,0,1024,80,wash(g,0,80,'#4fa6dc','#a9d8f0'));for(let i=0;i<6;i++)oval(29+i*17,31+i%2*17,11,14,['#e2413d','#f6cf3a','#58a84c'][i%3])
    text('ДЕНЬ НАРОДЖЕННЯ',452,58,54,560);rect(780,0,244,80,'#d32a35');text('−25%',902,62,64,216)
  }
}

function drawFlag(p:Pen,id:Flag2016){
  const {g,rect,oval,text,shape,ring,bars}=p
  if(id==='jetSki'||id==='quadBike'||id==='outboard'){
    const h=287
    rect(0,0,256,h,'#f4f6f8');rect(0,0,256,68,'#d3202c');text('YAMAHA',128,50,48,232)
    if(id==='jetSki'){
      rect(0,192,256,48,wash(g,192,240,'#6fb9de','#2a78ad'));shape('#1d3f8f',27,187,58,151,121,146,157,118,175,121,167,150,229,174,215,201,48,201)
      shape('#f0f3f6',61,181,204,180,196,190,54,190);rect(149,111,34,7,ink);text('гідроцикли',128,270,33,232,ink)
    }else if(id==='quadBike'){
      for(const x of [67,190]){oval(x,190,33,33,'#1b1c20');oval(x,190,14,14,'#b9bfc6')}
      shape('#1f58b4',47,157,87,133,121,144,163,127,211,151,197,171,150,165,132,187,107,187,93,164);rect(151,108,35,7,ink);text('квадроцикли',128,270,33,232,ink)
    }else{
      shape('#3b4656',98,87,161,87,174,146,89,146);rect(113,146,36,63,'#5a6576');shape('#3b4656',104,209,151,209,140,235,117,235)
      oval(161,215,7,20,'#9099a5');rect(89,125,84,8,'#d3202c');text('човнові мотори',128,271,31,236,ink)
    }
  }else if(id==='winetime'){
    rect(0,0,512,154,'#141214');text('WINETIME',256,86,76,470,'#efe6d3',serif);text('гастро-винний маркет',256,130,31,440,gold,plain)
  }else if(id==='mida'){
    rect(0,0,512,154,'#c81e2b');text('MIDA',133,103,79,220);text('ВЗУТТЯ',378,65,42,236);text('для всієї родини',378,111,29,236)
  }else if(id==='inTime'){
    rect(0,0,512,154,'#f8f8f6');rect(0,0,209,154,'#f07d1a');text('ІН-ТАЙМ',104,92,46,188);text('ДОСТАВКА',361,68,46,270,ink);text('ВАНТАЖІВ',361,117,46,270,ink)
  }else if(id==='jewelCentre'){
    rect(0,0,512,154,'#1d3f86');text('ЮВЕЛІРНИЙ ЦЕНТР',201,59,37,372);text('«ДЕМОС»',201,120,55,350,'#f1d38f');shape('#d9282f',397,60,447,60,447,34,501,77,447,120,447,94,397,94)
  }else if(id==='taxi567'){
    rect(0,0,512,154,'#ffd21c');rect(0,113,512,41,'#1d57a8');text('567',143,102,111,240,'#1d57a8');text('ТАКСІ',373,97,75,240,'#1d57a8')
    for(let i=0;i<16;i++)rect(i*32,i%2?133:119,16,14,'#ffd21c')
  }else if(id==='widePrint'){
    rect(0,0,512,154,white);for(const [i,color] of ['#17a3d6','#d62f86','#f4cf2a','#23242a'].entries())rect(0,i*39,36,39,color)
    text('ШИРОКОФОРМАТНИЙ',275,66,41,448,ink);text('та інтер’єрний друк',275,117,41,448,'#c4287a')
  }else if(id==='computers'){
    rect(0,0,512,154,'#eef3f3');bars(74,31,[366],1,17,'#4aa9a6');text("КОМП'ЮТЕРИ",256,120,64,460,'#1e8d8a')
  }else if(id==='wallpaper'){
    rect(0,0,512,154,'#efe5d3');for(let i=0;i<8;i++){ring(32+i*64,77,23,3,'#d9c7a6')}
    text('СТИЛЬНІ',256,72,61,470,'#6a2d4b',serif);text('ШПАЛЕРИ',256,130,61,470,'#6a2d4b',serif)
  }else{
    rect(0,0,512,154,wash(g,0,154,'#143a2d','#0d2019'));oval(91,95,57,21,'#dfeee4');oval(75,77,29,25,'#dfeee4');oval(108,73,33,29,'#dfeee4')
    text('«ПОЛЮВАННЯ НА ХМАРИ»',330,66,31,344);text(id==='cloudHunt'?'ПРЕЗЕНТАЦІЇ':id==='cloudParty'?'КОРПОРАТИВИ':id==='cloudWedding'?'ВЕСІЛЛЯ':'БАНКЕТИ',330,116,42,330,'#a8dd6d')
  }
}

function drawWall({g,rect,oval,ring,text,shape,bars,person}:Pen,id:Wall2016,h:number){
  if(id==='sharmWall'){
    rect(0,0,192,h,'#6d4a42');rect(8,8,176,h-16,'#e9e6e2')
    // A lilac studio portrait, long hair and one hand at the chin.
    rect(14,14,164,332,wash(g,14,346,'#efeaf0','#c9bccb'));oval(100,132,66,105,'#8b7384')
    person(98,116,2.05,'#775d6d','#e3cfcb','#a393ab');oval(63,239,17,60,'#775d6d',.14);oval(136,242,17,63,'#775d6d',-.14)
    text('ШАРМ',96,392,42,150,'#7b3340',serif);bars(38,416,[116],1,2,'#7b3340');bars(46,435,[100,84],15,6,'#5a5250')
  }else if(id==='waveWall'){
    rect(0,0,192,h,'#20252b');bars(48,31,[96],1,7,'#d9dde0')
    text('ТЕМНИЙ БІК',96,77,28,170,'#59c0ad');text('КЛИЧЕ',96,104,24,150,'#59c0ad')
    // The film mask of the original is left out, the cup stays.
    oval(96,300,66,12,'#f3f2ee');shape('#f3f2ee',47,213,145,213,132,284,112,298,80,298,60,284);ring(149,244,17,8,'#f3f2ee');oval(96,213,49,12,'#4a2f22')
    for(const x of [72,96,120])shape('#f3f2ee88',x-3,195,x+6,175,x-4,156,x+3,137,x+7,139,x+3,156,x+12,176,x+3,197)
    text('У НАС Є',96,358,25,150);text('КАВА',96,402,48,160);rect(20,434,152,54,'#59c0ad');text('WAVE No3',96,470,29,140,'#20252b');bars(45,507,[102],1,6,'#d9dde0')
  }else if(id==='fishWall'){
    rect(0,0,192,h,'#1f8d88');text('HELLO',96,75,48,164,'#f4efe0');text('FISH!',96,126,52,164,'#f4efe0')
    for(let i=0;i<11;i++){
      const x=33+(i*67)%130,y=181+i*31,color=['#f0a63c','#f4efe0','#e3614a'][i%3]
      oval(x,y,21,10,color,.2);shape(color,x-17,y-3,x-34,y-14,x-32,y+9);oval(x+12,y,2.4,2.4,ink)
    }
    rect(17,545,158,42,'#d9493c');text('FISHCAFE',96,575,28,146)
  }else if(id==='demosWall'){
    demosPortrait({rect,oval,text,shape,person},192,h)
  }else{
    rect(0,0,192,h,wash(g,0,h,'#eef3f7','#b9d0e2','#2f7ab8'));bars(24,20,[144],1,9,'#2a65a3')
    for(const [i,line] of ['Від навчання','до прибутку','всього кілька','кроків!'].entries())text(line,96,65+i*26,23,176,'#c6242e')
    // Cut into the rock, the white flight climbs to the figure.
    shape('#1d4c7c',0,250,45,220,63,276,40,h,0,h);shape('#1d4c7c',192,235,152,218,130,276,152,h,192,h)
    oval(96,187,9,11,'#30343c');shape('#30343c',85,200,107,200,110,240,106,278,98,278,96,246,94,278,86,278,82,240)
    shape('#30343c',86,200,47,183,43,190,84,212);shape('#30343c',106,200,145,183,149,190,108,212)
    for(let i=0;i<9;i++)rect(62-i*4,284+i*16,68+i*8,8,'#f3f8fc')
    rect(0,430,192,h-430,'#1f63a8');text('ЦЕНТР БІРЖОВИХ',96,457,17,170);text('ТЕХНОЛОГІЙ',96,478,17,170)
  }
}

// The campaign on every DEMOS sign that summer: a dark portrait with jewels.
export function demosPortrait({rect,oval,text,shape,person}:Pick<Pen,'rect'|'oval'|'text'|'shape'|'person'>,w:number,h:number){
  const s=w/192,y=h*.33
  rect(0,0,w,h,'#17141a')
  person(w/2,y,1.75*s,'#2b1a15','#cf9f82','#641f2a')
  shape('#cf9f82',w/2-24*s,y+61*s,w/2+24*s,y+61*s,w/2+9*s,y+104*s,w/2-9*s,y+104*s)
  for(let i=0;i<9;i++){const a=(i-4)*.33;oval(w/2+Math.sin(a)*24*s,y+(48+Math.cos(a)*25)*s,3.3*s,3.3*s,'#f5dfa0')}
  oval(w/2,y+81*s,5.5*s,7*s,'#f5dfa0')
  text('DEMOS',w/2,h*.88,35*s,160*s,'#f3ead8',serif);text('JEWELRY',w/2,h*.94,13*s,120*s,'#d9c69c',plain)
}

function drawRear({rect,text}:Pen,id:Rear2016){
  if(id==='quickMoney'){
    rect(0,0,512,160,'#e9e7e0');rect(0,0,512,88,'#4a3a9c');text('Швидко',178,66,62,280);text('Гроші',386,66,62,180,'#f59a2c')
    rect(76,98,360,56,'#e2572b');rect(98,121,316,11,white)
  }else{
    rect(0,0,512,160,'#ffd21c');text('ТАКСІ 579',256,113,96,476,'#1a1c22')
  }
}
