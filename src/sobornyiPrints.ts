import {finishPrint,wash} from './printSurface.ts'
import {device} from './deviceProfile.ts'
import {carPrint} from './metalistivPrint.ts'
import {isPrint2016,print2016} from './sobornyiPrints2016.ts'
import {banners,lightboxes,type Design} from './sobornyiAds2015.ts'

// Local redraws. No dates, telephone numbers or film titles inferred from
// unreadable small print. Keep long lettering on a wide, shallow texture.
export function archivePrint(c:HTMLCanvasElement,id:Design){
  if(isPrint2016(id))return print2016(c,id)
  const span=banners.some(k=>k===id),vertical=lightboxes.some(k=>k===id)
  const detail=vertical||id==='redCar'||id==='silverCar'?2:1
  const w=span?1024:vertical?192:512,h=span?80:vertical?288:256
  const scale=Math.min(1,device.textureSize/Math.max(w*detail,h*detail))
  c.width=Math.max(1,Math.round(w*detail*scale))
  c.height=Math.max(1,Math.round(h*detail*scale))
  const g=c.getContext('2d')!
  g.scale(c.width/w,c.height/h)
  const paper='#fff9e9',navy='#18243c',red='#ae2b30',sun='#f7d555'
  function rect(x:number,y:number,w:number,h:number,color:string){
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  function oval(x:number,y:number,w:number,h:number,color:string|CanvasGradient,angle=0){
    g.beginPath();g.ellipse(x,y,w,h,angle,0,2*Math.PI);g.fillStyle=color;g.fill()
  }
  function text(line:string,x:number,y:number,size:number,width:number,color=navy){
    g.font='bold '+size+'px Arial';g.textAlign='center';g.fillStyle=color;g.fillText(line,x,y,width)
  }
  function shape(color:string|CanvasGradient,...points:number[]){
    g.beginPath()
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
    g.closePath();g.fillStyle=color;g.fill()
  }
  function figure(x:number,y:number,s:number,color:string){
    g.save();g.translate(x,y);g.scale(s,s)
    const ink='#2a2024'
    // Only light, silhouette and the suit lapels survive at street scale.
    // No attempt to identify the models in these adverts.
    shape(wash(g,35,122,color,'#201e2399'),-62,133,-56,57,-46,45,-16,31,15,31,48,46,61,128)
    shape(paper,-15,32,15,32,6,92)
    shape('#201f24',-4,42,6,42,3,49,9,78,5,92,-1,78,0,49)
    shape('#fff9e91c',-24,37,-32,52,-22,54,-28,59,-1,93)
    shape('#fff9e92b',24,37,32,52,22,54,28,59,10,93)
    oval(0,24,14,16,'#976149')
    oval(1,-4,24,32,ink)
    oval(-2,0,21,32,wash(g,-25,34,'#734434','#e8ad7f','#bd7c61','#75432e'))
    shape('#431c164c',3,-23,19,-11,16,18,3,29,-4,30,2,18,-4,9)
    oval(-2,-25,23,10,ink,-.17)
    oval(18,-14,5,16,ink,-.26)
    for(const u of [-11,6]){
      oval(u,-5,7,2,ink,u*.024)
      oval(u,-1,5,1.5,'#562b21')
    }
    shape('#643128',-3,1,-3,8,-8,9,-2,11)
    oval(-3,17,8,1.6,'#6f342b')
    g.restore()
  }
  if(span){
    rect(0,0,1024,80,sun)
    if(id==='comedy'){
      rect(824,0,200,80,'#122643')
      text('РЖЕВСЬКИЙ',102,60,39,183,'#674225')
      text('ВІДКРИТТЯ НОВОГО СЕЗОНУ',444,30,35,458)
      text('Дядя Жора Comedy.ua',444,70,44,462)
      text('11/09',749,68,72,142,red)
      text('Хортиця',925,55,36,176,paper)
    }else if(id==='school'){
      rect(0,0,1024,80,'#f4de95')
      text('ЕйДоСу 20 років!',423,64,68,742,red)
      text('приватна школа',875,33,29,200)
      text('ЕйДоС',876,70,37,198)
    }else if(id==='bmw'){
      rect(0,0,1024,80,'#eaf2fb')
      text('УВАГА! ЗНИЖЕНИЙ КУРС НА ВСІ АВТОМОБІЛІ BMW',461,55,48,905)
      oval(970,40,35,35,navy);oval(970,40,25,25,'#5999d6')
      for(const a of [0,Math.PI]){
        g.beginPath();g.moveTo(970,40);g.arc(970,40,25,a,a+Math.PI/2);g.fillStyle=paper;g.fill()
      }
    }else if(id==='gallery'){
      rect(0,0,1024,80,paper);rect(330,62,694,18,'#754661')
      text('GALLERY',164,62,63,310)
      text('ЛЮСТРИ • ДЕКОР • МЕБЛІ',677,48,45,670)
    }else if(id==='localBank'){
      rect(0,0,1024,80,'#f2f2f6')
      for(const y of [0,77])rect(0,y,1024,3,'#852448')
      rect(0,2,175,75,'#441933');oval(175,40,33,37,'#441933')
      text('БАНК',139,54,39,98,paper)
      text('СТАБІЛЬНИЙ БАНК УЛЮБЛЕНОГО МІСТА',589,54,45,736,'#311c2d')
      for(let j=0;j<9;j++)for(let i=0;i<7;i++)if((i+j)%4===0||(i-j)%4===0)
        shape('#1b4569',972+i*7,j*9,976+i*7,j*9+5,972+i*7,j*9+10,968+i*7,j*9+5)
    }else if(id==='varus'){
      const orange='#ec6f17'
      rect(0,0,1024,80,paper);rect(194,0,622,80,orange)
      text('7–23',97,61,61,164,orange);text('ЗАВІТАЙТЕ ДО',370,56,44,324,paper)
      oval(578,43,31,27,paper);shape(orange,545,8,571,22,578,40,584,24,611,8)
      text('VARUS',709,59,57,186,paper)
      for(let i=0;i<5;i++)rect(841+i*33,31,25,17,'#e4b083')
    }else if(id==='blue'){
      rect(0,0,1024,80,'#72b9d9')
      for(let i=0;i<13;i++)oval(i*84,67,91,24+i%4*9,'#e3f0ef')
      text('ШУКАЙ СЕБЕ НА ХМАРАХ',432,58,57,831)
      rect(870,0,154,80,'#4282ac')
    }else if(id==='gold'){
      rect(0,0,1024,80,'#d69237');oval(459,37,393,34,'#f8d679')
      // Original frame 200 resolves the black cat, not a human portrait.
      text('Майстер, Маргарита',384,64,55,592,'#fff4dd')
      text('Майстер, Маргарита',384,62,54,588,'#38243a')
      const fur='#271c27'
      oval(770,50,45,31,fur);oval(770,29,32,24,fur)
      for(const side of [-1,1]){
        shape(fur,770+side*32,2,770+side*29,29,770+side*10,17)
        oval(770+side*14,27,5,3,sun)
        oval(770+side*14,27,1.2,3,fur)
      }
      oval(717,58,11,25,fur,-.74);oval(770,38,4,2,paper)
    }else{
      rect(0,0,1024,80,id==='red'?red:paper)
      for(let i=0;i<8;i++)rect(33+i*120,30,103,21,id==='red'?paper:navy)
    }
  }else if(vertical){
    if(id==='lease'){
      const blue='#194885'
      rect(0,0,192,288,'#edeff2')
      text('МІСЦЕ',82,102,36,136,blue)
      rect(11,116,170,77,blue)
      text('ДЛЯ',55,147,28,78,paper);text('РЕКЛАМИ',95,181,31,150,paper)
    }else if(id==='rose'){
      const glow=g.createRadialGradient(132,91,1,132,96,141)
      glow?.addColorStop(0,'#ecce8b');glow?.addColorStop(1,'#231e21')
      g.fillStyle=glow;g.fillRect(0,0,192,288)
      figure(145,66,.64,'#543733');figure(63,93,1.37,'#323036')
      g.fillStyle=wash(g,152,241,'#2b252500','#1f1c1c');g.fillRect(0,152,192,136)
      for(let i=0;i<16;i++){
        const a=i*2.4,r=26-i*1.6
        oval(133+Math.cos(a)*r,185+Math.sin(a)*r*.76,r*.55+4,7,wash(g,175,200,'#c58863','#712220','#471313'),a+1.2)
      }
    }else if(id==='portrait'){
      rect(0,0,192,288,'#b0c9dd');figure(92,101,1.26,navy);rect(0,192,192,78,paper)
      rect(16,213,162,13,navy);rect(41,238,110,8,red)
    }else if(id==='osbb'){
      rect(0,0,192,288,'#56863d');text('ОСББ',96,46,47,177,paper)
      rect(0,59,192,175,'#9ccce1');oval(63,205,91,74,'#559868')
      rect(61,131,84,82,paper);shape('#495868',44,135,102,85,161,135)
    }else if(id==='flights'){
      // Mylenko 68 and 200, original-size frames. The small fare line
      // at the bottom cannot be read reliably.
      g.fillStyle=wash(g,0,288,'#14548b','#56a7d4','#d2e6ec','#5a96be')
      g.fillRect(0,0,192,288)
      for(let i=0;i<15;i++)oval((i*43)%202,181+(i*61)%97,37,16,'#ffffff35')
      g.save();g.translate(105,66);g.rotate(-.36)
      shape('#17477a',-68,1,-76,-33,-65,-33,-42,-3,23,-4,51,8,-46,11)
      shape('#d7e9ef',-15,-2,-52,-34,-38,-34,16,0)
      oval(0,1,69,8,'#f5f6ec')
      shape('#456185',44,-5,57,-4,62,-1,44,-1)
      for(let i=-10;i<=8;i++)oval(i*5,0,1.4,1.2,'#35516a')
      shape('#b2c7d0',-8,4,28,4,-44,28,-57,27)
      oval(3,11,10,5,'#24374a');g.restore()
      // The third name on the photograph is left out: docs/no-russian-content.md.
      for(const [i,line] of ['Київ','Ужгород'].entries()){
        text(line,97,158+i*52,45,174,'#25567e')
        text(line,95,156+i*52,45,174,'#ffe545')
      }
      rect(0,260,192,28,'#246999')
    }else if(id==='independence'){
      // Frame 172. The pedestrian covers the right edge of the greeting.
      g.fillStyle=wash(g,0,288,'#132d68','#5078bb','#e6ad3d','#f8d359')
      g.fillRect(0,0,192,288)
      for(const [i,line] of ['З ДНЕМ','НЕЗАЛЕЖНОСТІ','УКРАЇНИ!'].entries())
        text(line,96,34+33*i,26,173,paper)
      shape(sun,55,114,137,114,137,191,96,213,55,191)
      shape('#164482',59,118,133,118,133,188,96,209,59,188)
      g.strokeStyle=sun;g.lineWidth=4
      for(const side of [-1,1]){
        g.save();g.translate(96,126);g.scale(side,1)
        g.beginPath();g.moveTo(0,0);g.lineTo(0,70);g.lineTo(13,55)
        g.lineTo(18,24);g.lineTo(26,10);g.lineTo(26,55);g.lineTo(0,55)
        g.lineTo(10,43);g.lineTo(0,30);g.stroke();g.restore()
        for(let i=0;i<9;i++){
          oval(96+side*(14+i*5),222-i*i*.69,12,5,'#327349',side*(1-i*.24))
          oval(96+side*(4+i*3),222-i%3*6,5,5,i%2?'#a72021':'#d43521')
        }
      }
    }else{
      rect(0,0,192,288,'#0d345b')
      for(let i=0;i<3;i++)rect(19,106+i*36,147-i*11,18,paper)
      rect(0,241,192,47,navy)
    }
  }else if(id==='redCar'||id==='silverCar'){
    carPrint(g,id==='redCar')
  }else if(id==='time'){
    // Static capture of frame 19, not tied to the simulation clock.
    rect(0,0,512,256,'#171317')
    text('12.10',256,207,215,460,'#ef4a46')
  }else if(id==='tower'){
    rect(0,0,512,256,'#b8bdc0')
    oval(256,109,145,78,wash(g,41,180,'#355476',navy))
    for(let i=0;i<4;i++){
      g.beginPath()
      g.ellipse(236-i*22,91-i*11,131-i*19,49-i*6,-.27,.1,Math.PI)
      g.lineWidth=7;g.strokeStyle='#bfc4c6';g.stroke()
    }
  }else if(id==='clock'){
    rect(0,0,512,256,'#203758')
    g.save();g.scale(1,2.4);text('«УКРАВТО»',256,87,84,503,paper);g.restore()
  }else if(id==='choice'){
    rect(0,0,512,256,'#e6ecf0');rect(0,59,244,197,'#23222a');rect(0,71,112,39,red)
    // A pro-Russian party's election sheet stood here. Only its colour fields
    // are kept, without the slogan: docs/no-russian-content.md.
    rect(24,20,340,20,navy)
    for(let i=0;i<3;i++){rect(24,142+i*30,176-i*34,14,paper);rect(272,90+i*30,196-i*38,14,'#25539a')}
    rect(265,186,247,70,'#27579c')
  }else if(id==='tripway'){
    rect(0,0,512,256,'#deeff7');text('tripway',112,66,54,196);text('.com',251,66,36,79,'#da9844')
    text('Купили авіаквитки',161,121,29,302);text('Заощадили 800 грн',161,169,29,302,red)
    figure(414,84,1.37,'#ad7150')
  }else if(id==='hotel'){
    rect(0,0,512,256,paper)
    rect(0,0,189,256,'#acc4c8')
    for(let i=0;i<6;i++){
      rect(9+i*31,73,24,119,'#e3e9df')
      for(let j=0;j<4;j++)rect(13+i*31,84+j*27,16,14,'#495b68')
    }
    shape('#404d5c',0,77,94,23,190,77)
    for(let i=0;i<47;i++)oval(i*41%191,183+i*17%68,16,9,i%2?'#3b6850':'#627c6b')
    text('Hotel',338,72,34,154)
    g.fillStyle='#71394b';g.fillRect(232,116,213,11)
    for(let i=0;i<3;i++)rect(227,182+16*i,231-i*20,5,'#755e66')
  }else if(id==='candidate'){
    rect(0,0,512,256,'#ccdfef');figure(111,85,1.88,'#323c51')
    for(let i=0;i<3;i++)rect(238,55+i*42,228-i*31,23,'#355084')
    rect(221,205,271,11,red)
  }else if(id==='concert'){
    rect(0,0,512,256,'#be2830')
    for(let i=0;i<5;i++)figure(246+i*49,55+12*(i%2),.99,'#28232c')
    text('ДЕНЬ',108,137,54,191,paper);text('С.К.А.Й.',341,226,68,252,paper)
    for(let i=0;i<3;i++)rect(22,163+i*17,159-i*18,7,paper)
  }else if(id==='basket'){
    rect(0,0,512,256,'#f7f3ea')
    figure(393,65,1.47,'#2a457a')
    oval(287,97,50,50,'#bf6333')
    rect(237,94,100,4,'#5c3425');rect(285,47,4,99,'#5c3425')
    rect(0,197,512,59,'#1a3687')
    text('БУРЯК',368,245,49,244,paper)
  }else if(id==='fashion'){
    rect(0,0,512,256,paper);figure(53,63,1.45,'#caa276');figure(447,53,1.52,red)
    text('НОВІ',248,83,49,210);rect(115,145,282,42,'#348db2')
    text('ТОРГОВИЙ ЦЕНТР',255,175,26,263,paper);text('УКРАЇНА',254,236,42,231,'#bd852e')
  }else if(id==='suit'||id==='athlete'){
    rect(0,0,512,256,id==='suit'?'#251d1d':'#283923')
    figure(355,92,1.38,id==='suit'?navy:'#6a9ac8')
    for(let i=0;i<3;i++)rect(30,99+i*24,153-i*16,10,'#d4c484')
  }else{
    const tone:Partial<Record<Design,string>>={crimson:'#932a37',family:'#cf4b49',sky:'#b1d4e0',yellow:'#e9d54e',cream:'#ffefdb',pink:'#cc4980',yellowBlue:'#18519c'}
    rect(0,0,512,256,tone[id]??paper)
    const ink=id==='cream'||id==='yellow'||id==='sky'?navy:paper
    if(id==='family'||id==='yellowBlue')figure(372,83,1.3,'#ebc384')
    for(let i=0;i<3;i++)rect(36,64+41*i,249-29*i,23,ink)
    rect(0,221,512,35,id==='yellowBlue'?sun:'#5b657a')
  }
  finishPrint(g,w,h,span?'banner':vertical?'glass':'panel')
}
