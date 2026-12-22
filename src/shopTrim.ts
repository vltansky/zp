import type {Face} from './masonry.ts'
import {tenantTag} from './chains.ts'
import {cafeFor} from './cafes.ts'
import {hash} from './buildingStyle.ts'
import {allDay,packHours,schedule} from './shopHours.ts'
import {hoursPlate,shopPrint,type ShopPrint} from './shopPrints.ts'
import type {Frontage} from './storefronts.ts'

// Generic period dressing for inferred storefronts. Nothing here names a
// brand. Fronts dated by a photograph, chains and catalogued cafes keep the
// signs recorded for them and only gain a door sign.

// Whole texture repeats above the sheet choose the night behaviour in the
// sign shader (src/masonry.ts). The hours row is added to the first repeat.
const plaqueBand=2,neonBand=32,boxBand=48

const words=new Map<string,string>([
  ['pharmacy','ЛІКИ'],['optician','ОКУЛЯРИ'],['books','КНИГИ'],['toys','ІГРАШКИ'],['hardware','ІНСТРУМЕНТ'],['doityourself','ІНСТРУМЕНТ'],
  ['electrical','ЕЛЕКТРИКА'],['bathroom_furnishing','САНТЕХНІКА'],['tyres','ШИНИ'],['car_parts','АВТОЗАПЧАСТИНИ'],['shoes','ВЗУТТЯ'],
  ['clothes','ОДЯГ'],['cosmetics','КОСМЕТИКА'],['chemist','КОСМЕТИКА'],['butcher','М’ЯСО КОВБАСИ'],['seafood','РИБА'],['cheese','СИР'],
  ['alcohol','ВИНО ПИВО'],['wine','ВИНО'],['beverages','НАПОЇ'],['hairdresser','СТРИЖКА'],['beauty','КРАСА'],['post_office','ПОСИЛКИ'],
  ['pawnbroker','ПОЗИКИ'],['lottery','ЛОТЕРЕЇ'],['convenience','ПРОДУКТИ'],['pastry','ТОРТИ'],['confectionery','СОЛОДОЩІ'],['bakery','ХЛІБ'],
  ['florist','НАСІННЯ'],['garden_centre','НАСІННЯ'],['pet','ЗООТОВАРИ'],['jewelry','ЗОЛОТО'],['travel_agency','ТУРИ'],['copyshop','ДРУК'],['furniture','МЕБЛІ']
])
const neon=new Map<string,number>([
  ['alcohol',0xff4a4f],['wine',0xff4a4f],['beverages',0xffa53a],['lottery',0xffd23a],['pharmacy',0x35e884],['pawnbroker',0xffcf45],
  ['mobile_phone',0x52b8ff],['electronics',0x52b8ff],['hairdresser',0xff6cb8],['beauty',0xff6cb8],['video_games',0x8f7bff]
])
const lightbox=new Set(['pharmacy','supermarket','convenience','bank','optician','cosmetics','chemist','clothes','shoes','post_office','pet','hardware'])
const sales=new Set(['clothes','shoes','bag','toys','second_hand','electronics','boutique','sports'])
const priced=new Set(['clothes','shoes','toys','hardware','electrical','houseware','supermarket','convenience','greengrocer','alcohol','books','general','variety_store','electronics','furniture'])

type Dressing={tag:string;hours:number;row:number;plain:boolean;roll:(k:number)=>number}
export function dressing(front:Frontage,seed:number,chain:boolean):Dressing{
  const {source}=front,tag=tenantTag(source)??''
  const roll=(k:number)=>hash(seed*7+k*131)
  const plain=!front.unsigned&&!chain&&!cafeFor(source)&&!('fascia' in source&&source.fascia)
  const row=schedule(tag,roll(1),plain)
  return {tag,row,hours:packHours(row,Math.floor(roll(2)*4)),plain,roll}
}

function print(f:Face,id:ShopPrint,x:number,y:number,h:number,d:number,band=0){
  const [l,t,w,ht]=shopPrint(id)
  f.imprint(x,y,h*w/ht,h,d,l+band*1024,t,w,ht)
}

