import type {Face} from './masonry.ts'
import {fishingPrint} from './anglerMural.ts'
import {shopPrints} from './shopPrints.ts'
import type {Building,Item} from './types.ts'

const profiles=[
  {id:'atb',names:['АТБ-Маркет','АТБ'],tags:['supermarket','convenience'],tone:0x204981,metal:0x23487b,ratio:1},
  {id:'apelmon',names:['Апельмон','Супермаркет «Апельмон»'],tags:['supermarket','convenience'],tone:0xf9f8ed,metal:0x762d24,ratio:4.24},
  {id:'eva',names:['EVA'],tags:['cosmetics','chemist','convenience'],tone:0xf77921,metal:0xf8f6eb,ratio:2.35},
  {id:'privat',names:['ПриватБанк'],tags:['bank'],tone:0xf8f8ed,metal:0x474948,ratio:5.93},
  {id:'leaf',names:['Подорожник'],tags:['pharmacy'],tone:0x0a976a,metal:0xf0f0eb,ratio:6},
  {id:'mavra',names:['Мавра Піца','Mavra Pizza'],tags:['restaurant','fast_food','cafe'],tone:0x89bb30,metal:0x302824,ratio:2.72},
  {id:'lviv',names:['Lviv Croissants'],tags:['bakery','cafe','fast_food'],tone:0x252735,metal:0x292930,ratio:2.56},
  {id:'kyivstar',names:['Київстар'],tags:['mobile_phone'],tone:0x0088cd,metal:0xefeeea,ratio:4.06},
  {id:'allo',names:['Алло'],tags:['mobile_phone'],tone:0xd41136,metal:0x292224,ratio:4.27},
  {id:'life',names:['lifecell'],tags:['mobile_phone'],tone:0xffdb63,metal:0xe6e6e3,ratio:3.56},
  {id:'vodafone',names:['Vodafone'],tags:['mobile_phone'],tone:0xf8f6ef,metal:0x796456,ratio:3.76},
  {id:'dnipro',names:['Dnipro-M'],tags:['hardware','doityourself'],tone:0xf8f6ef,metal:0x3d3b39,ratio:4.22},
  {id:'oschad',names:['Ощадбанк','Ощад Банк'],tags:['bank'],tone:0x004943,metal:0x453d33,ratio:4.03},
  {id:'ukrsib',names:['УкрСиббанк'],tags:['bank'],tone:0xefede6,metal:0x4c5049,ratio:3.56},
  {id:'pumb',names:['ПУМБ'],tags:['bank'],tone:0xe8e6df,metal:0xdddcd9,ratio:2.54},
  {id:'blago',names:['Благо'],tags:['pawnbroker'],tone:0xca1430,metal:0x393338,ratio:3.23},
  {id:'capital',names:['Капітал'],tags:['pawnbroker'],tone:0x655951,metal:0xd5b452,ratio:3.75},
  {id:'anc',names:['АНЦ','Аптека АНЦ','Аптека низьких цін','Аптека низких цен'],tags:['pharmacy'],tone:0xffffff,metal:0x493c35,ratio:3.86},
  {id:'opt',names:['Аптека оптових цін'],tags:['pharmacy'],tone:0x249745,metal:0xf0f0ed,ratio:10},
  {id:'econom',names:['Економ Продукти'],tags:['supermarket','convenience','mall','yes'],tone:0xea531a,metal:0xf1efe8,ratio:2.24},
  {id:'gold',names:['Золотий Вік'],tags:['jewelry'],tone:0x493433,metal:0x593a36,ratio:2.5},
  {id:'silpo',names:['Сільпо'],tags:['supermarket','convenience'],tone:0xf9f8ed,metal:0x424b61,ratio:2.52}
] as const
// Two padded cells per row immediately above the district plates. The same
// ordering drives painting and sampling, including the night-light UV offset.
// Keep two half rows for the window print, one for the small posters and
// two for the generic door and window prints.
// One additional mark for the red station ATB lettering.
// Share the shorter street signs' slots with mall tenants to stay within 4096px.
const mallSigns=[
  {id:'amstor',ratio:3.73,beside:'atb'},
  {id:'foxtrot',ratio:5.98,beside:'eva'},
  {id:'toys',ratio:2.5,beside:'mavra'},
  {id:'comfy',ratio:4.3,beside:'lviv'},
  {id:'jysk',ratio:2.16,beside:'pumb'},
  {id:'auchan',ratio:3.64,beside:'econom'},
  {id:'colins',ratio:3.91,beside:'gold',names:["Colin's",'Colin’s'],tags:['clothes'],tone:0x24211f,metal:0x373638},
  {id:'varus',ratio:4.95,beside:'silpo',names:['Varus'],tags:['supermarket'],tone:0xfffcf4,metal:0x504d48},
  {id:'med',ratio:1,beside:'blago',names:['Мед-Сервіс'],tags:['pharmacy'],tone:0x2b5fa8,metal:0xe5e7df},
  {id:'coffeeLife',ratio:1,beside:'vodafone'},
  {id:'chocolate',ratio:1.18,beside:'allo'},
  // Painted in the atlas, after the eleven images.
  {id:'kinto',ratio:3.45,beside:'ukrsib'},
  {id:'toki',ratio:1,beside:'life'},
  {id:'narodna',ratio:.91,beside:'capital',names:['Народная аптека','Народна аптека'],tags:['pharmacy'],tone:0xfffdf4,metal:0x257e48},
  {id:'water',ratio:1.11,beside:'oschad',names:['Аптека Жива Вода','Жива Вода'],tags:['pharmacy'],tone:0xffffff,metal:0x1c6592},
  {id:'presto',ratio:3.39,beside:'kyivstar',names:['Presto'],tags:['restaurant'],tone:0x483b33,metal:0xe9e7da},
  {id:'francua',ratio:4.45,beside:'dnipro',names:['Франс.уа'],tags:['bakery'],tone:0x492f22,metal:0x352820},
  {id:'kopiyka',ratio:2.65,beside:'anc',names:['Копійка'],tags:['pharmacy'],tone:0x289538,metal:0x247135}
] as const
type MallSign=typeof mallSigns[number]
export type Chain=typeof profiles[number]|Extract<MallSign,{names:readonly string[]}>
const normalize=(name:string)=>name.trim().replace(/\s+/g,' ').toLowerCase()
const byName=new Map<string,Chain>()
for(const chain of [...profiles,...mallSigns]){
  if('names' in chain)for(const name of chain.names)byName.set(normalize(name),chain)
}

