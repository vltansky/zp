import {banners,lightboxes,type Design} from './sobornyiAds2015.ts'

// Local redraws. No dates, telephone numbers or film titles inferred from
// unreadable small print. Keep long lettering on a wide, shallow texture.
export function archivePrint(c:HTMLCanvasElement,id:Design){
  const span=banners.some(k=>k===id),vertical=lightboxes.some(k=>k===id)
  c.width=span?1024:vertical?192:512
  c.height=span?80:vertical?288:256
  const g=c.getContext('2d')!
  const paper='#fff9e9',navy='#18243c',red='#ae2b30',sun='#f7d555'
  function rect(x:number,y:number,w:number,h:number,color:string){
    g.fillStyle=color;g.fillRect(x,y,w,h)
  }
  function oval(x:number,y:number,w:number,h:number,color:string,angle=0){
    g.beginPath();g.ellipse(x,y,w,h,angle,0,2*Math.PI);g.fillStyle=color;g.fill()
  }
  function text(line:string,x:number,y:number,size:number,width:number,color=navy){
    g.font='bold '+size+'px Arial';g.textAlign='center';g.fillStyle=color;g.fillText(line,x,y,width)
  }
  function shape(color:string,...points:number[]){
    g.beginPath()
    for(let i=0;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
    g.closePath();g.fillStyle=color;g.fill()
  }
  function figure(x:number,y:number,s:number,color:string){
    oval(x,y+82*s,54*s,70*s,color)
    oval(x,y,26*s,35*s,'#cc9871')
    oval(x,y-22*s,27*s,15*s,'#533c33',-.2)
    shape(paper,x-17*s,y+32*s,x+17*s,y+32*s,x,y+86*s)
  }
  if(span){
    rect(0,0,1024,80,sun)
    if(id==='comedy'){
      rect(824,0,200,80,'#122643')
      text('РЖЕВСКИЙ',102,60,39,183,'#674225')
      text('ОТКРЫТИЕ НОВОГО СЕЗОНА',444,30,35,458)
      text('Дядя Жора Comedy.ua',444,70,44,462)
      text('11/09',749,68,72,142,red)
      text('Хортиця',925,55,36,176,paper)
    }else if(id==='school'){
      rect(0,0,1024,80,'#f4de95')
      text('ЭйДоСу 20 лет!',423,64,68,742,red)
      text('частная школа',875,33,29,200)
      text('ЭйДоС',876,70,37,198)
    }else if(id==='bmw'){
      rect(0,0,1024,80,'#eaf2fb')
      text('УВАГА! ЗНИЖЕНИЙ КУРС НА ВСІ АВТОМОБІЛІ BMW',461,55,48,905)
      oval(970,40,37,37,navy);oval(970,40,26,26,'#5999d6')
      rect(944,14,26,26,paper);rect(970,40,26,26,paper)
    }else if(id==='gallery'){
      rect(0,0,1024,80,paper);rect(330,62,694,18,'#754661')
      text('GALLERY',164,62,63,310)
      text('ЛЮСТРЫ • ДЕКОР • МЕБЕЛЬ',677,48,45,670)
    }else if(id==='blue'){
      rect(0,0,1024,80,'#72b9d9');text('ИЩИ СЕБЯ НА ОБЛОЖКАХ',432,58,57,831)
      rect(870,0,154,80,'#4282ac')
    }else if(id==='gold'){
      rect(0,0,1024,80,'#d69237');oval(459,37,393,34,'#f8d679')
      text('Майстер',383,61,58,430,'#794426')
      figure(746,22,.59,navy);rect(837,22,157,14,red);rect(838,44,133,9,red)
    }else{
      rect(0,0,1024,80,id==='red'?red:paper)
      for(let i=0;i<8;i++)rect(33+i*120,30,103,21,id==='red'?paper:navy)
    }
  }else if(vertical){
    if(id==='rose'){
      rect(0,0,192,288,'#382829');oval(139,95,62,96,'#85603b')
      figure(143,71,.53,'#5c3633');figure(68,97,1.22,'#28242b')
      oval(144,210,36,31,'#993538')
    }else if(id==='portrait'){
      rect(0,0,192,288,'#b0c9dd');figure(92,101,1.26,navy);rect(0,192,192,78,paper)
      rect(16,213,162,13,navy);rect(41,238,110,8,red)
    }else if(id==='osbb'){
      rect(0,0,192,288,'#56863d');text('ОСББ',96,46,47,177,paper)
      rect(0,59,192,175,'#9ccce1');oval(63,205,91,74,'#559868')
      rect(61,131,84,82,paper);shape('#495868',44,135,102,85,161,135)
    }else{
      rect(0,0,192,288,id==='coast'?'#554b91':'#297aab')
      oval(134,79,50,50,'#91cad5');oval(18,83,59,80,'#5096bf')
      if(id==='coast'){rect(0,139,192,149,'#e79542');oval(105,152,55,69,sun)}
      if(id==='night')rect(0,0,192,288,'#0d345b')
      for(let i=0;i<3;i++)rect(19,106+i*36,147-i*11,18,id==='summer'?sun:paper)
      rect(0,241,192,47,navy)
    }
  }else if(id==='redCar'||id==='silverCar'){
    const body=id==='redCar'?'#ca3725':'#bfc3bc'
    rect(0,0,512,256,'#243045')
    for(let i=0;i<6;i++)rect(0,15+i*33,512,6,'#38465a')
    text('АВТОМОБІЛІ',128,43,36,237,paper);text('ДЛЯ ЖИТТЯ',119,76,26,216,paper)
    oval(292,207,197,28,'#131924')
    shape(body,94,194,106,148,211,111,282,55,390,55,445,100,467,177,394,204,142,213)
    shape('#293540',217,118,289,66,349,66,320,116)
    shape('#374252',332,116,360,66,390,67,428,104)
    shape('#fc8767',116,151,210,118,311,121,244,150)
    rect(105,171,110,21,'#181d22');rect(136,181,51,13,paper)
    oval(240,156,27,9,paper,-.2);oval(126,159,17,6,paper)
    for(const [x,y] of [[304,192],[420,174]]){
      oval(x,y,27,35,'#131522');oval(x,y,17,23,'#b7c3c9');oval(x,y,9,14,'#52606b')
    }
  }else if(id==='tower'||id==='clock'){
    rect(0,0,512,256,id==='tower'?'#b8bdc0':navy)
    if(id==='tower'){
      oval(256,126,136,113,navy)
      for(let i=0;i<3;i++)oval(250-i*23,126-i*21,114-i*13,14,'#96acbe',-.54)
    }else text('УКРАВТО',256,177,116,473,paper)
  }else if(id==='choice'){
    rect(0,0,512,256,'#e6ecf0');rect(0,59,244,197,'#23222a');rect(0,71,112,39,red)
    text('ЧТО ТЫ ВЫБИРАЕШЬ?',256,44,41,491)
    text('ВЛАСТЬ',57,99,24,98,paper);text('КРИЗИС',122,175,40,216,paper)
    text('СТАБИЛЬНОСТЬ',379,162,28,238,'#25539a')
    rect(265,186,247,70,'#27579c');text('ОППОЗИЦИОННЫЙ БЛОК',388,230,23,227,paper)
  }else if(id==='tripway'){
    rect(0,0,512,256,'#deeff7');text('tripway',112,66,54,196);text('.com',251,66,36,79,'#da9844')
    text('Купили Авиабилеты',161,121,29,302);text('Сэкономили 800 грн',161,169,29,302,red)
    figure(414,84,1.37,'#ad7150')
  }else if(id==='fashion'){
    rect(0,0,512,256,paper);figure(53,63,1.45,'#caa276');figure(447,53,1.52,red)
    text('НОВЫЕ',248,83,49,210);rect(115,145,282,42,'#348db2')
    text('ТОРГОВЫЙ ЦЕНТР',255,175,26,263,paper);text('УКРАИНА',254,236,42,231,'#bd852e')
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
}
