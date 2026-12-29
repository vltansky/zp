import {Face,type Vertex} from './masonry.ts'
import {bar,cellar,chairs,hall,partitions,passage} from './virnyiPlan.ts'
import type {Point} from './types.ts'

const iron=0x29282b,cream=0xffdfa8,wood=0x492219,gold=0xe8ad45,teal=0x146052,red=0x9c1821,blue=0x379ede
const {roof,left,half,front}=cellar

// IMG_2484 looks from the stair landing towards the short return.
export function lounge(f:Face,g:Face,at:(s:number,d:number)=>Point,y:number,lod:number){
  f.box((left-half)/2,y,-half-left,roof,-front,.1,wood,true)
  for(const [l,r,a,b] of partitions)f.box((l+r)/2,y,r-l,roof,-a,b-a,0x935636,true)
  if(lod)return
  const {start,end,r}=passage,x=(start+end)/2
  g.panel(5.825,y,7.45,roof,3.125,0xb58256,g.batches.brick,1.5,.65)
  for(const side of [-1,1]){
    const d=bar.d+side*r
    const rail=new Face(at(side<0?end:start,d),at(side<0?start:end,d),f.batches)
    const w=rail.length
    rail.box(w/2,y,w,1.17,0,.075,wood,true)
    rail.box(w/2,y+1.16,w,.06,.021,.12,0x28161b,true)
    rail.panel(w/2,y+.75,w,.39,.005,red)
    for(const h of [.76,1.11])rail.panel(w/2,y+h,w,.017,.01,gold)
    for(let i=0;i<4;i++){
      const c=w*(i+.5)/4,h=y+.946
      for(const sign of [-1,1]){
        rail.panel(c+sign*.087,h-.036,.086,.072,.015,blue)
        rail.panel(c-.036,h+sign*.087-.044,.072,.088,.015,blue)
        rail.panel(c+sign*.143,h+sign*.095,.06,.043,.015,0x81b32f)
      }
      rail.panel(c,h-.043,.086,.086,.019,gold)
    }
  }
  for(const side of [-1,1]){
    const d=bar.d+side*(r+.07)
    f.box(end,y,.19,roof,.07-d,.14,0x885338,true)
    f.box(x,y+2.31,end-start,.25,.07-d,.14,red,true)
    for(let i=0;i<8;i++)f.box(start+.08+i*.15,y+2.305,.025,.012,.017-d,.034,gold)
  }
  const point=(a:number,r:number):Vertex=>[x+r*Math.cos(a),y+roof-.057,-bar.d+r*Math.sin(a)]
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=a+Math.PI/8
    f.glow(point(a,0),point(a,i%2?.26:.59),point(b,i%2?.59:.26),point(b,0),i%2?red:gold)
    f.glow(point(a,.59),point(a,.62),point(b,.62),point(b,.59),blue)
    f.glow(point(a,.625),point(a,i%2?.65:.70),point(b,i%2?.70:.65),point(b,.625),gold)
  }
  // Behind the partition, pale chairs with bent arms face low tables.
  for(let i=0;i<16;i++){
    const d=.218+i*.173
    f.box((hall-half)/2,y+.001,-half-hall,.008,-d,.173,i%2?0xb77e46:0xc89255)
    f.box((hall-half)/2,y+roof-.025,-half-hall,.025,-d,.167,i%2?0xe0c988:0xd4b775)
  }
  // IMG_2498. The curtain is opposite the light chairs and carved dividers.
  for(let i=0;i<35;i++)g.box(9.4-i*.207,y,.204,roof,2.974-(i%2)*.06,.085,i%2?0x8b1922:0x64171b,true)
  g.box(5.82,y,7.42,roof,3,.025,0x661b1a,true)
  const endWall=new Face(at(hall,.13),at(hall,3),f.batches)
  endWall.panel(1.42,y,2.8,roof,.014,0x9aa675)
  endWall.box(1.35,y+1.34,1.21,.73,.085,.06,wood,true)
  endWall.lightStrip(1.35,y+1.4,1.09,.61,.09,0x82acc0)
  g.panel(5.82,y,7.42,roof,.23,0xd3c992)
  for(let i=0;i<12;i++){
    const a=9.13-i*.6
    for(let j=0;j<2;j++){
      const h=y+1.64+j*.58
      for(const [r,d,col] of [[.29,.234,0xf8df9a],[.254,.239,0x91a87d]])
        g.poly([a-r,h,d],[a,h-r,d],[a+r,h,d],[a,h+r,d],col)
    }
  }
  for(let i=0;i<5;i++)f.box(-9.21+i*1.71,y+roof-.115,.12,.084,-.23,2.7,0xffe9c3,true)
  for(const c of chairs){
    f.box(c,y,1.99,1.28,-.25,.12,0xe7cd8c,true)
    g.panel(-c,y+1.02,1.99,.22,.374,0x202d65)
    for(let i=-4;i<=4;i++)g.panel(-c+i*.212,y+1.074,.105,.106,.378,gold)
    for(const side of [-1,1]){
      f.box(c+side*.91,y,.065,1.16,-.28,1.28,0xe6c07d,true)
      f.box(c+side*.91,y+1.16,.076,.055,-.28,1.28,teal,true)
      for(let j=0;j<6;j++)f.box(c+side*.91,y+1.216,.065,.088,-.31-j*.205,.082,gold,true)
      const a=c+side*.53
      f.box(a,y+.4,.46,.096,-.47,.86,0xf5d89a,true)
      f.box(a+side*.2,y+.42,.088,.55,-.47,.86,0xe1c189,true)
      for(const d of [.51,1.25]){
        f.box(a,y+.64,.48,.055,-d,.052,gold,true)
        for(const s of [-1,1])f.box(a+s*.195,y,.042,.65,-d,.042,0xc99850,true)
      }
    }
    f.box(c,y+.65,.64,.068,-.37,1.07,0xe5b963,true)
    f.box(c,y+.719,.41,.009,-.37,1.07,0xa97737,true)
    f.box(c,y,.105,.65,-.84,.1,wood,true)
    f.box(c,y+1.92,.02,roof-1.92,-.82,.02,wood,true)
    for(let i=0;i<10;i++){
      const shade=(j:number,r:number,h:number):Vertex=>[c+r*Math.sin(j*Math.PI/5),y+h,-.87+r*Math.cos(j*Math.PI/5)]
      f.poly(shade(i,.24,1.87),shade(i+1,.24,1.87),shade(i+1,.13,2.14),shade(i,.13,2.14),i%2?0x442718:0x986137)
      f.glow(shade(i,0,1.87),shade(i,.24,1.87),shade(i+1,.24,1.87),shade(i,0,1.87),0xffd77e)
    }
  }
  serviceWing(f,g,at,y)
}