// What trades behind the front: a shop point's tag, or the shop, amenity or
// hotel tagged on a building outline.
export const tenantTag=(source:Building|Item)=>'id' in source?source.shop??source.amenity??(source.tourism==='hotel'?'hotel':undefined):source.retail

export function chainFor(source:Building|Item){
  // Period lettering can predate the chain panel in the shared atlas.
  if('fascia' in source&&source.fascia?.textOnly)return
  const tag=tenantTag(source)??('id' in source&&source.id===300567274?'supermarket':undefined)
  const chain=source.name&&byName.get(normalize(source.name))
  // The two documented long pharmacy signs predate the short АНЦ logo.
  if(chain&&chain.id==='anc'&&'fascia' in source&&source.fascia)return
  if(chain&&chain.tags.some(t=>t===tag))return chain
}

const stationIndex=profiles.length
const signs=[...profiles,{id:'station',ratio:2.67},...mallSigns] as const
export type Mark=typeof signs[number]['id']
export const chainRows=Math.ceil((stationIndex+1+5)/2)
export function cell(chain:Chain){
  return markCell(chain.id)
}
// Reserve the last 128 pixels of three full-width cells for menu photos.
// Splitting only these cells keeps the sign atlas within its 4096px limit.
const photoSlots=['station','apelmon','opt'] as const
const cells=signs.map((sign,i)=>{
  const mall='beside' in sign
  const slot=mall?profiles.findIndex(p=>p.id===sign.beside):i
  const split=mall||mallSigns.some(m=>m.beside===sign.id)
  return {l:slot%2*512+6+(mall?256:0),t:(Math.floor(slot/2)-chainRows)*128+4,w:split?244:photoSlots.some(id=>id===sign.id)?372:500}
})
export function markCell(id:Mark){
  return cells[signs.findIndex(s=>s.id===id)]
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
    const brand={allo:'allo',pharmacy:'anc',pawn:'blago',star:'kyivstar'} as const
    if(id==='headset'||id==='phone'){
      c.fillStyle='#fff4e5';c.fillRect(6,82,64,18)
      c.fillStyle='#292832';c.font='italic bold 13px Arial'
      c.fillText(id==='headset'?'АУДІО':'ЦИТРУС',38,92,59)
    }else{
      const index=profiles.findIndex(p=>p.id===brand[id])
      c.fillStyle='#'+profiles[index].tone.toString(16).padStart(6,'0')
      c.fillRect(6,82,64,18)
      const width=14*profiles[index].ratio
      drawMark(c,index,38-width/2,84,width,14)
    }
    c.fillStyle='white'
    for(const y of [105,109,113])c.fillRect(9,y,y===113?39:58,1)
    c.restore()
  }
}

