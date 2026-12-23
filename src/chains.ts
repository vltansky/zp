import {fishingPrint} from './anglerMural.ts'
import {shopPrints} from './shopPrints.ts'
import type {Building,Item} from './types.ts'

const profiles=[
  {id:'atb',names:['АТБ-Маркет','АТБ'],tags:['supermarket','convenience'],tone:0x204981,metal:0x23487b,ratio:1},
  {id:'apelmon',names:['Апельмон','Супермаркет «Апельмон»'],tags:['supermarket','convenience'],tone:0xf9f8ed,metal:0x762d24,ratio:4},
  {id:'eva',names:['EVA'],tags:['cosmetics','chemist','convenience'],tone:0xf77921,metal:0xf8f6eb,ratio:2},
  {id:'privat',names:['ПриватБанк'],tags:['bank'],tone:0xf8f8ed,metal:0x474948,ratio:5},
  {id:'leaf',names:['Подорожник'],tags:['pharmacy'],tone:0x0a976a,metal:0xf0f0eb,ratio:6},
  {id:'mavra',names:['Мавра Піца','Mavra Pizza'],tags:['restaurant','fast_food','cafe'],tone:0x89bb30,metal:0x302824,ratio:3},
  {id:'lviv',names:['Lviv Croissants'],tags:['bakery','cafe','fast_food'],tone:0x252735,metal:0x292930,ratio:4},
  {id:'kyivstar',names:['Київстар'],tags:['mobile_phone'],tone:0x0088cd,metal:0xefeeea,ratio:5.5},
  {id:'allo',names:['Алло'],tags:['mobile_phone'],tone:0xd41136,metal:0x292224,ratio:4.5},
  {id:'life',names:['lifecell'],tags:['mobile_phone'],tone:0xffdb63,metal:0xe6e6e3,ratio:4.2},
  {id:'vodafone',names:['Vodafone'],tags:['mobile_phone'],tone:0x504f53,metal:0x796456,ratio:4.6},
  {id:'dnipro',names:['Dnipro-M'],tags:['hardware','doityourself'],tone:0x26272a,metal:0x3d3b39,ratio:5.7},
  {id:'oschad',names:['Ощадбанк','Ощад Банк'],tags:['bank'],tone:0x393434,metal:0x453d33,ratio:4.3},
  {id:'ukrsib',names:['УкрСиббанк'],tags:['bank'],tone:0xefede6,metal:0x4c5049,ratio:4.6},
  {id:'pumb',names:['ПУМБ'],tags:['bank'],tone:0xe8e6df,metal:0xdddcd9,ratio:5.4},
  {id:'blago',names:['Благо'],tags:['pawnbroker'],tone:0xca1430,metal:0x393338,ratio:3.3},
  {id:'capital',names:['Капітал'],tags:['pawnbroker'],tone:0x655951,metal:0xd5b452,ratio:3.7},
  {id:'anc',names:['АНЦ','Аптека АНЦ'],tags:['pharmacy'],tone:0xeddfb7,metal:0x493c35,ratio:6.4},
  {id:'opt',names:['Аптека оптових цін'],tags:['pharmacy'],tone:0x249745,metal:0xf0f0ed,ratio:6},
  {id:'econom',names:['Економ Продукти'],tags:['supermarket','convenience','mall','yes'],tone:0xea531a,metal:0xf1efe8,ratio:4},
  {id:'gold',names:['Золотий Вік'],tags:['jewelry'],tone:0x493433,metal:0x593a36,ratio:5.6}
] as const
export type Chain=typeof profiles[number]
const normalize=(name:string)=>name.trim().replace(/\s+/g,' ').toLowerCase()
const byName=new Map<string,Chain>()
for(const chain of profiles)for(const name of chain.names)byName.set(normalize(name),chain)

// What trades behind the front: a shop point's tag, or the shop, amenity or
// hotel tagged on a building outline.
export const tenantTag=(source:Building|Item)=>'id' in source?source.shop??source.amenity??(source.tourism==='hotel'?'hotel':undefined):source.retail

