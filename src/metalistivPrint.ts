import {wash} from './printSurface.ts'

// Mylenko 17 and 19, red and silver sides of the same display. The
// silhouettes and lighting are reconstructed. Keep plate and footer blank.
export function carPrint(g:CanvasRenderingContext2D,red:boolean){
  const line=(fill:string|CanvasGradient,...points:number[])=>{
    g.beginPath()
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
    g.closePath();g.fillStyle=fill;g.fill()
  }
  function oval(x:number,y:number,w:number,h:number,fill:string|CanvasGradient,angle=0){
    g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fillStyle=fill;g.fill()
  }
  g.fillStyle=wash(g,0,256,'#101729','#2d3744','#252429','#a4a09b','#666661')
  g.fillRect(0,0,512,256)
  for(let i=0;i<5;i++){
    g.fillStyle=wash(g,31+i*30,49+i*30,'#aed7ed00','#87bcdd5f','#a1bcd700')
    g.fillRect(0,31+i*30,512,18)
  }
  g.fillStyle='#faf8ed';g.textAlign='left';g.font='bold 34px Arial'
  g.fillText('АВТОМОБІЛІ',14,44,188);g.fillText('ДЛЯ ЖИТТЯ',14,80,174)
  g.fillStyle='#edece1';g.fillRect(282,208,230,48)
  oval(245,198,208,28,'#10101842',-.08)
  oval(258,191,177,25,'#161620a8',-.1)
  const dark=red?'#541815':'#303340',ink='#151822',glint='#fffdf1'
  const paint=red?['#fff4de','#de7d65','#a3271e','#ee4030','#760f0c']:['#fcf9e8','#cdccc2','#767c82','#c1c6cd','#58585a']
  const glass=wash(g,51,114,'#cddfed','#8898aa','#364552','#1d2430')
  function wheel(x:number,y:number,r:number){
    g.save();g.translate(x,y);g.scale(r*.76,r)
    oval(-.25,0,1,1,ink)
    oval(0,0,.93,1,wash(g,-1,1,'#131219','#404249','#0a0c13'))
    oval(0,0,.67,.74,wash(g,-1,1,'#fffde9','#838995','#dbdee2'))
    oval(0,0,.55,.61,'#333943')
    for(let i=0;i<9;i++){
      g.rotate(2*Math.PI/9)
      line(i%2?'#f6f6e8':'#a9b5bf',-.11,-.61,.1,-.61,.04,0,-.08,0)
    }
    oval(0,0,.21,.21,'#787c83');oval(0,0,.13,.13,'#d2d2ce')
    g.restore()
  }
  line(ink,85,171,300,128,436,142,418,164,284,202,116,209)
  wheel(117,184,24);wheel(416,156,29);wheel(266,191,36)
  // Contour includes both wheel wells to let the rear arch cover the tyre.
  g.beginPath();g.moveTo(77,191)
  g.bezierCurveTo(70,136,91,128,198,103)
  g.bezierCurveTo(246,48,259,40,330,38)
  g.bezierCurveTo(394,37,414,70,441,86)
  g.bezierCurveTo(449,100,454,137,440,149)
  g.bezierCurveTo(439,106,393,108,390,165)
  g.lineTo(300,191);g.bezierCurveTo(300,134,235,137,234,200)
  g.bezierCurveTo(184,207,117,206,77,191)
  g.fillStyle=wash(g,39,209,...paint);g.fill()
  line(glass,204,103,235,71,269,52,304,47,353,48,328,61,287,109)
  line(glass,299,109,324,76,354,50,373,52,394,64,421,87)
  line('#d2e6ea75',207,102,266,55,289,51,242,103)
  line('#d2e6ea75',327,96,359,51,376,54,395,67)
  line(ink,353,99,369,52,374,53,363,97)
  line(dark,304,108,423,85,427,89,307,115)
  line(wash(g,101,147,paint[1],paint[2]),83,141,119,124,201,103,285,112,214,144,153,151)
  line('#fffaf969',91,136,201,104,247,109,157,119)
  line('#fee4d698',216,141,293,116,428,92,390,102)
  line(dark,299,184,391,158,388,166,299,193)
  line('#ffffff9b',300,182,391,157,300,185)
  for(const [x,y,l] of [[303,115,45],[360,104,55],[400,98,26]]){
    line('#180b0a82',x,y,x+2,y,x+1,y+l)
    if(x>320)oval(x-10,y+9,6,1.8,glint,-.2)
  }
  oval(311,104,13,7,wash(g,97,110,paint[1],paint[2],ink))
  line(ink,90,144,161,148,155,161,101,158)
  line('#949595',89,144,159,147,154,150,92,147)
  line(ink,102,169,163,172,176,187,99,185)
  for(const i of [0,4,8])line('#72787d',107,173+i,161,175+i,160,176+i,106,174+i)
  line('#fefce9',111,162,152,164,152,175,111,173)
  line('#232434',162,148,224,128,216,147,197,155,164,157)
  line(wash(g,130,155,'#78888c','#fffefa','#9caaaf'),164,149,221,130,212,146,194,153,165,155)
  oval(187,147,7,5,glint);oval(206,140,4,4,glint)
  oval(88,141,7,5,'#dee7e6',.57);oval(206,178,10,8,dark);oval(206,178,6,5,'#dfe1db')
  line('#fff9d78c',82,192,145,198,227,195,164,201)
}