// Both sheets have four cells per row, 400 × 100 for streets and 240 × 100 for malls.
// Only the renderer decodes the sheet. Worker geometry needs just the UVs.
let sheets:HTMLImageElement[]=[]
async function decode(url:string){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}
export function foodCell(index:number){
  const {l,t}=markCell(photoSlots[index])
  return {l:l+384,t}
}
export async function loadMarks(street:string,mall:string,food:readonly string[]=[]){
  sheets=await Promise.all([street,mall,...food].map(decode))
}

// Inset the source by half a texel to keep neighbouring inks out of the filter.
function drawMark(c:CanvasRenderingContext2D,i:number,x:number,y:number,w:number,h:number){
  const sheet=i>stationIndex?1:0
  if(sheet)i-=stationIndex+1
  const image=sheets[sheet]
  if(!image)return // Geometry-only audits run without the browser image loader.
  const width=image.naturalWidth/4
  c.drawImage(image,i%4*width+.5,Math.floor(i/4)*100+.5,width-1,99,x,y,w,h)
}

export function shopMark(f:Face,id:Mark,x:number,y:number,w:number,h:number,d:number,slope=0){
  const index=signs.findIndex(p=>p.id===id)
  const {ratio}=signs[index]
  const {l,t,w:pixels}=cells[index]
  const height=Math.min(h,w/ratio)
  const inset=(h-height)/2,depth=d+slope*inset
  f.imprint(x,y+inset,height*ratio,height,depth,1024+l,t,pixels,120,depth+slope*height)
}

