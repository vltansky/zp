import {Face} from './masonry.ts'
import {bar,booths,cellar,drop,end,runs,stools} from './virnyiPlan.ts'
import type {Point} from './types.ts'

const oak=0x542d20,red=0x902b28,leather=0x372127,iron=0x262322,cream=0xe5cb98,brass=0xba8653
const {left,right,front,back,roof,start,steps,tread,rise,landing,half}=cellar

// 061.ua, 10 June 2016, DSC_5974–5985 and DSC_6007. Construct in the
// door frame and its reverse so the room never stamps shadows on OVAL.
export function virnyiInterior(wall:Face,x:number,sill:number,lod:number){
  const at=(s:number,d=0):Point=>[wall.x+(x+s)*wall.u+d*wall.v,wall.z+(x+s)*wall.v-d*wall.u]
  const f=new Face(at(0),at(1),wall.batches),g=new Face(at(0),at(-1),wall.batches)
  const base=sill-drop,mid=(left+right)/2,span=right-left
  const stone=0x895839
  f.box(mid,base-.12,span,.12,-front,back-front,cream,true)
  f.box(mid,base,span,roof,-back,.1,stone)
  f.box(left-.05,base,.1,roof,-front,back-front,stone)
  f.box(right+.05,base,.1,roof,-front,back-front,stone)
  f.box(mid,base+roof,span,.12,-end,back-end,oak)
  f.box((left-half)/2,base+roof,-half-left,.12,-front,end-front,oak)
  f.box((left-half)/2,base,-half-left,roof,-front,3.12-front,stone,true)
  f.box(0,sill+2.09,2*half,.12,-front,end-front,oak)
  f.box(0,base+roof,2*half,sill+2.1-base-roof,-end,.1,oak)
  for(const side of [-1,1]){
    f.box(side*(half+.055),base,.11,drop+2.1,-front,end-front,stone,true)
    f.box(side*.744,sill,.19,2.1,.02,.18,oak,true)
  }
  f.box(0,sill-.16,2*half,.16,.04,start+.04,oak,true)
  f.box(0,sill-steps*rise-.16,2*half,.16,-start-steps*tread,landing,oak,true)
  for(const [k,a] of runs.entries()){
    const y=sill-k*steps*rise
    for(let j=0;j<steps;j++){
      const h=y-rise*(j+1),d=a+j*tread
      f.box(0,h-rise,2*half,rise,-d,tread,oak,true)
      f.box(0,h-.025,2*half,.025,.008-d,.034,brass)
      if(j%2===0)f.box(-.74,h,.032,.94,-d,.032,iron,true)
    }
    const rail=y+.84,last=rail-steps*rise,b=a+steps*tread
    for(const s of [-.77,-.71]){
      f.poly([s,rail,-a],[s,last,-b],[s,last+.06,-b],[s,rail+.06,-a],iron)
      f.poly([s,rail+.06,-a],[s,last+.06,-b],[s,last,-b],[s,rail,-a],iron)
    }
    f.poly([-.77,rail+.06,-a],[-.71,rail+.06,-a],[-.71,last+.06,-b],[-.77,last+.06,-b],brass)
    f.box(.75,y+1.47,.18,.28,-a,.13,iron,true)
    f.lightStrip(.75,y+1.49,.14,.21,-a+.008,0xffcf86)
  }
  // Only the masonry lining and furniture need close-range detail.
  const lining=(s:number,a:number,b:number,height:number)=>{
    const side=new Face(at(s,a),at(s,b),wall.batches)
    side.panel(side.length/2,base,side.length,height,.005,0xb08765,side.batches.basement,1.8,.7)
  }
  lining(-half,front,end,drop+2.09)
  lining(half,end,front,drop+2.09)
  lining(-half-.11,end,front,roof)
  lining(left,front,back,roof)
  lining(right,back,end,roof)
  f.panel(mid,base,span,roof,-back+.005,0x986548,f.batches.brick,2.4,.7)
  g.panel((half-left)/2,base,-half-left,roof,3.125,0xb08765,g.batches.basement,1.8,.65)
  if(lod)return
  for(let i=0;i<23;i++){
    const d=3.27+i*.37
    const edge=d<end? -half:right
    f.box((left+edge)/2,base+roof-.024,edge-left,.024,-d,.027,0x311619)
  }
  for(let j=0;j<7;j++)for(let i=0;i<18;i++){
    const s=-9.53+i*.57,d=5.83+j*.49,h=base+.005
    f.poly([s-.081,h,-d],[s,h,.081-d],[s+.081,h,-d],[s,h,-d-.081],iron)
  }
  for(const d of [6.43,7.83]){
    for(const s of [-7.32,-4.8,-2.28]){
      f.box(s,base+roof-.101,.23,.1,-d,.23,brass,true)
      f.box(s,base+roof-.148,.15,.047,-d-.04,.15,cream,true)
    }
  }
  counter(f,base)
  for(const s of booths)booth(g,-s,base)
}

