import {finishPrint,wash} from './printSurface.ts'
import {device} from './deviceProfile.ts'
import type {StopPrint} from './septemberStops.ts'

export function stopPrint(c:HTMLCanvasElement,id:StopPrint){
  const w=id==='notices'?1024:512
  const h=id==='notices'||id==='taxi'?512:id==='lotos'?328:id==='station'?96:72
  const scale=Math.min(1,device.textureSize/Math.max(w,h))
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  const g=c.getContext('2d')!
  if(scale<1)g.scale(c.width/w,c.height/h)
  const rect=(x:number,y:number,w:number,h:number,color:string|CanvasGradient)=>{
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  const text=(line:string,x:number,y:number,size:number,w:number,color='#20232a')=>{
    g.textAlign='center';g.font='bold '+size+'px Arial';g.fillStyle=color;g.fillText(line,x,y,w)
  }
  const white='#fffdf3'
  if(id==='station'){
    const blue=g.createLinearGradient(0,0,512,0)
    blue?.addColorStop(0,'#1870ae');blue?.addColorStop(1,'#97bdd1')
    rect(0,0,512,96,blue)
    text('зупинка громадського транспорту',256,28,25,460,white)
    text('АВТОВОКЗАЛ',256,82,56,480,white)
  }else if(id==='tea'){
    rect(0,0,512,72,wash(g,0,62,'#d7a880','#fff3bb','#f6d583','#fffad7'))
    rect(0,60,512,12,wash(g,60,72,'#711e20','#c3473e','#7f2221'))
    // Place the brand and the cartons on the part of the curved
    // canopy visible from below. The cursive line is indistinct.
    rect(161,27,190,15,'#ad3937')
    text('ALOKOZAY',256,40,15,174,white)
    for(const x of [63,458]){
      g.save();g.translate(x,43);g.scale(1,.56);g.rotate(-.24)
      rect(-25,-21,66,49,'#4b182343')
      rect(3,-19,34,36,wash(g,-19,17,'#8c2621','#da8e58'))
      rect(-31,-24,56,49,wash(g,-24,25,'#738e35','#e7de88','#73aa47'))
      rect(-31,-24,56,12,'#435d28');rect(-31,-24,7,49,'#15281c6b')
      text('ALOKOZAY',0,-14,10,44,white)
      g.beginPath();g.ellipse(3,6,16,10,0,0,Math.PI*2);g.fillStyle=white;g.fill()
      g.beginPath();g.ellipse(3,3,13,6,0,0,Math.PI*2);g.fillStyle='#754020';g.fill()
      g.restore()
    }
    text('www.alokozay.com.ua',255,69,9,181,white)
  }else if(id==='lotos'){
    rect(0,0,512,328,wash(g,0,328,'#38b8a0','#2a9687'))
    rect(18,98,476,130,white)
    rect(18,228,476,78,'#c34082')
    g.strokeStyle=white;g.lineWidth=5;g.strokeRect(18,20,476,286)
    g.lineWidth=2;g.strokeStyle='#ffffff65'
    for(const [x,y] of [[63,67],[422,70],[54,283],[463,276]]){
      for(let r=7;r<31;r+=7){
        g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()
      }
    }
    for(const [i,color] of ['#3876b9','#15aeab','#cc377e'].entries()){
      g.beginPath();g.ellipse(52+i*32,156,24,44,.91-i*.91,0,Math.PI*2);g.fillStyle=color;g.fill()
    }
    text('ЛОТОС',315,162,75,298,'#259778')
    text('мережа магазинів',315,204,31,292,'#91877d')
    g.fillStyle=white
    g.beginPath();g.moveTo(83,267);g.lineTo(163,240);g.lineTo(145,262)
    g.lineTo(258,262);g.lineTo(258,273);g.lineTo(145,273);g.lineTo(163,294);g.fill()
    text('30 м',351,292,67,165,white)
  }else if(id==='taxi'){
    rect(0,0,512,512,'#f4de5b')
    g.beginPath();g.arc(256,233,205,0,Math.PI*2);g.lineWidth=13;g.stroke()
    text('TAXI',282,156,65,182);text('239',256,319,186,315)
    for(let i=0;i<6;i++)rect(145+i*16,107+i%2*18,17,18,'#252525')
    rect(46,431,420,6,'#635825')
  }else{
    // Handbills are overlapping sheets with tear-off strips. Omit contact details.
    rect(0,0,1024,512,'#87897e')
    const labels=['КРЕДИТИ','КАРПАТИ','КУПЛЮ','ЗДАМ','ВОЛОССЯ','МОРЕ','БЕРДЯНСЬК','ГРУЗІЯ','РЕМОНТ']
    // Fragments under the newer rows of handbills. Keep the middle
    // lower bay covered as in the photograph, including its dark fasteners.
    for(let i=0;i<430;i++){
      const x=i*359%1053-22,y=i*71%536-15
      rect(x,y,26+i%57,24+i%64,['#e1e1d5','#b0b0a3','#878575','#c3baa1'][i%4])
      for(let k=0;k<7;k++)rect(x+4,y+6+k*3,16+(i+k)%18,1.5,'#57595796')
    }
    for(let i=0;i<111;i++){
      const x=(i*197)%1037-44,y=(i*83+i*i*13)%527-40
      g.save();g.translate(x,y);g.rotate((i%7-3)*.039)
      g.scale(.73+(i%4)*.11,.72+(i*7%5)*.12)
      const paper=i%6?i%13?i%11?'#edede6':'#cd5047':'#f3cb56':'#2586b6'
      const ink=i%6&&i%11?i%7?'#212530':'#a7332a':white
      rect(2,4,107,63,'#22231864');rect(0,0,107,63,paper)
      text(labels[i%labels.length],53,23,21,101,ink)
      for(let j=0;j<6;j++){
        const width=74+(j*i)%26
        rect(53-width/2,30+j*5,width,2,ink)
      }
      for(let j=0;j<10;j++){
        const h=(i+7*j)%13<2?3:21
        rect(4+j*10,63,10,h+4,'#22231866')
        rect(3+j*10,63,10,h,wash(g,63,84,paper,'#26272227',paper))
        if(h>3)rect(6+j*10,66,2,15,'#3f434762')
      }
      g.restore()
    }
    rect(344,268,336,244,wash(g,268,512,'#969894','#deddd5','#b8bbbe'))
    for(const x of [356,509,661])for(const y of [278,498])rect(x,y,5,5,'#464037')
  }
  finishPrint(g,w,h,id==='tea'?'banner':id==='notices'?'sheet':'panel')
}