export function* chainAtlas(c:CanvasRenderingContext2D,plates:number){
  for(const [i,image] of sheets.slice(2).entries()){
    const {l,t}=foodCell(i)
    c.drawImage(image,l,plates+t,116,120)
  }
  windowPrints(c,plates)
  yield
  fishingPrint(c,plates)
  yield
  shopPrints(c,plates)
  for(const [i,{id}] of signs.entries()){
    yield
    const {l,t,w}=cells[i]
    c.save()
    c.translate(l,plates+t)
    c.scale(w/500,1)
    if(id==='presto'){
      // Gold cursive and the extended loop of the capital P at Sobornyi 158.
      c.scale(1.25,1)
      const word=new Path2D(
        'M10 61C-7 39 103 -14 115 26Q127 63 44 71M84 10Q51 46 26 109L53 103'+
        'M95 95L128 54L117 79Q140 39 159 57L150 65'+
        'M155 78Q207 68 191 55C172 39 123 100 165 95Q186 93 204 75'+
        'M247 62C251 41 203 53 215 66C234 79 240 95 203 96Q192 93 201 86'+
        'M300 23Q240 100 265 94L292 77M253 56L314 53'+
        'M336 55C288 48 279 107 319 93C346 86 352 49 331 56Q351 73 389 82')
      c.lineCap='round';c.lineJoin='round'
      for(const [width,ink] of [[15,'#512911'],[11,'#ed8710'],[3,'#ffe790']] as const){
        c.lineWidth=width;c.strokeStyle=ink;c.stroke(word)
      }
    }else if(id==='francua'){
      // Windmill over the hand-lettered bakery name.
      c.fillStyle=c.strokeStyle='#fff2ce'
      c.lineWidth=6
      const mill=new Path2D('M13 102L60 26L108 102L60 78Z')
      c.fill(mill)
      c.beginPath();c.moveTo(15,10);c.lineTo(103,73);c.moveTo(103,10);c.lineTo(15,73);c.stroke()
      c.font='italic bold 96px serif';c.textAlign='center'
      c.fillText('Франс.уа',308,88,371)
    }else if(id==='narodna'){
      // 2015 Medcentre artwork. A hand forms the right side of the heart.
      c.scale(5,1)
      c.fillStyle='#f5cc23'
      c.fill(new Path2D('M5 18Q19 -12 43 15Q21 2 5 18'))
      c.fillStyle='#188349'
      c.fill(new Path2D('M4 27Q21 0 44 25Q20 11 4 27M3 37Q23 7 48 35Q22 19 3 37M3 52Q20 76 53 96V103Q20 82 3 52M5 67Q17 85 52 108V117Q20 94 5 67'))
      c.fill(new Path2D('M46 48L58 23C73 -2 111 18 96 47L87 63L56 47Z'))
      c.strokeStyle='#188349';c.lineWidth=6;c.lineCap='round'
      for(const [x,y,to] of [[60,29,51],[64,43,75],[72,46,86],[80,49,87],[88,52,81]]){
        c.beginPath();c.moveTo(x,y);c.lineTo(x-(to-y)*.51,to);c.stroke()
      }
      c.fillStyle='#fff';c.fillRect(63,31,26,8);c.fillRect(72,22,8,26)
    }else if(id==='water'){
      // The arms are waves too. Shorter rows make the upright of the cross.
      c.scale(500/132,1)
      c.strokeStyle='#008937';c.lineWidth=5;c.lineCap='round'
      for(let row=0;row<12;row++){
        const y=6+row*9.8,start=row>=4&&row<8?3:46.5
        c.beginPath();c.moveTo(start,y)
        for(let x=start;x<132-start-2;x+=19.5)c.bezierCurveTo(x+9,y+8,x+10,y-8,x+19.5,y)
        c.stroke()
      }
    }else if(id==='kopiyka'){
      // Oval coin, straight upper word and arched name on the Afina photo.
      c.scale(2,1)
      c.beginPath();c.ellipse(125,60,92,55,0,0,Math.PI*2)
      c.fillStyle='#bbbeb8';c.fill();c.strokeStyle='#f7fbda';c.lineWidth=5;c.stroke()
      c.fillStyle='#3d5424';c.textAlign='center';c.font='900 50px Arial'
      c.fillText('АПТЕКА',126,63,245)
      c.fillStyle='#fff128';c.fillText('АПТЕКА',125,60,245)
      c.font='bold 31px Arial'
      for(const [i,char] of [...'КОПІЙКА'].entries()){
        const n=i-3
        c.save();c.translate(125+21*n,101-1.9*n*n);c.rotate(-n*.15)
        c.fillStyle='#536522';c.fillText(char,1,2)
        c.fillStyle='#ddee25';c.fillText(char,0,0);c.restore()
      }
    }else if(id==='toki'){
      // Bird against the striped sun on the 061.ua photograph (August 2017).
      c.scale(500/120,1)
      c.beginPath()
      c.arc(60,60,57,0,Math.PI*2)
      c.fillStyle='#cd3936';c.fill()
      c.lineWidth=3;c.strokeStyle='#fff7db';c.stroke()
      for(let y=15;y<=105;y+=7){
        const span=Math.sqrt(51**2-(60-y)**2)
        c.fillStyle='#ffd761';c.fillRect(60-span,y,2*span,2.5)
      }
      const bird=new Path2D('M20 77Q27 63 45 64Q54 59 53 43Q51 22 70 11L74 47Q86 44 86 59L72 62Q70 70 61 78L52 103Q39 96 44 80Q48 74 45 71Q35 69 20 77Z')
      c.stroke(bird);c.fillStyle='#cd3936';c.fill(bird)
    }else if(id==='kinto'){
      // Rounded capitals, cream hairline and curled terminals on the board at 208.
      c.scale(1.25,1)
      const letters=new Path2D(
        'M17 39Q-3 9 25 7Q49 5 48 32L48 53Q67 40 57 18Q54 5 78 7Q103 11 85 44L73 58Q87 90 99 96Q88 120 68 107L48 78V110H18Z'+
        'M110 38Q89 10 116 7Q140 5 140 29V110H110Z'+
        'M159 40Q137 9 165 7Q179 5 186 20L211 64V9H238V110H210L185 65V110H159Z'+
        'M248 9H312V34Q298 42 295 32V110H266V31Q245 47 248 9Z'+
        'M353 7C301 7 303 112 354 112C404 112 405 7 353 7ZM353 25C365 25 365 94 353 94C342 94 342 25 353 25Z')
      c.strokeStyle='#fff3d9';c.lineWidth=5;c.lineJoin='round';c.stroke(letters)
      c.fillStyle='#941c20';c.fill(letters,'evenodd')
    }else if(id==='eva'){
      c.fillStyle='#fffef4'
      c.fill(new Path2D('M8 74Q48 -24 275 6Q415 14 492 42Q416 141 186 114Q74 111 8 74'))
      drawMark(c,i,91,15,318,90)
    }else if(id==='leaf'){
      c.scale(500/720,1)
      c.fillStyle='white'
      c.font='bold 62px Arial'
      c.textAlign='center'
      c.textBaseline='middle'
      c.fillText('АПТЕКА',135,64,250)
      c.fillText('ПОДОРОЖНИК',552,64,322)
      c.beginPath()
      c.arc(325,60,58,0,Math.PI*2)
      c.clip()
      drawMark(c,i,246,-19,158,158)
    }else if(id==='blago'){
      c.fillStyle='white'
      c.beginPath();c.roundRect(1,1,498,118,58);c.fill();c.clip()
      drawMark(c,i,10,7,480,106)
    }else if(id==='opt'){
      drawMark(c,i,4,18,492,84)
    }else drawMark(c,i,5,2,490,116)
    c.restore()
  }
}