function counter(f:Face,y:number){
  const {x,d,width,depth}=bar,z=depth/2-d
  f.box(x,y,width,1.06,z,depth,0x814731,true)
  f.box(x,y+1.06,width+.18,.094,z+.12,depth+.23,leather,true)
  f.panel(x,y+1.125,width+.18,.014,z+.121,brass)
  for(let j=1;j<9;j++)f.panel(x,y+j*.12,width,.009,z+.003,0xc18965)
  for(let j=-3;j<=3;j++)f.box(x+j,y,.12,1.06,z+.072,.075,oak)
  for(const s of stools){
    f.box(s,y+.69,.42,.073,-8.42,.42,leather,true)
    for(const side of [-.164,.164]){
      for(const a of [-.164,.164])f.box(s+side,y,.042,.69,-8.61+a,.042,iron,true)
      f.box(s,y+.22,.36,.032,-8.61+side,.032,brass,true)
    }
  }
  // Serving case, register, twin taps, refrigerator bays and hanging boards.
  f.box(x,y,2.76,1.26,-10.11,.5,iron,true)
  for(let j=0;j<12;j++){
    const h=y+1.26,s=x-.63+j*.108
    f.box(s,h,.072,.13,-10.23,.074,0x7799aa,true)
    f.panel(s,h+.11,.077,.016,-10.228,0xe8f4fc)
  }
  f.lightStrip(x,y+1.02,2.72,.23,-10.09,0xd8f8ff)
  f.box(-6.51,y+1.156,.68,.29,-9.23,.42,red,true)
  f.box(-5.48,y+1.156,.21,.14,-9.16,.21,iron,true)
  for(let j=0;j<6;j++)f.box(-5.55+j*.028,y+1.29,.014,.103+.029*(j%3),-9.19,.013,[cream,red,brass][j%3],true)
  for(const s of [-5.91,-5.78]){
    f.box(s,y+1.16,.04,.28,-9.26,.045,brass,true)
    f.box(s,y+1.39,.04,.06,-9.15,.18,cream,true)
  }
  for(const s of [-6.32,-5.33,-4.34]){
    f.box(s,y,.985,2.21,-11.21,.66,iron)
    f.panel(s,y+.14,.91,1.96,-11.2,0x445158)
    for(let i=0;i<5;i++){
      f.panel(s,y+.21+i*.36,.91,.035,-11.19,0xacb3af)
      for(let j=-3;j<=3;j++)f.panel(s+j*.116,y+.25+i*.36,.08,.24,-11.18,[0x85402b,cream,0x35412e][(j+i+3)%3])
    }
  }
  for(const s of [-4.93,-6.8]){
    f.box(s,y+1.87,1.08,.61,-9.43,.09,iron,true)
    f.panel(s,y+1.91,1,.52,-9.42,0x41535c)
    f.box(s,y+2.46,.045,.17,-9.45,.046,iron,true)
  }
  for(const s of [-3.86,-3.21]){
    f.box(s,y+2.49,.017,.14,-9.33,.016,brass,true)
    f.box(s,y+1.95,.63,.54,-9.32,.04,brass,true)
    f.lightStrip(s,y+1.98,.57,.48,-9.31,0xfff3cd)
    for(let j=0;j<4;j++)f.panel(s,y+2.04+j*.11,.43-j*.023,.028,-9.3,j%2?red:iron)
  }
}

function booth(g:Face,x:number,y:number){
  for(const side of [-1,1]){
    const s=x+side*.87
    g.box(s,y,.59,.46,5.58,2.36,leather,true)
    g.box(s+side*.224,y+.46,.16,.85,5.59,2.36,leather,true)
    g.box(s+side*.328,y,.071,1.46,5.7,2.52,red,true)
    g.box(s+side*.328,y+1.44,.104,.075,5.72,2.52,brass,true)
    g.box(s+side*.328,y,.094,roof,5.73,.1,red,true)
    for(let j=1;j<=9;j++)g.panel(s+side*.328,y+j*.26,.026,.026,5.731,cream)
    g.box(s,y+1.74,.17,.25,3.36,.19,iron,true)
    g.lightStrip(s,y+1.77,.14,.17,3.37,0xffecd1)
  }
  g.box(x,y+.73,.84,.073,5.49,1.82,oak,true)
  g.box(x,y,.19,.73,4.68,.24,iron,true)
  g.box(x,y+2.21,.022,.42,4.57,.024,iron,true)
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,b=a+Math.PI/4
    g.poly([x+.31*Math.sin(a),y+1.78,4.57+.31*Math.cos(a)],
      [x+.31*Math.sin(b),y+1.78,4.57+.31*Math.cos(b)],
      [x+.13*Math.sin(b),y+2.23,4.57+.13*Math.cos(b)],
      [x+.13*Math.sin(a),y+2.23,4.57+.13*Math.cos(a)],j%2?0xc72b22:0xa71d20)
  }
  g.lightStrip(x,y+1.72,.084,.12,4.57,0xffb763)
  g.panel(x,y+1.14,1.03,1.12,3.14,brass)
  for(let j=0;j<6;j++)for(let i=0;i<5;i++)
    g.panel(x+(i-2)*.19,y+1.19+j*.17,.181,.16,3.15,[cream,0x64777a,oak,0xb08065][(i*j+j+i*i)%4])
  // Red and black tile work alongside the framed photo mosaics.
  g.panel(x+1.1,y+.88,.42,1.61,3.14,cream)
  for(let j=0;j<12;j++){
    const s=x+1.1,h=y+.96+j*.128
    g.poly([s-.07,h,3.15],[s,h-.06,3.15],[s+.07,h,3.15],[s,h+.06,3.15],j%3?red:iron)
    for(const a of [-.147,.147])g.panel(s+a,h-.046,.054,.092,3.15,j%2?iron:red)
  }
}
