import {finishPrint,wash} from './printSurface.ts'
import {device} from './deviceProfile.ts'
import {roadPrints,type RoadPrint} from './roadsideAds.ts'

export const isRoadPrint=(id:string):id is RoadPrint=>roadPrints.some(k=>k===id)

// Local redraws of what could be read from the carriageway. Addresses, phone
// numbers and small print are left out or drawn as plain bars, never guessed.
export function roadsidePrint(c:HTMLCanvasElement,id:RoadPrint){
  const cloth=id==='gaga'||id==='curtains',tall=id==='salon'||id==='gym'
  const w=cloth?1024:tall?128:512,h=cloth?80:id==='salon'?360:id==='gym'?218:256
  const fullW=w*(tall?2:1),fullH=h*(tall?2:1)
  const scale=Math.min(1,device.textureSize/Math.max(fullW,fullH))
  c.width=Math.max(1,Math.round(fullW*scale));c.height=Math.max(1,Math.round(fullH*scale))
  const g=c.getContext('2d')!
  if(tall||scale<1)g.scale(c.width/w,c.height/h)
  const paper='#fffaf0',navy='#1b2a4c',crimson='#b5202c',sun='#f6cf43'
  function rect(x:number,y:number,w:number,h:number,color:string|CanvasGradient){
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  function oval(x:number,y:number,w:number,h:number,color:string|CanvasGradient,angle=0){
    g.beginPath();g.ellipse(x,y,w,h,angle,0,2*Math.PI);g.fillStyle=color;g.fill()
  }
  function ring(x:number,y:number,r:number,color:string,line:number){
    g.beginPath();g.ellipse(x,y,r,r,0,0,2*Math.PI);g.strokeStyle=color;g.lineWidth=line;g.stroke()
  }
  function text(line:string,x:number,y:number,size:number,width:number,color=paper){
    g.font='bold '+size+'px Arial';g.textAlign='center';g.fillStyle=color;g.fillText(line,x,y,width)
  }
  if(id==='gaga'){
    rect(0,0,w,h,'#8fc3dd')
    for(let i=0;i<14;i++)oval(i*81,70,74,20+i%4*7,'#dcecf1')
    rect(0,0,112,h,navy);text('СОБЫТИЕ',56,49,22,100,sun)
    text('«ОХОТА НА ОБЛАКА»',250,53,31,260,navy)
    text('Леди Гага',560,60,60,310,'#1c1d2c')
    text('НА ЛЕТНЕЙ',865,36,34,280,crimson);text('ТЕРРАСЕ',865,71,34,280,crimson)
  }else if(id==='curtains'){
    rect(0,0,w,h,'#8d2531');text('ОБОИ · ШТОРЫ · ЛЮСТРЫ',512,60,58,960)
  }else if(id==='salon'){
    rect(0,0,w,h,wash(g,0,h,'#1f86c8','#1559a0'))
    for(const [x,word] of [[36,'САЛОН'],[92,'КРАСОТЫ']] as const)
      for(const [i,letter] of [...word].entries())text(letter,x,48+i*47,42,40)
  }else if(id==='gym'){
    rect(0,0,w,h,'#23272d')
    rect(0,0,w,64,'#2f6ba8')
    for(let i=0;i<5;i++)oval(18+i*23,34,9,19,i%2?'#d6b58d':'#e9dfd0')
    text('СТРОИТЕЛЬ',64,86,21,120,sun)
    rect(0,97,w,42,'#1b1c20');text('TRX',64,132,38,118,sun)
    rect(0,142,w,40,sun);text('CrossFit',64,171,29,118,'#1b1c20')
    rect(12,193,104,11,crimson)
  }else if(id==='violet'){
    rect(0,0,w,h,wash(g,0,h,'#3b2f73','#6b57a8','#a493c9'))
    for(let i=0;i<7;i++)rect(290+i*30,96+i%3*13,24,113-i%3*13,i%2?'#d8c9a6':'#8d7bb5')
    rect(28,176,218,26,'#e9dcc0');rect(28,212,152,13,paper)
  }else if(id==='sale'){
    rect(0,0,w,h,paper);rect(0,0,262,h,crimson)
    for(let i=0;i<4;i++)rect(24,46+i*48,212-i*25,24,i===1?sun:paper)
    text('−75',372,170,132,210,'#201d22');text('%',474,170,60,62,'#201d22')
  }else if(id==='blue'){
    rect(0,0,w,h,wash(g,0,h,'#153a86','#2f77c4'))
    text('Outlet',256,132,104,430);rect(96,170,320,24,sun)
  }else if(id==='pharmacy'){
    rect(0,0,w,h,'#0f7a4e');oval(92,108,62,62,paper)
    rect(78,64,28,88,'#0f7a4e');rect(48,94,88,28,'#0f7a4e')
    text('АПТЕКА',330,110,76,316);text('доброго дня',330,163,46,300,'#d9f0dd')
    rect(0,200,w,56,paper);rect(60,220,392,15,'#0f7a4e')
  }else if(id==='orange'){
    rect(0,0,w,h,wash(g,0,h,'#f18a2b','#e05f1c'))
    rect(0,186,w,70,'#3f9444');oval(388,104,78,70,'#fbd48b')
    oval(388,96,44,39,'#c9562a');for(let i=0;i<3;i++)rect(32,48+i*40,236-i*46,22,paper)
  }else if(id==='rings'){
    rect(0,0,w,h,wash(g,0,h,'#2b1420','#6b2438','#c98a72'))
    ring(366,132,64,'#f1cf73',17);ring(430,150,64,'#ffe6a8',17)
    text('Золота',142,96,58,240,'#f6dc99');text('королева',142,156,58,250,'#f6dc99')
    rect(32,190,218,12,paper)
  }else if(id==='phone'){
    rect(0,0,w,h,wash(g,0,h,'#c31f3b','#7f1230'))
    text('СМАРТФОН',122,72,38,210);for(let i=0;i<3;i++)rect(22,112+i*32,170-i*30,16,'#ffd9d6')
    g.save();g.translate(352,130);g.rotate(-.62)
    rect(-54,-104,108,208,'#17181d');rect(-47,-86,94,166,wash(g,-86,80,'#40a5d8','#7b3fa0','#e8785a'))
    g.restore()
  }else if(id==='price'){
    rect(0,0,w,h,wash(g,0,h,'#2f8f45','#176b39'))
    oval(138,130,104,74,'#7a4321');oval(138,122,90,60,'#a8622f')
    oval(378,126,112,92,sun);text('22',352,164,110,132,crimson);text('99',448,124,50,60,crimson)
  }else if(id==='novaposhta'){
    rect(0,0,w,h,'#c9252c');rect(0,184,w,72,paper)
    g.fillStyle=paper
    for(let i=0;i<4;i++){
      g.save();g.translate(76,90);g.rotate(i*Math.PI/2)
      g.beginPath();g.moveTo(0,-52);g.lineTo(26,-24);g.lineTo(9,-24);g.lineTo(9,-8);g.lineTo(-9,-8);g.lineTo(-9,-24);g.lineTo(-26,-24)
      g.closePath();g.fill();g.restore()
    }
    text('НОВА ПОШТА',318,108,55,350);text('Відділення №2',256,234,42,420,'#c9252c')
  }else if(id==='clinic'){
    rect(0,0,w,h,'#c4243d');text('ГІНЕКОЛОГІЯ',256,66,62,470)
    oval(136,152,76,62,'#8e1530');for(let i=0;i<3;i++)rect(88,124+i*24,96-i%2*24,11,paper)
    rect(238,92,246,106,paper);rect(262,112,196,16,navy);rect(262,142,150,30,crimson)
    rect(238,214,246,16,paper)
  }else if(id==='army'){
    rect(0,0,w,h,wash(g,0,h,'#6f8fc0','#c4cfdd','#7d8055'))
    for(let i=0;i<6;i++){
      const x=34+i*27
      oval(x,150-i%2*12,13,16,'#8d6a4e');rect(x-17,160-i%2*12,34,96,i%2?'#49543a':'#5b6547');rect(x-14,132-i%2*12,28,9,'#49543a')
    }
    text('Служба',352,74,56,270,navy);text('за контрактом',352,126,46,300,navy)
    rect(214,168,298,46,'#2c5fa8');rect(214,214,298,42,sun)
  }else if(id==='health'){
    rect(0,0,w,h,'#f8efe6')
    for(const x of [0,452]){
      rect(x,0,60,h,crimson)
      for(let j=0;j<8;j++)for(let i=0;i<3;i++)if((i+j)%2)rect(x+4+i*18,j*32+8,16,16,'#f8efe6')
    }
    oval(256,72,62,38,crimson);text('Центр',256,150,52,340,'#3b2b2b');text('здоров’я',256,204,56,360,'#3b2b2b')
  }else if(id==='border'){
    // Border guard recruitment: green sheet, sea and a watchtower in the oval.
    rect(0,0,w,h,'#1f7a52');oval(322,118,178,96,wash(g,22,214,'#dcebf2','#5b93b8'))
    for(const x of [262,306])rect(x,92,7,104,'#2d3b45')
    rect(248,56,74,40,'#2d3b45');rect(242,46,86,12,'#55636b');rect(256,64,58,16,'#a9c6d3')
    rect(346,158,116,12,'#e4e9e6');rect(384,136,38,22,'#c3ccc9')
    oval(462,150,24,28,'#c99b78');rect(430,176,70,80,'#3e5a3c');rect(438,116,48,18,'#2f6b45')
    oval(62,56,34,38,sun);oval(62,56,20,24,'#1f7a52')
    text('НА ВІЙСЬКОВУ',112,176,24,196);text('СЛУЖБУ',112,206,24,196)
  }else if(id==='swim'){
    rect(0,0,w,h,'#1c3a80');rect(338,0,174,h,'#e6eff5');rect(0,186,338,56,crimson)
    oval(168,56,144,36,'#c02a3a');text('SPORT LIFE',168,70,40,260)
    text('Плавай!',168,160,72,300);text('300 грн/міс',168,228,48,316)
    for(const [x,suit] of [[388,'#2f8bc4'],[462,'#29384f']] as const){
      oval(x,52,17,21,'#b98262');rect(x-25,78,50,104,'#c8926f');rect(x-25,146,50,38,suit)
    }
    rect(338,206,174,50,'#1c3a80');rect(354,222,142,16,paper)
  }else if(id==='football'){
    rect(0,0,w,h,wash(g,0,h,'#d8402b','#b32227'));rect(190,0,140,h,'#f1e7dd')
    for(const [x,color] of [[92,'#f08a28'],[420,'#22242b']] as const){
      oval(x,112,62,70,paper);oval(x,112,50,58,color);ring(x,112,27,paper,8)
    }
    oval(260,58,26,31,'#8c5f45');rect(214,92,92,104,'#ef7f22');for(let i=0;i<4;i++)rect(224+i*24,92,11,104,'#232126')
    rect(168,202,186,34,'#232126');rect(186,213,150,12,paper)
  }else if(id==='wine'){
    rect(0,0,w,h,'#bf2030')
    text('ВИНА',178,104,108,310);text('МИРА',178,196,108,310)
    rect(388,64,24,136,paper);rect(388,64,62,24,paper)
    g.fillStyle=paper;g.beginPath();g.moveTo(442,36);g.lineTo(496,76);g.lineTo(442,116);g.closePath();g.fill()
    rect(0,212,w,44,'#8e1523');text('ул. Новокузнецкая',256,244,30,420)
  }else if(id==='bill'){
    // The same black sheet stood on four boards. Its small type is not legible.
    rect(0,0,w,h,'#17161a');rect(22,16,468,34,paper)
    for(let i=0;i<4;i++)rect(28,68+i*24,170-i%2*34,12,i===2?'#d9334a':paper)
    rect(232,64,252,142,'#efe9e2')
    for(let i=0;i<5;i++)rect(246,76+i*26,224-i%3*36,13,i%2?'#d9334a':'#2a282c')
    rect(28,176,176,34,crimson);rect(28,222,456,16,'#c9c4bd')
  }else if(id==='meal'){
    rect(0,0,w,h,'#2a201f')
    for(const [x,color] of [[34,'#2d6fae'],[182,'#c4352c']] as const){
      rect(x,40,128,148,color);oval(x+64,92,48,34,'#e8b867');rect(x+16,132,96,34,'#f3e6c8')
    }
    oval(410,108,84,78,'#d8431f');text('25',410,144,104,140,sun)
    rect(0,212,w,44,'#171211');rect(96,226,320,14,'#d9cfc0')
  }else if(id==='tablet'){
    rect(0,0,w,h,'#eef0ee')
    g.save();g.translate(142,132);g.rotate(-.5)
    rect(-66,-92,132,184,'#22252a');rect(-55,-76,110,150,'#f8f9f8')
    for(let i=0;i<3;i++)rect(-38,-54+i*40,76-i*18,18,'#8d969c')
    g.restore()
    for(let i=0;i<4;i++)rect(300,58+i*32,176-i%3*34,14,i===3?crimson:'#4b5157')
    rect(0,226,w,30,'#cfd4d3')
  }else{
    // Unlet panels in the panoramas: bare white sheets with seams and stains.
    rect(0,0,w,h,'#e4e5e0')
    for(let i=1;i<4;i++)rect(i*128,0,2,h,'#c5c7c2')
    for(let i=0;i<9;i++)rect(23+i*57,(i*37)%90,3,60+(i*53)%110,'#cfcfc7')
  }
  finishPrint(g,w,h,cloth?'banner':'panel')
}
