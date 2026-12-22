import type {StopPrint} from './septemberStops.ts'

export function stopPrint(c:HTMLCanvasElement,id:StopPrint){
  c.width=id==='notices'?1024:512
  c.height=id==='notices'||id==='taxi'?512:id==='lotos'?328:id==='station'?96:72
  const g=c.getContext('2d')!
  const rect=(x:number,y:number,w:number,h:number,color:string)=>{
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  const text=(line:string,x:number,y:number,size:number,w:number,color='#20232a')=>{
    g.textAlign='center';g.font='bold '+size+'px Arial';g.fillStyle=color;g.fillText(line,x,y,w)
  }
  const white='#fffdf3'
  if(id==='station'){
    rect(0,0,512,96,'#5095be')
    text('зупинка громадського транспорту',256,28,25,460,white)
    text('АВТОВОКЗАЛ',256,82,56,480,white)
  }else if(id==='tea'){
    rect(0,0,512,72,'#f4d99f')
    rect(0,61,512,11,'#9c3231')
    // Only the letters visible on the box and the URL are unambiguous.
    g.beginPath();g.moveTo(140,46);g.bezierCurveTo(217,18,256,71,374,37)
    g.lineWidth=2;g.strokeStyle='#c08152';g.stroke()
    rect(144,0,218,24,'#ae3c37')
    text('ALOKOZAY',253,20,20,201,white)
    for(const x of [47,462]){
      g.save();g.translate(x,32);g.rotate(-.24)
      rect(-28,-24,56,49,'#94a857');rect(-28,-24,56,16,'#365431')
      text('ALOKOZAY',0,-12,10,53,white)
      rect(-21,1,42,16,'#e0c05e');g.restore()
    }
    text('www.alokozay.com.ua',255,70,11,181,white)
  }else if(id==='lotos'){
    rect(0,0,512,328,'#3cb696');rect(6,76,500,150,white)
    rect(6,230,500,92,'#c34082')
    for(const [i,color] of ['#3876b9','#15aeab','#cc377e'].entries()){
      g.beginPath();g.ellipse(52+i*32,156,25,51,i*.86-.86,0,Math.PI*2);g.fillStyle=color;g.fill()
    }
    text('ЛОТОС',315,162,75,298,'#259778')
    text('мережа магазинів',315,204,31,292,'#91877d')
    text('←  30 м',256,302,83,427,white)
  }else if(id==='taxi'){
    rect(0,0,512,512,'#f4de5b')
    g.beginPath();g.arc(256,233,205,0,Math.PI*2);g.lineWidth=13;g.stroke()
    text('TAXI',256,168,85,269);text('239',256,341,190,335)
  }else{
    // Handbills are overlapping sheets with tear-off strips. Omit contact details.
    rect(0,0,1024,512,'#87897e')
    const labels=['КРЕДИТЫ','КАРПАТЫ','КУПЛЮ','СДАМ','ВОЛОСЫ','КРЫМ','СУДАК','ГРУЗИЯ','РЕМОНТ']
    for(let i=0;i<104;i++){
      const x=(i*197)%1037-44,y=(i*83+i*i*13)%527-40
      g.save();g.translate(x,y);g.rotate((i%7-3)*.039)
      rect(2,3,107,86,'#585952');rect(0,0,107,86,i%5?'#e1dfd5':'#337eab')
      const ink=i%5?i%7?'#292929':'#a7332a':white
      text(labels[i%labels.length],53,23,21,101,ink)
      for(let j=0;j<6;j++)rect(7,30+j*5,91-j*i%19,2,ink)
      for(let j=0;j<10;j++)rect(6+j*10,65,1,21,'#737471')
      g.restore()
    }
    rect(344,268,336,244,'#babbba')
  }
}
