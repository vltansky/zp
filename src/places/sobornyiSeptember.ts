import {tower,axis,span,near,far,columns,rows} from './entrances/lancelot.ts'
import {pair,tableTop} from '../cafeTable.ts'
import type {Elevation} from '../types.ts'
import {academy226} from '../academy226Plan.ts'
import {disc,strip} from '../fittings.ts'
import {Face} from '../masonry.ts'
import {blade} from '../septemberBlade.ts'
import type {BuildingHooks,Place} from './place.ts'

// September 2015 walk. Use the existing ground-floor renderer for doors
// and glass. These enamel plates and window posters have no separate POIs.
type Decorate=(f:Face,grade:(x:number)=>number,previous:()=>Face,elevation:Elevation)=>void
function wall(from:number,to:number,draw:Decorate):BuildingHooks{
  return {facade:({b,building,elevation})=>{
    const f=new Face(building.p[from],building.p[to],b)
    draw(f,x=>elevation(f.x+x*f.u,f.z+x*f.v),()=>new Face(building.p[(from+1)%building.p.length],building.p[from],b),elevation)
    return false
  }}
}
const cream=0xfff5df,green=0x198a53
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
  // 15. Preserve the mapped doorway. Repeat the orange dividers on the
  // seven fixed lights, keeping the shop sign above the paper film.
  [214177913,wall(0,5,(f,grade)=>{
    const y=grade(42.85),pitch=10.33/7
    for(let i=0;i<7;i++){
      const x=38.35+pitch*(i+.5),warm=i<3||i===4
      f.panel(x,y+.52,pitch-.09,1.48,.277,warm?0xecca71:0xe4e0d4)
      f.panel(x-pitch/2,y+.46,.132,1.85,.363,0xe56c26)
      f.panel(x-pitch/2,y+1.35,.132,.032,.367,cream)
      if(warm){
        for(const side of [-1,1]){
          const u=x+side*.34,h=y+1.03+side*.31
          disc(f,u,h,.311,0xffe59b,.281)
          disc(f,u,h,.266,side<0?0xe7a535:0xfaf1bb,.285)
          strip(f,u,h+.23,u+.126,h+.32,.289,.054,0x6d973e)
        }
      }else f.text('Эконом',x-.23,y+1.69,.19,.29,0x18765d)
    }
    for(const x of [39.89,45.8])f.text('Мережа продуктових магазинів',x,y+2.57,.204,.54,cream)
  })],
  // 40. Only the pale green pattern is unobscured.
  [279454653,wall(0,7,(f,grade)=>{
    const y=grade(58.65)
    f.panel(59.31,y+.56,.96,1.02,.28,0xe4eae0)
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=58.95+i*.23,h=y+.635+j*.24
      strip(f,x-.05,h,x+.045,h+.119,.285,.094,(i+j)%2?0x96c16a:0xc3d685)
    }
  })],
  // 50, Voli. Sign on the corner of the brick branch.
  [353774274,wall(0,3,(f,grade)=>atm(f,21.75,grade(21.75)+2.86))],
  // The 2016 view from the stop shows the other end of Intrade. The pink
  // panels cover the upper storeys, leaving the small shop entrances below.
  [1350643077,{facade:({b,building,y,top})=>{
    const p=building.p,h=top-y-3.8
    if(p.length!==4||h<=0)return false
    for(const i of [1,2]){
      const f=new Face(p[i],p[i-1],b),w=f.length
      const span=i===1?w*.64:w*.53,x=i===1?span/2:w-span/2
      f.box(w/2,y+3.5,w,h,.27,.3,0x34373b)
      for(let u=1;u<w;u+=1.8)if(Math.abs(u-x)>span/2)
        f.box(u,y+3.5,.17,h,.44,.17,0xb7b9b9)
      // Extend to the outer corner so the upper windows cannot show through the joint.
      f.box(x+(i===1?-.23:.23),y+3.5,span+.46,h,.48,.24,0xc45881)
      f.text('ФОКСТРОТ',x,y+3.5+h*.33,Math.min(2.4,h*.34),.49,0xfff3e9,true)
    }
    return false
  }}],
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
    f.text('СУПЕР ЯКІСТЬ',2.2,y+1.484,.209,.573,0x242038)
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
    const base=grade(4.3)+.53
    f.panel(4.96,base,3.71,1.51,.351,0xecc92f)
    f.panel(4.96,base+1.155,3.71,.355,.355,0x173964)
    f.text('Ціни радують!',4.96,base+1.19,.285,.361,0xffe357)
    // Phone, laptop, camera and TV. Price tags are too small to transcribe.
    for(const side of [-1,1])for(const row of [0,1]){
      const x=4.96+side*.86,h=base+.115+row*.52
      f.panel(x-.41,h+.284,.53,.101,.357,0xc53423)
      if(side<0&&!row){
        f.panel(x,h,.62,.29,.362,0x29272c)
        disc(f,x+.071,h+.14,.163,0xb8b7bb,.366)
        disc(f,x+.071,h+.14,.127,0x252f42,.37)
      }else{
        const phone=side<0,w=phone?.21:.61
        f.panel(x,h,w,.367,.362,0x202634)
        f.panel(x,h+.041,w-.05,.3,.366,0x559bc1)
        strip(f,x-w*.31,h+.05,x+w*.31,h+.31,.37,.057,0x92d9e2)
        if(!phone)f.panel(x,h-.024,row?.765:.292,.046,.37,0x43404a)
      }
    }
    f.panel(11.5,grade(10.9)+1.54,5.15,.26,.356,cream)
    f.panel(11.5,grade(10.9)+1.8,5.15,.26,.36,0xb72b27)
    f.text('КАПІТАЛ',11.5,grade(10.9)+1.816,.22,.366,cream)
    f.text('ВАША ФІНАНСОВА ДОПОМОГА',11.5,grade(10.9)+1.57,.196,.36,0x972328)
    const y=grade(.65)+2.97,sign=blade(f,.65,y,.66,2.38,0x201c1c)
    for(const [i,c] of [...'DEMOS'].entries())sign.text(c,.33,y+1.93-i*.45,.41,.074,cream)
  })],
  // 80. The cinema was already closed. Posters in the lower showcase
  // are separate from the survivors of its marquee.
  [353755043,wall(2,1,(f,grade)=>{
    const y=grade(44),red=0xb32832
    // Two red stars flank the former cinema name on the blue fascia.
    // The low canopy at this specific bay projects 1.31 m.
    f.panel(44,y+2.238,3.37,.456,1.342,0x163984)
    f.text('ЗІРКА',44,y+2.246,.448,1.355,red)
    for(const x of [42.94,45.06]){
      for(let i=0;i<5;i++){
        const a=i*Math.PI*.4
        const point=(t:number,r:number):[number,number,number]=>[x+r*Math.sin(t),y+2.47+r*Math.cos(t),1.356]
        f.poly(point(a,0),point(a+.628,.091),point(a,.221),point(a-.628,.091),red)
      }
    }
    f.panel(43.42,y+1.56,1.63,.54,.35,cream)
    f.text('kodi',43.42,y+1.71,.37,.355,red)
    f.text('professional',43.42,y+1.59,.124,.355,0x222332)
    f.panel(43.42,y+1.25,1.63,.236,.35,0xeccd37)
    f.text('СПОРТИВНІ ТОВАРИ',43.42,y+1.285,.159,.355,0x521a26)
    f.panel(44.79,y+1.27,1.04,.283,.35,0xe6ca52)
    f.text('ОБМІН ВАЛЮТ',44.79,y+1.33,.153,.355,0x181825)
    f.panel(46.06,y+.54,1.4,1.55,.352,0xf2e8e4)
    f.panel(46.06,y+1.39,1.4,.7,.356,0xb43b58)
    f.text('КОСМЕТИКА',46.06,y+1.717,.261,.362,cream)
    f.text('Felicia',46.06,y+1.461,.184,.362,cream)
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      f.panel(45.58+i*.32,y+.62+j*.248,.243,.164,.358,[0xc5a496,0xb17568,0x8a5251][(i+j)%3])
    const h=grade(57)
    f.panel(57.36,h+1.61,3.96,.44,.352,cream)
    f.text('detka.zp.ua',56.63,h+1.677,.31,.358,red)
    f.panel(56.24,h+.55,1.72,.97,.352,0xeae8dd)
    for(const [i,line] of ['ПРЕСТИЖНІ','КАНЦТОВАРИ'].entries())
      f.text(line,56.24,h+1.251-i*.234,.23,.36,red)
    for(let i=0;i<9;i++)f.panel(55.59+i*.093,h+.56,.067,.22+.02*(i%3),.36,[red,0x26365a,0xe5af3a][i%3])
    f.panel(58.29,h+1.03,2.09,.49,.35,0xeecf92)
    f.text('АТЕЛЬЄ МОД',58.29,h+1.097,.335,.36,red)
  })],
  // 81. The branch is on the same glass frontage as Unex.
  [tower,wall(8,7,(f,grade,_previous,elevation)=>{
    lancelot(f,grade(axis),elevation)
    atm(f,188,grade(188)+2.76)
    const y=grade(193)+.55
    f.box(193,y,1.08,1.38,.42,.13,0x211d21)
    f.text('Unex',192.77,y+1.11,.19,.44,0xd83436)
    f.text('Bank',193.22,y+1.11,.19,.44,cream)
    f.panel(192.172,y+.686,.53,.638,.449,cream)
    for(const [i,line] of ['Купівля-продаж','банківських','металів','золота й срібла','Продаж монет'].entries())
      f.text(line,192.172,y+1.202-i*.112,.057,.455,0x332e33)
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
    // White campaign poster in a narrow metal frame beside the bank.
    f.box(41.12,y+.81,.789,1.27,.374,.108,0x897f6a)
    f.panel(41.12,y+.847,.723,1.195,.38,0xedead9)
    f.text('КРАЩІ',41.12,y+1.819,.177,.388,0x8e6549)
    disc(f,41.12,y+1.35,.196,0x5e91b3,.388)
    disc(f,41.12,y+1.412,.165,cream,.392)
    f.panel(41.12,y+.889,.636,.067,.388,0x154435)
    f.panel(34.78,y+1.03,1.12,.171,.28,0xcfad47)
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
  // 194. Blind upper end wall behind the ice-cream booth. The photograph
  // stops above the ground floor. Keep the lower bays and both street doors.
  [academy226,{facade:({b,building,top,lod})=>{
    const f=new Face(building.p[24],building.p[23],b),x=f.length/2
    const blue=0x237498,stone=0x9e8a73,plaster=0xede6da
    f.box(x,top-11.93,f.length,11.62,.492,.51,stone)
    if(!lod){
      for(let i=0;i<16;i++)f.panel(x,top-11.85+i*.68,f.length,.016,.499,0x73634e)
      for(let i=-4;i<=4;i++)f.panel(x+i*1.404,top-11.85,.017,10.29,.499,0x83725f)
    }
    f.box(x,top-1.61,f.length,1.21,.575,.15,plaster)
    f.box(x,top-.44,f.length+.14,.18,.693,.41,cream)
    f.box(x,top-11.93,4.36,9.96,.543,.072,plaster)
    for(const side of [-1,1])f.box(x+side*2.146,top-11.93,.073,9.97,.59,.056,cream)
    f.box(x,top-2.024,4.34,.067,.59,.056,cream)
    // Simplified academy shield. No invented small lettering.
    disc(f,x,top-4.18,.721,blue,.61)
    f.panel(x,top-4.18,1.441,.784,.611,blue)
    disc(f,x,top-4.094,.566,0xd8cd84,.615)
    f.panel(x,top-4.094,1.13,.675,.616,0xd8cd84)
    f.text('ЗДІА',x,top-3.959,.366,.633,0x154068)
    for(const [i,line] of ['ЗАПОРІЗЬКА  ДЕРЖАВНА','ІНЖЕНЕРНА  АКАДЕМІЯ'].entries()){
      const h=top-6.24-i*.94
      f.text(line,x+.032,h-.062,.762,.621,0x3e4144)
      f.text(line,x,h,.762,.696,blue)
    }
    return false
  }}],
  // 192. Page, with a yellow side panel to the right of the black box.
  [430218954,wall(2,1,(f,grade)=>{
    const x=26.45,y=grade(x)+.59
    f.panel(x,y,1.58,1.73,.41,0xd8ad2e)
    f.text('ФОТО',x,y+1.12,.47,.43,0x22222b)
    f.text('лаборатория',x,y+.924,.206,.43,0x302725)
    f.panel(x,y+.078,1.32,.776,.426,0x242226)
    for(let i=0;i<6;i++)f.panel(x-.052,y+.16+i*.11,.88+.128*(i%3),.043,.43,0xb4aa94)
    // Folded yellow sheet on the Page sign.
    const gold=0xe4ba32,u=24.98,h=grade(24)+2.45
    for(const side of [-1,1]){
      f.panel(u+side*.19,h+(side>0?.13:0),.047,side>0?.29:.42,.548,gold)
      f.panel(u+(side<0?-.065:0),h+(side>0?.38:0),side>0?.39:.26,.045,.548,gold)
    }
    strip(f,u+.06,h+.02,u+.19,h+.151,.549,.049,gold)
  })]
]}

// The avenue end of Sir Lancelot has a pale curved crown above a printed
// screen. The view from the south-east shows an open side behind the rail.
function lancelot(f:Face,y:number,height:Elevation){
  const cloth=0xead5ac,wood=0x663e2c,r=span/2,mid=(near+far)/2
  const eave=y+2.02
  for(let i=0;i<12;i++){
    const a=i*Math.PI/12,b=(i+1)*Math.PI/12
    const l=axis-r*Math.cos(a),h=eave+1.15*Math.sin(a)
    const u=axis-r*Math.cos(b),t=eave+1.15*Math.sin(b)
    f.poly([l,h,far],[u,t,far],[u,t,near],[l,h,near],cloth)
    f.poly([l,h,near],[u,t,near],[u,t,far],[l,h,far],0xb29571)
    f.poly([l,eave,far],[u,eave,far],[u,t,far],[l,h,far],cloth)
  }
  f.box(axis,eave-.42,span,.42,far,.09,cloth,true)
  f.text('Sir Lancelot',axis,eave+.06,.52,far+.012,0xa32522)
  f.box(axis,y-1.75,span,3.33,far-.05,.052,0xb09973,true)
  f.box(axis,y-.41,span,.17,far,.12,wood,true)
  for(const s of [-1,1]){
    const x=axis+s*r
    for(const d of [near,mid,far])f.box(x,y-1.75,.13,3.82,d+.065,.13,wood,true)
    f.box(x,eave-.16,.154,.16,far,far-near,cloth,true)
    for(let j=0;j<11;j++){
      const point=(i:number,h:number):[number,number,number]=>[x+s*.076,eave-.16-h,near+(j+i)*(far-near)/11]
      const a=point(0,0),b=point(.5,.13),c=point(1,0)
      if(s>0)f.poly(c,b,a,a,cloth)
      else f.poly(a,b,c,c,cloth)
    }
    for(const d of [mid,far]){
      f.box(x+s*.14,eave-.64,.15,.29,d+.08,.16,0x322621,true)
      f.box(x+s*.14,eave-.6,.16,.19,d+.085,.17,0xeace90,true)
    }
    // Braced side rail facing the approach in the June 2016 photograph.
    for(let i=0;i<3;i++){
      const l=mid+(far-mid)*i/3,h=l+(far-mid)/3
      f.box(x,y-1.35,.11,1.13,h,.11,wood,true)
      for(const t of [-1,1]){
        const a=y-.77+.39*t,b=y-.77-.39*t
        const u=x+s*.05
        f.poly([u,a,l],[u,b,h],[u,b+.096,h],[u,a+.096,l],wood)
        f.poly([u,a+.096,l],[u,b+.096,h],[u,b,h],[u,a,l],wood)
      }
    }
    f.box(x,y-.22,.163,.09,far,far-mid,wood,true)
  }
  for(const d of rows)for(const offset of columns){
    const x=axis+offset,base=height(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)
    f.box(x,base-.26,.13,tableTop+.26,d+.065,.13,wood,true)
    f.box(x,base+tableTop-.06,pair.width,.06,d+pair.depth/2,pair.depth,0x775134,true)
    for(const {u,y:h} of pair.chairs){
      const dark=0x30292a
      f.box(x+u,base+h-.06,.45,.06,d+.23,.46,dark,true)
      f.box(x+u+Math.sign(u)*.2,base+h,.05,.44,d+.23,.46,dark,true)
      for(const side of [-1,1])for(const end of [-1,1])f.box(x+u+side*.19,base-.24,.032,h+.24,d+end*.19,.032,dark,true)
    }
  }
}
