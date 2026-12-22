import {Face} from '../masonry.ts'
import {blade} from '../septemberBlade.ts'
import type {BuildingHooks,Place} from './place.ts'

// September 2015 walk. Use the existing ground-floor renderer for doors
// and glass. These enamel plates and window posters have no separate POIs.
type Decorate=(f:Face,grade:(x:number)=>number,previous:()=>Face)=>void
function wall(from:number,to:number,draw:Decorate):BuildingHooks{
  return {facade:({b,building,elevation})=>{
    const f=new Face(building.p[from],building.p[to],b)
    draw(f,x=>elevation(f.x+x*f.u,f.z+x*f.v),()=>new Face(building.p[(from+1)%building.p.length],building.p[from],b))
    return false
  }}
}
const cream=0xfff5df,green=0x198a53
function disc(f:Face,x:number,y:number,r:number,ink:number,d:number){
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,b=(j+1)*Math.PI/8
    f.poly([x,y,d],[x+r*Math.cos(a),y+r*Math.sin(a),d],
      [x+r*Math.cos(b),y+r*Math.sin(b),d],[x,y,d],ink)
  }
}
function atm(f:Face,x:number,y:number){
  const sign=blade(f,x,y,.62,.92,green,.56)
  disc(sign,.31,y+.68,.156,cream,.074)
  disc(sign,.31,y+.68,.111,green,.078)
  sign.panel(.392,y+.7,.171,.143,.081,green)
  disc(sign,.408,y+.778,.036,cream,.084)
  disc(sign,.31,y+.68,.073,cream,.084)
  sign.text('otpbank',.31,y+.373,.137,.07,cream,true)
  sign.text('0-24',.31,y+.11,.24,.07,cream,true)
}
export const place:Place={name:'sobornyi-september',buildings:[
  // 50, Voli. Sign on the corner of the brick branch.
  [353774274,wall(0,3,(f,grade)=>atm(f,21.75,grade(21.75)+2.86))],
  // 60, Intrade. The athletic club wraps the tall glazed corner.
  [52500705,wall(2,1,(f,grade,previous)=>{
    const y=grade(8)
    for(const edge of [f,previous()]){
      const x=edge.length/2,w=edge.length
      edge.box(x,y+3.28,w,4.49,1.19,1.22,0x213442)
      const cols=Math.ceil(w/1.9),pane=w/cols
      for(let j=0;j<cols;j++){
        edge.pane((j+.5)*pane,y+3.29,pane-.026,4.47,1.202,j%4,0x8498ac)
        if(j)edge.panel(j*pane,y+3.28,.028,4.49,1.21,0x334959)
      }
      // The heartbeat in 60 crosses the two lines behind the horizontal rails.
      edge.panel(x,y+4.83,8.08,1.29,1.223,cream)
      edge.panel(x,y+4.32,3.65,.61,1.223,cream)
      edge.text('ADRENALINE',x,y+4.94,1.31,1.233,0x215996)
      edge.text('athletic club',x,y+4.39,.44,1.233,0x215996)
      edge.panel(x,y+4.85,8.1,.078,1.24,0xaf2433)
      edge.poly([x-1,y+4.89,1.24],[x-.24,y+4.89,1.24],[x-.6,y+6.83,1.24],[x-.72,y+6.83,1.24],0xc5293d)
      edge.poly([x-.2,y+4.13,1.241],[x-.16,y+4.13,1.241],[x+.28,y+6.14,1.241],[x-.56,y+6.14,1.241],0xb91e30)
      edge.text('N',x-.367,y+4.94,1.31,1.248,cream)
      for(const h of [3.47,4.36,5.25,6.14,7.03,7.72]){
        edge.box(x,y+h,w,.067,1.27,.09,0x21252d)
        edge.panel(x,y+h+.04,w,.021,1.276,0xaeb5bd)
      }
    }
    f.box(-.57,y+3.28,1.19,4.49,1.19,1.23,0x1b2d39,true)
    f.panel(-.57,y+3.28,.84,4.49,1.201,0xe1e5e2)
    for(const h of [3.47,4.36,5.25,6.14,7.03,7.72])f.panel(-.57,y+h,1.19,.065,1.215,0x21252d)
    f.box(2.2,y+.34,2.32,2,.54,.58,0x171829)
    f.text('S-TELL',2.2,y+1.76,.49,.56,cream)
    f.panel(2.2,y+.89,2.18,.82,.56,cream)
    f.text('СУПЕР КАЧЕСТВО',2.2,y+1.484,.209,.573,0x242038)
    for(const u of [1.7,2.7]){
      f.panel(u-.19,y+.94,.33,.5,.573,0x232836)
      f.panel(u-.19,y+1,.275,.4,.579,0x5b9cb3)
      f.panel(u+.24,y+1.09,.46,.19,.573,0xb52622)
    }
    f.panel(2.2,y+.39,2.25,.45,.56,0xc13230)
    f.text('lenovo',2.2,y+.41,.41,.57,cream)
  })],
  // 77. Above the corner next to the electronics shop.
  [60905849,wall(6,5,(f,grade)=>{
    const y=grade(.65)+2.97,sign=blade(f,.65,y,.66,2.38,0x201c1c)
    for(const [i,c] of [...'DEMOS'].entries())sign.text(c,.33,y+1.93-i*.45,.41,.074,cream)
  })],
  // 80. The cinema was already closed. Posters in the lower showcase
  // are separate from the survivors of its marquee.
  [353755043,wall(2,1,(f,grade)=>{
    for(const [x,w,line,color,ink] of [[42.3,2.27,'kodi',0xf4ece6,0xb72829],[45.4,1.85,'faberlic',0xbf485d,cream],
      [53.5,2.45,'КАНЦЕЛЯРИЯ',cream,0xac2d2c]] as const){
      const y=grade(x)+1.44
      f.panel(x,y,w,.65,.395,color)
      f.text(line,x,y+.16,Math.min(.35,w/(line.length*.6)),.41,ink)
    }
  })],
  // 81. The branch is on the same glass frontage as Unex.
  [1498754240,wall(8,7,(f,grade)=>{
    atm(f,188,grade(188)+2.76)
    const y=grade(193)+.55
    f.box(193,y,1.08,1.38,.42,.13,0x211d21)
    f.text('UNEX BANK',193,y+1.11,.18,.44,cream)
    f.panel(193,y+1.05,1.04,.018,.44,0xb22832)
    f.text('ОБМІН ВАЛЮТ',193,y+.82,.14,.44,cream)
    for(const [h,left,currency,right] of [[.5,'22.70','USD','23.40'],[.23,'25.40','EUR','26.20']] as const){
      for(const dir of [-1,1]){
        const x=193+dir*.309
        f.panel(x,y+h-.017,.411,.188,.44,0x0e1217)
        f.text(dir<0?left:right,x,y+h,.145,.448,cream,true)
      }
      f.text(currency,193,y+h+.025,.099,.448,cream)
    }
  })],
  // 117, Khreshchatyk. The money transfer signs hang at different heights.
  [428986870,wall(0,5,(f,grade)=>{
    const y=grade(38)
    const western=blade(f,36,y+2.35,1.09,.54,0xf6c718,.68)
    western.panel(.545,y+2.56,1.015,.285,.071,0x272223)
    for(const [i,line] of ['WESTERN','UNION','ГРОШОВІ ПЕРЕКАЗИ'].entries())
      western.text(line,.545,y+2.71-i*.15,i===2?.105:.163,.077,i===2?0x282117:0xf9cf29)
    const money=blade(f,39.9,y+2.59,1.23,.59,cream,.54)
    money.text('MoneyGram',.615,y+2.69,.218,.074,0x292525)
    disc(money,.615,y+3.034,.098,0xe2b62c,.074)
    for(const u of [.016,1.214])money.panel(u,y+2.59,.032,.59,.068,0xc13629)
    const cash=blade(f,41.2,y+2.24,.73,.79,0x154435,.39)
    cash.text('БАНКОМАТ',.365,y+2.8,.14,.074,cream)
    cash.text('ATM',.365,y+2.48,.27,.074,cream)
    cash.text('24h',.365,y+2.29,.16,.074,cream)
  })],
  // 152. Office directory behind the temporary tent opposite the college.
  [114432057,wall(2,1,(f,grade)=>{
    for(const [x,w,name,caption,top,bottom] of [
      [47.8,1.08,'ЛОМБАРД','ДОВІРА',0x9b2823,0x9b2823],
      [49.1,.93,'АЗБУКА','БЮРО ПЕРЕВОДОВ',0xe7cd3e,0x1d3662],
      [50.44,1.21,'МАЛЕН','ТУРИСТИЧНА ФІРМА',0xededed,0xe7ebeb]
    ] as const){
      const y=grade(x)+1.38
      f.box(x,y,w,1.71,.46,.5,bottom)
      f.panel(x,y+.82,w,.89,.47,top)
      f.text(name,x,y+1.03,.225,.49,x<48?cream:0x1865ac)
      f.text(caption,x,y+.52,Math.min(.21,w/(caption.length*.62)),.49,x>50?0xb93b35:cream)
    }
    const directory=grade(50.44)
    f.text('1 ЭТАЖ ОФ.27',50.44,directory+1.64,.135,.49,0x1c4a82)
    f.panel(48.17,grade(48.17)+.91,.79,1.62,.54,0x254474)
    f.text('WELTEX',48.17,grade(48.17)+1.31,.19,.56,cream)
    const y=grade(49.1)+.68
    f.box(49.1,y,.76,.58,.42,.46,0xe9bf20)
    f.text('РЕМОНТ',49.1,y+.29,.18,.44,0xb53728)
    f.text('ЧАСОВ',49.1,y+.1,.18,.44,0xb53728)
  })],
  // 192. Page, with a yellow side panel to the right of the black box.
  [430218954,wall(2,1,(f,grade)=>{
    const x=26.45,y=grade(x)+.59
    f.panel(x,y,1.58,1.73,.41,0xd8ad2e)
    f.text('ФОТО',x,y+1.12,.47,.43,0x22222b)
    for(let i=0;i<6;i++)f.panel(x,y+.16+i*.14,1.19,.037,.43,0x3b3332)
  })]
]}
