import {finishPrint,wash} from './printSurface.ts'
import {device} from './deviceProfile.ts'

// Fotobus and Transphoto. Small or obscured lettering stays as colour.
const streetDesigns=['pawn','playbills','moving','stationPaper','pork','tagliata','course','scraps','sep:birthday','sep:lemon','sep:peace',
  'sep:work','sep:distantRed','sep:phone','sep:tablet','sep:laptop','sep:redTop','sep:darkPair'] as const
type TransportPrint=typeof streetDesigns[number]
export type StreetPrint=Exclude<TransportPrint,`sep:${string}`>
export function isTransportPrint(id:string):id is TransportPrint{
  return streetDesigns.some(design=>design===id)
}
export function transportPrint(c:HTMLCanvasElement,id:TransportPrint){
  const food=id==='pork'||id==='tagliata',span=id==='sep:birthday'||id==='sep:lemon'
  const w=span?1280:food||id==='playbills'?768:384
  const h=span?80:food?232:id==='playbills'?398:id==='pawn'?480:576
  const scale=Math.min(1,device.textureSize/Math.max(w,h))
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  const g=c.getContext('2d')!,paper='#fff9ee',navy='#10162b',wine='#872236'
  if(scale<1)g.scale(c.width/w,c.height/h)
  function rect(x:number,y:number,a:number,b:number,ink:string|CanvasGradient){
    g.fillStyle=ink;g.fillRect(x,y,a,b)
  }
  function label(s:string,x:number,y:number,size:number,width:number,ink=paper,font='bold'){
    g.fillStyle=ink;g.font=font+' '+size+'px Arial';g.textAlign='center';g.fillText(s,x,y,width)
  }
  if(food){
    const pork=id==='pork'
    rect(0,0,w,h,wash(g,0,h,pork?'#f79a45':'#c34172',paper,pork?'#fb7a17':'#db5889'))
    for(let i=0;i<30;i++){
      const t=i*Math.PI/15
      g.beginPath();g.moveTo(523,115)
      for(const a of [t,t+.09])g.lineTo(523+800*Math.cos(a),115+800*Math.sin(a))
      g.fillStyle='#ffffff39';g.fill()
    }
    label(pork?'Свинина':'Тальята',215,89,78,379,navy)
    label(pork?'по-бретонськи':'зі свинини',215,152,53,379,navy)
    label('11:00 – 17:00',158,205,41,247,navy)
    label('-20%',409,207,54,134,wine)
    label('у «Ржевському»',582,119,52,300,navy,'italic')
    rect(450,136,264,3,wine)
  }else if(span){
    rect(0,0,w,h,wash(g,0,h,'#e4a91a','#ffe479','#ffcc33'))
    if(id==='sep:birthday'){
      label('Ржевський',158,55,48,260,'#603b21','italic')
      label('-25%',429,65,77,312,wine)
      label('ДЕНЬ НАРОДЖЕННЯ',793,51,48,465,navy)
      rect(1042,0,238,h,'#182c49');label('Хортиця',1161,52,38,202)
    }else{
      rect(560,19,195,41,'#c97d2c');rect(990,0,290,h,'#594337')
    }
  }else if(id==='sep:phone'||id==='sep:tablet'||id==='sep:laptop'){
    rect(0,0,w,h,wash(g,0,h,'#f7faef','#d4e0e2',paper))
    g.fillStyle='#ffdb1e';g.beginPath();g.moveTo(207,0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(296,h);g.fill()
    const phone=id==='sep:phone',tablet=id==='sep:tablet'
    label('YABLOKI',107,75,33,173,'#949c88','normal')
    if(phone||tablet){
      g.save();g.translate(359,292);g.rotate(-Math.PI/2)
      label('YABLOKI',0,0,69,531,'#393626','normal');g.restore()
    }else rect(221,133,122,18,'#a58928')
    g.save();g.translate(118,125);g.transform(1,.32,0,1,0,0)
    if(phone)rect(-72,50,65,255,'#26222d')
    if(tablet)rect(-94,33,97,230,wash(g,30,266,'#a5b5c1','#5c6d76'))
    if(!tablet&&!phone)g.rotate(-.52)
    const width=phone?115:tablet?137:185
    rect(0,0,width,288,'#191a22')
    rect(6,24,width-12,235,wash(g,24,259,'#121326','#24334e','#923a68','#111a30'))
    if(tablet)for(let j=0;j<6;j++)for(let i=0;i<4;i++)
      rect(13+i*30,34+j*37,18,17,['#63cbd3',paper,'#96c364','#e98452'][(i+j*3)%4])
    rect(width/2-6,267,12,12,'#585869')
    g.restore()
    if(!phone)label(tablet?'iPad Air 2':'MacBook Pro',143,482,26,208,'#5a5651','normal')
    if(phone||tablet)label('ВИГІДНО',144,543,46,260,'#52464b','normal')
  }else if(id==='sep:peace'||id==='sep:work'||id==='sep:distantRed'){
    rect(0,0,w,h,wash(g,0,h,'#bd263d','#ab2338','#911a30'))
    for(const [i,s] of ['ФРОЛОВ','ЦЕ',id==='sep:peace'?'МИР':id==='sep:work'?'РОБОТА':''].entries())
      label(s,192,226+i*77,66,322)
    if(id==='sep:distantRed')rect(57,335,270,26,'#e5c6bb')
    rect(242,392,108,3,'#f1c9bb')
  }else if(id==='pawn'){
    rect(0,0,w,h,'#c91f26');rect(11,10,362,246,paper);rect(11,425,362,45,paper)
    g.strokeStyle='#aa4542';g.lineWidth=5
    for(const radius of [52,64]){
      g.beginPath();g.arc(192,89,radius,0,Math.PI*2);g.stroke()
    }
    label('К',192,122,88,100,'#c41a21')
    label('ЛОМБАРД',192,221,69,338,'#c11c22')
    label('ГРОШІ ПІД',126,318,43,198);label('ЗАСТАВУ',126,387,45,198)
    rect(239,327,75,35,paper)
    g.beginPath();g.moveTo(298,289);g.lineTo(363,345);g.lineTo(298,400);g.fill()
    for(let i=0;i<6;i++)rect(52+i*48,441,38,10,'#584447')
  }else if(id==='playbills'){
    rect(0,0,w,h,'#584b41');rect(0,0,w,101,'#217c9f')
    label('Запорізька обласна філармонія',384,43,43,696,'#ffcf4f')
    label('Концертний зал ім. М.І. Глінки',384,86,39,671,'#ffcf4f')
    for(const [i,color] of ['#164453','#634b4d','#89757a','#ece5d7','#241c36'].entries()){
      g.save();g.translate(83+i*150,248);g.rotate((i-2)*.015)
      rect(-72,-140,144,277,color)
      const ink=i===3?navy:i===4?'#f4ca3a':paper
      for(let k=0;k<4;k++)rect(-58,-121+k*12,118-k*8,6,ink)
      g.fillStyle=wash(g,-60,69,'#3f2936','#956a48','#18212b');g.fillRect(-59,-61,118,133)
      for(let k=0;k<3;k++)rect(-55,86+k*13,105-k*12,6,ink)
      g.restore()
    }
  }else if(id==='moving'){
    rect(0,0,w,h,paper);rect(0,0,w,168,'#1d1926')
    label('ВІРСЬКОГО',192,111,63,354,'#ebc44e')
    rect(10,173,364,46,'#a33135')
    for(const [i,line] of ['ПЕРЕВЕЗЕННЯ','МЕБЛІ','ПОСЛУГИ','ЗБИРАННЯ'].entries())
      label(line,192,304+i*56,i?50:76,356,navy)
    for(let j=0;j<2;j++)for(let i=0;i<7;i++)rect(22+i*49,496+j*31,38,19,'#3d3b46')
  }else if(id==='scraps'||id==='stationPaper'){
    rect(0,0,w,h,id==='scraps'?'#826c56':'#848385')
    if(id==='stationPaper')for(let i=0;i<19;i++){
      rect(i*89%313,i*37%450,106,149,i%3?'#e0d6aa':'#b4cbdb')
      for(let j=0;j<9;j++)rect(i*89%313+9,i*37%450+11+j*13,81,4,'#554849')
    }
    let seed=697
    function rand(){seed=seed*16807%2147483647;return seed/2147483647}
    for(let i=0;i<(id==='scraps'?2600:780);i++){
      const x=rand()*w,y=rand()*h,a=2+rand()**4*44,b=2+rand()**3*29
      g.fillStyle=['#43382c91','#fff5d987','#becde9b8','#75453f95','#faf8edcb','#3a486881'][i%6]
      g.beginPath();g.moveTo(x,y);g.lineTo(x+a,y-rand()*6);g.lineTo(x+a*.7,y+b*.6)
      g.lineTo(x+a*rand(),y+b);g.fill()
      if(a>35&&b>21)for(let j=0;j<4;j++)rect(x+3,y+4+j*3,a*.55,1,'#43363691')
    }
  }else if(id==='course'){
    rect(0,0,w,h,navy)
    rect(18,22,97,118,paper)
    for(let i=0;i<5;i++)rect(28+i*16,87-i*9,12,26+i*9,'#4b6897')
    label('ПРОФЕСІЙНА',241,58,29,223);rect(133,69,209,15,'#bd3f4d')
    label('ОСВІТА',241,126,47,219)
    for(let i=0;i<3;i++){
      const y=159+i*113
      g.strokeStyle=paper;g.lineWidth=3;g.strokeRect(18,y,348,104)
      rect(271,y+3,92,98,wash(g,y,y+97,'#93adc5','#182135','#af4b56'))
      rect(30,y+13,167,12,'#bc4055')
      for(let j=0;j<5;j++)rect(30,y+36+j*11,211-(i+j)%3*24,4,'#c8cad7')
    }
    rect(16,504,352,52,paper);label('←',60,546,49,76,navy);rect(96,526,241,9,navy)
  }else{
    const top=id==='sep:redTop'
    rect(0,0,w,h,wash(g,0,h,top?'#192536':'#332433','#1e1420','#362331'))
    if(top){
      rect(0,0,w,119,'#c53824');rect(0,455,w,121,paper)
      rect(48,43,281,23,paper);rect(63,483,239,11,wine)
    }
    for(let i=0;i<4;i++)rect(64+12*i,243+i*26,252-24*i,11,'#d6cab4')
  }
  finishPrint(g,w,h,span?'banner':food?'panel':id==='scraps'||id==='stationPaper'||id==='moving'?'sheet':'glass')
}