// The lit fascia and tube lines exist at both street distances, otherwise a
// row of shops would change colour as its page streams in after dark.
export function shopGlow(f:Face,s:Dressing,x:number,y:number,w:number,h:number,d:number,tone:number){
  if(!s.plain)return
  const tube=neon.get(s.tag)
  if(lightbox.has(s.tag)&&s.roll(3)<.55)f.lightStrip(x,y+.02,w-.04,h-.04,d+.003,tone,boxBand+s.row)
  if(tube&&s.roll(4)<.6)for(const v of [y+.018,y+h-.043])f.lightStrip(x,v,w-.06,.025,d+.012,tube,neonBand+s.row)
}
export function litCross(f:Face,s:Dressing,x:number,y:number,d:number){
  f.lightStrip(x,y-.063,.37,.126,d,0x35e884,neonBand+s.row)
  for(const side of [-1,1])f.lightStrip(x,y+side*.124-.061,.126,.122,d,0x35e884,neonBand+s.row)
}

type Window={door:number;jamb:number;span:number;bays:number;y:number;sill:number;transom:number;name:string}
const glass=.284
// Printed signs on the inner face of the door and the first panes. Panes
// carry one print each, set low or at the side to leave the goods in view.
export function doorSigns(f:Face,s:Dressing,{door,y}:Pick<Window,'door'|'y'>){
  if(s.row===allDay)print(f,'nonstop',door-.06,y+1.62,.125,glass)
  else{
    const [l,t,w,h]=hoursPlate(s.row)
    f.imprint(door-.27,y+1.24,.27,.3,glass,l,t,w,h)
    print(f,'open',door-.06,y+1.64,.15,glass,plaqueBand+s.row)
  }
}
export function windowSigns(f:Face,s:Dressing,win:Window){
  const {door,jamb,span,bays,y,sill,transom,name}=win
  const at=(bay:number)=>jamb+span*(bay+.5)
  // A currency board only where the map records a bank, chains included.
  if(s.tag==='bank'||s.tag==='bureau_de_change'){
    if(bays>1||span>1.1)print(f,'rates',at(0)-span/2+.33,y+1.12,.62,glass)
    return
  }
  if(!s.plain)return
  if(s.roll(5)<.4)print(f,'pull',door+.36,y+1.36,.13,glass)
  if(s.roll(6)<.3)print(f,'card',door-.27,y+.98,.17,glass)
  let used=-1
  const poster=(id:ShopPrint,h:number)=>{
    used=bays-1
    print(f,id,at(used)+Math.max(0,span/2-.42),y+sill+.12,h,glass)
  }
  if(s.tag==='copyshop')poster('copy',.42)
  else if(s.tag==='mobile_phone'||s.tag==='mobile_phone_accessories'||s.tag==='convenience'&&s.roll(7)<.3)poster('topup',.2)
  else if(sales.has(s.tag)&&s.roll(8)<.7)poster(s.roll(9)<.6?'sale':'arrivals',s.roll(9)<.6?.44:.62)
  else if((s.tag==='supermarket'||s.tag==='convenience'||s.tag==='alcohol')&&s.roll(8)<.35)poster('offer',.6)
  if(priced.has(s.tag))for(let i=0;i<bays;i++)if(i!==used&&s.roll(20+i)<.75)
    print(f,('price'+Math.floor(s.roll(30+i)*3)) as ShopPrint,at(i)+(s.roll(40+i)-.5)*span*.5,y+sill+.09,.13,glass)
  // Cut vinyl letters across the panes. A Latin name reads as a brand and a
  // fascia that already says the trade needs no repeat.
  const word=words.get(s.tag),room=span*bays
  if(!word||bays<2||s.roll(10)>.55||/[a-z]/i.test(name)||name.toLowerCase().includes(word.slice(0,4).toLowerCase()))return
  const size=Math.min(.2,(room-.3)/(word.length*.56))
  if(size<.12)return
  f.text(word,jamb+room/2,y+transom-size-.07,size,glass,s.roll(11)<.5?0xf6f4ea:0xffd84a)
}