// The visitor places both smoking rooms and the WC on one corridor.
// Their fittings are inferred. The mirror, tiled wash area and cubicles
// follow the inspection and 061.ua rather than a measured utility plan.
function serviceWing(f:Face,g:Face,at:(s:number,d:number)=>Point,y:number){
  for(const c of [-11.69,-10.29]){
    f.box(c,y+.93,1.13,.074,-.22,.42,wood,true)
    f.box(c,y+1.01,.22,.048,-.39,.18,0x48504c,true)
    g.panel(-c,y,1.24,roof,.224,0x865438,f.batches.brick,1.4,.67)
    f.box(c,y+1.87,.71,.48,-.25,.094,0x64645e,true)
    for(let i=0;i<7;i++)g.panel(-c,y+1.9+i*.059,.63,.022,.35,iron)
    for(const side of [-1,1])f.box(c+side*.43,y,.044,.93,-.49,.044,iron,true)
    f.box(c,y+2.46,.52,.16,-1.36,.16,cream,true)
    g.lightStrip(-c,y+2.47,.48,.11,1.524,0xffe9b0)
    f.box(c,y+2.06,1,roof-2.06,-3.05,.12,wood,true)
    f.panel(c,y+2.15,.59,.32,-3.044,teal)
    const reverse=new Face(at(c,3.18),at(c-1,3.18),f.batches)
    reverse.panel(0,y+2.12,.62,.36,0,teal)
    reverse.panel(-.05,y+2.23,.335,.058,.006,cream)
    reverse.panel(.152,y+2.23,.049,.058,.006,red)
    for(let i=0;i<3;i++)reverse.panel(.064+i*.063,y+2.32,.02,.09,.006,cream)
  }
  // Continue the dark wainscot and pale trim into the corridor.
  for(const [a,b,d] of [[10.94,12.4,4.586],[9.61,10.91,6.435]]){
    f.panel(-(a+b)/2,y,b-a,.96,-d,wood)
    f.panel(-(a+b)/2,y+.96,b-a,.052,-d+.003,gold)
  }
  for(const [a,b,d] of [[.24,3.05,10.88],[.24,3.05,9.64],[4.71,6.41,9.64]]){
    const side=new Face(at(-d,b),at(-d,a),f.batches)
    side.panel((b-a)/2,y,b-a,roof,.018,0xbd9670,side.batches.brick,1.25,.8)
    side.panel((b-a)/2,y,b-a,.94,.022,wood)
    side.panel((b-a)/2,y+.94,b-a,.04,.026,gold)
  }
  const wc=new Face(at(left,4.71),at(left,6.44),f.batches)
  wc.panel(.86,y,1.72,roof,.008,0xa59c87,wc.batches.brick,1,.5)
  wc.box(.41,y+1.08,.68,.94,.06,.04,0xc5ced0,true)
  wc.panel(.41,y+1.13,.59,.84,.066,0x678890)
  wc.lightStrip(.41,y+2.09,.66,.082,.09,0xfff1cd)
  wc.box(.41,y+.7,.64,.15,.56,.52,0xf1e8ce,true)
  wc.box(.41,y+.85,.44,.009,.49,.29,0x92abb2,true)
  wc.box(.41,y+.85,.045,.19,.155,.045,iron,true)
  wc.box(.41,y+1.01,.045,.036,.283,.14,iron,true)
  wc.box(1.31,y,.34,.39,.64,.47,0xe1ded5,true)
  wc.box(1.31,y+.39,.41,.056,.7,.54,cream,true)
  wc.box(1.31,y+.446,.31,.012,.64,.38,iron,true)
  wc.box(1.31,y+.39,.42,.56,.18,.16,0xf1ead8,true)
  wc.box(.74,y+1.08,.124,.22,.11,.09,0xe7daba,true)
  wc.panel(.74,y+1.13,.073,.095,.113,teal)
  wc.box(1.32,y+1.69,.52,.36,.076,.06,iron,true)
  for(let i=0;i<6;i++)wc.panel(1.32,y+1.72+i*.055,.45,.018,.079,0x939788)
  wc.box(.86,y,.055,2.04,.76,.74,0x6a4631,true)
  const door=new Face(at(-10.9,6.04),at(-10.9,4.98),f.batches)
  door.box(.53,y+2.04,1.06,roof-2.04,0,.13,wood,true)
  door.panel(.53,y+2.12,.64,.34,.01,teal)
  for(const side of [-1,1]){
    const a=.53+side*.13
    door.panel(a,y+2.35,.061,.061,.016,cream)
    door.panel(a,y+2.22,side<0?.082:.116,.114,.016,cream)
    for(const leg of [-1,1])door.panel(a+leg*.029,y+2.16,.021,.065,.016,cream)
  }
  for(const d of [3.9,5.8])f.box(-10.24,y+2.49,.41,.12,-d,.24,cream,true)
}
