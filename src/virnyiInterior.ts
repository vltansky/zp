import {lounge} from './virnyiLounge.ts'
import {Face,type Vertex} from './masonry.ts'
import {bar,booths,cellar,drop,end,passage,runs,stools} from './virnyiPlan.ts'
import type {Point} from './types.ts'

const oak=0x542d20,red=0x902b28,leather=0x372127,iron=0x262322,cream=0xe2bb70,brass=0xba8653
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
  lounge(f,g,at,base,lod)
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
  if(lod)return
  for(let i=0;i<23;i++){
    const d=3.27+i*.37
    const edge=d<end? -half:right
    f.box((left+edge)/2,base+roof-.024,edge-left,.024,-d,.027,0x311619)
    for(const s of [-7.32,-4.8,-2.28])f.box(s,base+roof-.03,.028,.008,-d,.03,brass)
  }
  // Hairline joints run through the dark diamond inlays along the aisle.
  for(let j=0;j<7;j++)f.box(-4.68,base+.001,10.2,.002,-5.83-j*.49,.009,0x9c7349)
  for(let i=0;i<18;i++)f.box(-9.53+i*.57,base+.001,.009,.002,-5.83,2.95,0x9c7349)
  for(let j=0;j<7;j++)for(let i=0;i<18;i++){
    const s=-9.53+i*.57,d=5.83+j*.49,h=base+.005
    f.poly([s-.081,h,-d],[s,h,.081-d],[s+.081,h,-d],[s,h,-d-.081],iron)
  }
  for(const d of [6.43,7.83]){
    for(const s of [-7.32,-4.8,-2.28]){
      f.box(s,base+roof-.101,.23,.1,-d,.23,brass,true)
      f.box(s,base+roof-.148,.15,.047,-d-.04,.15,cream,true)
      const h=base+roof-.15
      f.glow([s-.078,h,-d-.196],[s+.078,h,-d-.196],[s+.078,h,-d-.04],[s-.078,h,-d-.04],0xffdf96)
    }
  }
  // The far end in IMG_2466 has green panes and a gold diamond grille.
  const screen=new Face(at(left,5.76),at(left,8.85),wall.batches)
  screen.panel(1.55,base+.13,2.96,2.31,.035,0x184437)
  for(let i=0;i<=6;i++)screen.panel(.08+i*.49,base+.13,.038,2.32,.05,oak)
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    const a=.325+i*.49,h=base+.41+j*.57
    for(const [r,d,tone] of [[.239,.056,brass],[.206,.061,0x163429]])
      screen.poly([a-r,h,d],[a,h-r*1.14,d],[a+r,h,d],[a,h+r*1.14,d],tone)
  }
  duct(g,base)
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
  // Cool strips separate the glass racks from the wooden back bar.
  for(const a of [x-1.1,x+1.1]){
    f.box(a,y+1.18,1.44,.052,-10.22,.41,brass,true)
    f.lightStrip(a,y+1.232,1.44,.048,-10.214,0xc9f7ff)
    for(let i=0;i<11;i++){
      const u=a+(i-5)*.121
      f.panel(u,y+1.285,.089,.135,-10.2,0x93bfd2)
      f.panel(u-.022,y+1.297,.014,.117,-10.191,0xe4faff)
      f.panel(u,y+1.415,.1,.012,-10.19,cream)
    }
  }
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
  // Open shelving on the return behind the case. Use coloured silhouettes
  // instead of reproducing any of the printed bottle labels.
  for(const x of [-3.09,-1.74]){
    f.box(x,y+.63,1.35,1.57,-11.34,.36,oak,true)
    f.panel(x,y+.69,1.27,1.45,-11.33,0x362527)
    for(let i=0;i<3;i++){
      const h=y+.72+i*.46
      f.lightStrip(x,h,1.27,.032,-11.29,0x9ae8ff)
      for(let j=0;j<9;j++){
        const u=x+(j-4)*.133,tint=[0x266553,0xb96522,0x8aa7af,0x643326][(j+3*i)%4]
        f.panel(u,h+.034,.096,.24,-11.3,tint)
        f.panel(u,h+.27,.042,.094,-11.3,tint)
        f.panel(u,h+.075,.092,.093,-11.28,j%2?cream:0xf0e5d4)
      }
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

// March 2015 VCube photo. Circular vents above the lamps, a continuous
// steel duct and cylindrical glassware in the illuminated service recess.
function duct(g:Face,y:number){
  const h=y+roof-.19
  const point=(x:number,a:number):Vertex=>[x,h+.155*Math.sin(a),4.06+.155*Math.cos(a)]
  const l=-passage.x-passage.r,r=-passage.x+passage.r
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,b=a+Math.PI/6
    for(const [start,end] of [[1,l],[r,9.7]]){
      g.poly(point(start,a),point(end,a),point(end,b),point(start,b),j%2?0x7a5c44:0x684d3c)
      const x=start===1?end:start,c:Vertex=[x,h,4.06]
      g.poly(c,point(x,start===1?b:a),point(x,start===1?a:b),c,iron)
    }
  }
  for(let i=0;i<14;i++){
    const x=1.36+i*.61
    if(x>l-.11&&x<r+.11)continue
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5,b=a+Math.PI/5
      const rim=(t:number,r:number,d:number):Vertex=>[x+r*Math.cos(t),h+r*Math.sin(t),d]
      g.poly(rim(a,.093,4.23),rim(a,.106,4.23),rim(b,.106,4.23),rim(b,.093,4.23),brass)
      g.poly(rim(a,0,4.228),rim(a,.093,4.228),rim(b,.093,4.228),rim(b,0,4.228),iron)
    }
  }
}

