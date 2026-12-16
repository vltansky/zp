import type {Building,Item} from './types.ts'

const profiles=[
  {id:'atb',names:['АТБ-Маркет','АТБ'],tags:['supermarket','convenience'],tone:0x204981,metal:0x23487b,ratio:1},
  {id:'apelmon',names:['Апельмон','Супермаркет «Апельмон»'],tags:['supermarket','convenience'],tone:0xf9f8ed,metal:0x762d24,ratio:4},
  {id:'eva',names:['EVA'],tags:['cosmetics','chemist','convenience'],tone:0xf77921,metal:0xf8f6eb,ratio:2},
  {id:'privat',names:['ПриватБанк'],tags:['bank'],tone:0xf8f8ed,metal:0x474948,ratio:5},
  {id:'leaf',names:['Подорожник'],tags:['pharmacy'],tone:0x0a976a,metal:0xf0f0eb,ratio:6},
  {id:'mavra',names:['Мавра Піца','Mavra Pizza'],tags:['restaurant','fast_food','cafe'],tone:0x89bb30,metal:0x302824,ratio:3},
  {id:'lviv',names:['Lviv Croissants'],tags:['bakery','cafe','fast_food'],tone:0x252735,metal:0x292930,ratio:4}
] as const
export type Chain=typeof profiles[number]
const normalize=(name:string)=>name.trim().replace(/\s+/g,' ').toLowerCase()
const byName=new Map<string,Chain>()
for(const chain of profiles)for(const name of chain.names)byName.set(normalize(name),chain)

export function chainFor(source:Building|Item){
  const tag='id' in source?source.shop:source.retail
  const chain=source.name&&byName.get(normalize(source.name))
  if(chain&&chain.tags.some(t=>t===tag))return chain
}

// Two padded cells per row immediately above the district plates. The same
// ordering drives painting and sampling, including the night-light UV offset.
export const chainRows=Math.ceil(profiles.length/2)
export function cell(chain:Chain){
  const i=profiles.indexOf(chain)
  return {l:i%2*512+6,t:(Math.floor(i/2)-chainRows)*128+4}
}
export function chainAtlas(c:CanvasRenderingContext2D,plates:number){
  for(const chain of profiles){
    const {l,t}=cell(chain)
    c.save()
    c.translate(l,plates+t)
    c.scale(500/(120*chain.ratio),1)
    const mid=60*chain.ratio
    function label(text:string,x:number,y:number,size:number,width:number,color='white',font='bold'){
      c.fillStyle=color;c.font=font+' '+size+'px Arial'
      c.textAlign='center';c.textBaseline='middle'
      c.fillText(text,x,y,width)
    }
    function oval(x:number,y:number,w:number,h:number,color:string,angle=0){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill()
    }
    function shape(path:string,color:string){
      c.fillStyle=color;c.fill(new Path2D(path))
    }
    switch(chain.id){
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