export function chainFor(source:Building|Item){
  const tag=tenantTag(source)
  const chain=source.name&&byName.get(normalize(source.name))
  if(chain&&chain.tags.some(t=>t===tag))return chain
}

// Two padded cells per row immediately above the district plates. The same
// ordering drives painting and sampling, including the night-light UV offset.
// Keep two half rows for the window print, one for the small posters and
// two for the generic door and window prints.
export const chainRows=Math.ceil((profiles.length+5)/2)
export function cell(chain:Chain){
  const i=profiles.indexOf(chain)
  return {l:i%2*512+6,t:(Math.floor(i/2)-chainRows)*128+4}
}

// One extra half row holds six unlit prints. Reserve it explicitly so the
// next chain cannot overwrite posters or move them onto the street plates.
export const prints=['headset','phone','allo','pharmacy','pawn','star'] as const
export type Print=typeof prints[number]
export function printCell(id:Print){
  return {l:518+82*prints.indexOf(id),t:-124}
}

function windowPrints(c:CanvasRenderingContext2D,plates:number){
  const colors=['#ffa909','#ef5817','#e5e5df','#0071cd','#b41950','#078ccf']
  for(const [i,id] of prints.entries()){
    const {l,t}=printCell(id)
    c.save()
    c.translate(l,plates+t)
    const bg=c.createLinearGradient(0,115,76,16)
    bg.addColorStop(0,colors[i]);bg.addColorStop(1,id==='pawn'?'#58bdcb':id==='pharmacy'?'#25c3da':'#fff9df')
    c.fillStyle=bg;c.fillRect(0,0,76,120)
    c.fillStyle=colors[i];c.fillRect(0,0,76,9)
    c.shadowColor='#27223288';c.shadowBlur=4;c.shadowOffsetY=3
    c.save();c.translate(38,46);c.rotate(i%2?.28:-.31)
    if(id==='headset'){
      c.strokeStyle='#414145';c.lineWidth=6
      c.beginPath();c.arc(0,0,23,Math.PI,Math.PI*2);c.stroke()
      for(const s of [-1,1]){
        c.fillStyle='#29282a';c.beginPath();c.roundRect(s*22-7,-5,14,26,6);c.fill()
        c.fillStyle='#dedbdd';c.fillRect(s*25-2,-2,4,18)
      }
    }else if(id==='pharmacy'){
      c.fillStyle='#fff';c.fillRect(-8,-24,16,48);c.fillRect(-24,-8,48,16)
    }else if(id==='star'||id==='pawn'){
      for(const x of [-17,12]){
        c.fillStyle=id==='star'?'#ffda25':'#efba48'
        c.beginPath();c.arc(x,x/2,15,0,Math.PI*2);c.fill()
      }
    }else{
      c.fillStyle='#16151b';c.beginPath();c.roundRect(-17,-29,34,58,5);c.fill()
      const display=c.createLinearGradient(0,-15,0,27)
      display.addColorStop(0,'#99204f');display.addColorStop(.32,'#fa8a51')
      display.addColorStop(.35,'#494367');display.addColorStop(1,'#0d223b')
      c.fillStyle=display;c.fillRect(-15,-25,30,49)
      c.fillStyle='white';c.fillRect(-5,-27,10,1)
    }
    c.restore();c.shadowBlur=0;c.shadowOffsetY=0
    c.fillStyle='#fff4e5';c.fillRect(6,82,64,18)
    c.fillStyle=id==='allo'?'#cb132d':'#292832'
    c.font='italic bold 13px Arial'
    c.fillText(['АУДІО','ЦИТРУС','алло','АНЦ','БЛАГО','КИЇВСТАР'][i],38,92,59)
    c.fillStyle='white'
    for(const y of [105,109,113])c.fillRect(9,y,y===113?39:58,1)
    c.restore()
  }
}