function booth(g:Face,x:number,y:number){
  const green=0x1c4934
  for(const side of [-1,1]){
    const s=x+side*.87
    g.box(s,y,.59,.46,5.58,2.36,leather,true)
    g.box(s+side*.224,y+.46,.16,.85,5.59,2.36,leather,true)
    g.box(s+side*.328,y,.071,1.46,5.7,2.52,oak,true)
    g.box(s+side*.328,y+1.44,.104,.075,5.72,2.52,brass,true)
    g.box(s,y+1.74,.17,.25,3.36,.19,iron,true)
    g.lightStrip(s,y+1.77,.14,.17,3.37,0xffecd1)
    // Short rails along each bench leave the centre of the table visible.
    const u=x+side*.84
    for(const h of [.23,1.02])g.box(u,y+h,.69,.046,5.724,.052,green,true)
    for(let j=-2;j<=2;j++){
      const a=u+j*.16
      g.box(a,y+.04,.035,1.07,5.72,.037,green,true)
      g.box(a,y+1.086,.066,.069,5.735,.067,brass,true)
      for(const h of [.35,.86])g.box(a,y+h,.055,.056,5.731,.058,0x83663b,true)
    }
    for(let j=0;j<4;j++){
      const a=u+(j-1.5)*.16
      const h=y+.612
      const tip=(i:number,r:number):Vertex=>[a+.082*r*Math.cos(i*Math.PI/2),h+.186*r*Math.sin(i*Math.PI/2),5.746]
      for(let i=0;i<4;i++)g.poly(tip(i,1),tip(i+1,1),tip(i+1,.79),tip(i,.79),green)
    }
    g.box(s,y+.46,.54,.042,5.597,2.34,0x542b1d,true)
  }
  const post=x+.54
  g.box(post,y,.036,1.91,5.68,.036,green,true)
  g.box(x,y+.73,.84,.073,5.49,1.82,oak,true)
  g.box(x,y,.19,.73,4.68,.24,iron,true)
  for(const side of [-1,1]){
    const d=4.58+side*.54
    g.box(x,y+.804,.86,.005,d+.167,.334,0xb5783e)
    for(let j=-5;j<=5;j++){
      const a=x+j*.073
      g.box(a,y+.809,.032,.002,d+.163,.326,0x63351c)
      g.box(a,y+.812,.062,.002,d+.027,.054,0xe8ad58)
    }
  }
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,b=a+Math.PI/8
    const shade=(angle:number,r:number,h:number):Vertex=>[post+r*Math.sin(angle),y+h,5.62+r*Math.cos(angle)]
    g.poly(shade(a,.29,1.7),shade(b,.29,1.7),shade(b,.134,2.18),shade(a,.134,2.18),j%2?0xc72b22:0x94141a)
    g.poly(shade(a,.3,1.67),shade(b,.3,1.67),shade(b,.29,1.7),shade(a,.29,1.7),0x63131b)
  }
  g.lightStrip(post,y+1.62,.094,.088,5.69,0xffb763)
  g.panel(x,y+1.14,1.03,1.12,3.14,brass)
  for(let j=0;j<6;j++)for(let i=0;i<5;i++)
    g.panel(x+(i-2)*.19,y+1.19+j*.17,.181,.16,3.15,[cream,0x64777a,oak,0xb08065][(i*j+j+i*i)%4])
  // A repeating red and black cross-stitch pattern on the tiled panels.
  const c=x+.85
  g.panel(c,y+.91,.71,1.49,3.14,0xffefd2)
  for(let j=0;j<17;j++)for(let i=-3;i<=3;i++){
    const k=Math.abs(i),a=Math.abs(j%8-4)
    if(k===a||k+a===4||k===3)g.panel(c+i*.091,y+.96+j*.082,.076,.071,3.15,k===3||a===0?iron:red)
  }
}
