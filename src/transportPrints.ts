import {finishPrint,wash} from './printSurface.ts'

// Fotobus and Transphoto. Small or obscured lettering stays as colour.
const streetDesigns=['pork','tagliata','course','scraps','sep:birthday','sep:lemon','sep:peace',
  'sep:work','sep:distantRed','sep:phone','sep:tablet','sep:laptop','sep:redTop','sep:darkPair'] as const
type TransportPrint=typeof streetDesigns[number]
export type StreetPrint=Exclude<TransportPrint,`sep:${string}`>
export function isTransportPrint(id:string):id is TransportPrint{
  return streetDesigns.some(design=>design===id)
}
export function transportPrint(c:HTMLCanvasElement,id:TransportPrint){
  const food=id==='pork'||id==='tagliata',span=id==='sep:birthday'||id==='sep:lemon'
  const w=c.width=span?1280:food?768:384,h=c.height=span?80:food?232:576
  const g=c.getContext('2d')!,paper='#fff9ee',navy='#10162b',wine='#872236'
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
    label(pork?'по-бретонски':'из свинины',215,152,53,379,navy)
    label('11:00 – 17:00',158,205,41,247,navy)
    label('-20%',409,207,54,134,wine)
    label('в Ржевском',565,119,56,334,navy,'italic')
    rect(450,136,264,3,wine)
  }else if(span){
    rect(0,0,w,h,wash(g,0,h,'#e4a91a','#ffe479','#ffcc33'))
    if(id==='sep:birthday'){
      label('Ржевский',158,55,48,260,'#603b21','italic')
      label('-25%',429,65,77,312,wine)
      label('ДЕНЬ РОЖДЕНИЯ',793,51,48,465,navy)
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
    if(phone||tablet)label('ВЫГОДНО',144,543,46,260,'#52464b','normal')
  }else if(id==='sep:peace'||id==='sep:work'||id==='sep:distantRed'){
    rect(0,0,w,h,wash(g,0,h,'#bd263d','#ab2338','#911a30'))
    for(const [i,s] of ['ФРОЛОВ','ЭТО',id==='sep:peace'?'МИР':id==='sep:work'?'РАБОТА':''].entries())
      label(s,192,226+i*77,66,322)
    if(id==='sep:distantRed')rect(57,335,270,26,'#e5c6bb')
    rect(242,392,108,3,'#f1c9bb')
  }else if(id==='scraps'){
    rect(0,0,w,h,'#826c56')
    let seed=697
    function rand(){seed=seed*16807%2147483647;return seed/2147483647}
    for(let i=0;i<2600;i++){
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
  finishPrint(g,w,h,span?'banner':food?'panel':id==='scraps'?'sheet':'glass')
}