export function* chainAtlas(c:CanvasRenderingContext2D,plates:number){
  windowPrints(c,plates)
  yield
  fishingPrint(c,plates)
  yield
  shopPrints(c,plates)
  for(const chain of profiles){
    yield
    const {l,t}=cell(chain)
    c.save()
    c.translate(l,plates+t)
    c.scale(500/(120*chain.ratio),1)
    const mid=60*chain.ratio
    if(chain.id==='anc'||chain.id==='capital'||chain.id==='oschad'||chain.id==='vodafone'){
      c.shadowColor='#21181599';c.shadowBlur=3;c.shadowOffsetX=2;c.shadowOffsetY=4
    }
    function label(text:string,x:number,y:number,size:number,width:number,color='white',font='bold',family='Arial'){
      c.fillStyle=color;c.font=font+' '+size+'px '+family
      c.textAlign='center';c.textBaseline='middle'
      c.fillText(text,x,y,width)
    }
    function oval(x:number,y:number,w:number,h:number,color:string,angle=0){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
    }
    function shape(path:string,color:string){
      c.fillStyle=color;c.fill(new Path2D(path))
    }
    function rect(x:number,y:number,w:number,h:number,r:number,color:string){
      c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
    }
    switch(chain.id){
      case 'kyivstar':
        for(let i=0;i<5;i++){
          c.save();c.translate(63,60);c.rotate(i*Math.PI*.4)
          oval(0,-26,10,24,'white');c.restore()
        }
        label('КИЇВСТАР',334,67,85,400)
        for(const x of [238,254,569,625])oval(x,x<300?16:60,x<300?6:24,x<300?6:28,'#ffcc23')
        break
      case 'allo':
        label('алло',161,58,119,289,'#650d24','italic 900')
        label('алло',157,53,119,289,'white','italic 900')
        label('allo.ua',434,80,50,187,'white','italic bold')
        break
      case 'life':
        oval(62,60,53,53,'#148acf')
        shape('M20 72Q39 46 85 14Q80 39 64 52Q80 52 102 41Q83 77 42 104Q43 79 63 64Z','#ffdb63')
        label('lifecell',308,63,106,348,'#148acf')
        break
      case 'vodafone':
        oval(60,60,53,53,'#f01439')
        shape('M75 16Q61 29 65 44C102 53 88 102 58 94C17 85 24 29 75 16','#fff')
        label('vodafone',332,62,96,422,'#fa1136')
        break
      case 'dnipro':
        label('ФІРМОВИЙ САЛОН',116,69,29,207,'#ededeb')
        label('DNIPRO-M',452,65,88,439,'#ff6021','italic 900')
        break
      case 'oschad':
        label('ОЩАДБАНК',mid,56,82,481,'#fffdf4','bold','Georgia')
        break
      case 'ukrsib':
        c.fillStyle='#008957';c.fillRect(6,6,108,108)
        for(const [x,y] of [[85,30],[53,47],[31,78],[75,90]]){
          c.save();c.translate(x,y)
          shape('M-15 -7L-3 -5L6 -15L5 -4L16 -3L4 3L1 14L-4 5L-15 10L-9 0Z','white')
          c.restore()
        }
        label('UKRSIBBANK',333,46,64,417,'#252933','900')
        label('BNP PARIBAS GROUP',290,92,26,330,'#185340')
        break
      case 'pumb':
        rect(7,7,226,105,46,'#ec142e')
        label('ПУМБ',120,64,65,205,'white','normal','Georgia')
        label('Перший Український',443,45,39,374,'#323133','normal','Georgia')
        label('Міжнародний Банк',443,87,38,357,'#323133','normal','Georgia')
        break
      case 'blago':
        rect(6,5,384,110,46,'white')
        rect(12,11,372,98,41,'#ad1131')
        label('БЛАГО',mid,66,82,322,'white','italic 900')
        break
      case 'capital':
        oval(60,60,54,54,'#f4eff0')
        label('К',60,63,77,83,'#ae1434','normal','Georgia')
        label('КАПІТАЛ',278,43,64,319,'white','bold','Georgia')
        label('ЛОМБАРД',285,94,36,240,'#ffefd6','normal','Georgia')
        break
      case 'anc':
        for(const x of [163,605])label('АПТЕКА',x,67,76,304,'#074da8','900')
        oval(mid,60,59,59,'#084fae')
        oval(mid,60,51,51,'#ffdf13')
        label('АНЦ',mid,63,56,111,'#084da4','900')
        break
      case 'opt':
        label('АПТЕКА ОПТОВИХ ЦІН',mid,69,64,688)
        shape('M208 6Q236 35 208 36Q181 34 208 6','#f93e43')
        break
      case 'econom':
        rect(4,4,472,112,30,'white');rect(10,10,460,100,26,'#00865e')
        label('Эконом',mid,57,96,437,'white','italic 900')
        label('МЕРЕЖА ПРОДУКТОВИХ МАГАЗИНІВ',278,96,14,317)
        break
      case 'gold':
        for(const x of [115,557]){
          label('Золотий',x,39,57,211,'#fff6ea','bold','Georgia')
          label('Вік',x,90,58,133,'#fff6ea','bold','Georgia')
        }
        label('ЮВЕЛІРНИЙ',mid,44,30,191,'#ffe8d9','normal','Georgia')
        label('ЗАВОД',mid,82,32,155,'#ffe8d9','normal','Georgia')
        break
      case 'atb':
        oval(60,60,57,57,'white')
        oval(60,60,53,53,'#204981')
        oval(60,60,57,26,'white',-.61)
        oval(60,60,52,19,'#204981',-.61)
        oval(60,60,54,19,'white',-.35)
        c.lineWidth=5;c.strokeStyle='white';c.font='italic 900 39px Arial';c.strokeText('АТБ',60,62,90)
        label('АТБ',60,62,39,90,'#e62830','italic 900')
        break
      case 'apelmon':
        label('апельм',173,67,97,307,'#fa5526')
        label('н',423,67,97,55,'#fa5526')
        oval(363,67,29,29,'#fa5526');oval(363,67,21,21,'white')
        for(let j=0;j<8;j++){
          c.save();c.translate(363,67);c.rotate(j*Math.PI/4)
          shape('M0 2L-6 17Q0 20 6 17Z','#fa7323');c.restore()
        }
        oval(381,24,16,6,'#77ad35',-.55)
        break
      case 'eva':
        shape('M4 76Q22 -2 124 12Q198 13 236 43Q199 114 108 109Q35 106 4 76','#fffef4')
        label('EVA',120,65,89,165,'#6aaf33','italic 900')
        break
      case 'privat':
        shape('M10 15H103V106H72Q72 48 10 48Z','#202324')
        shape('M18 23H95V98H80Q76 44 18 40Z','#82c342')
        label('Приват',248,68,86,268,'#6db432')
        label('Банк',492,68,86,202,'#272a28')
        break
      case 'leaf':
        label('АПТЕКА',135,65,65,256)
        oval(325,60,59,59,'white')
        shape('M315 14H332V57Q364 40 370 50Q366 108 315 104V60H282V43H315Z','#039e92')
        shape('M332 88Q332 66 354 63Q350 84 332 88','white')
        label('ПОДОРОЖНИК',552,65,62,327)
        break
      case 'mavra':
        label('MAVRA',mid+4,50,92,330,'#28241d','900')
        label('MAVRA',mid,45,92,330,'white','900')
        label('PIZZA',mid,98,35,148,'#20211b','900')
        break
      case 'lviv':
        c.strokeStyle='#f5eddf';c.lineWidth=3
        c.stroke(new Path2D('M8 57H165Q240 -43 315 57H472M191 48Q240 -22 289 48M221 19L231 45H249L259 19M205 32L214 47M275 32L266 47M8 112H472'))
        label('LVIV CROISSANTS',mid,84,52,464,'#fff8eb','normal')
    }
    c.restore()
  }
}
