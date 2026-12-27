import {lounge} from './virnyiLounge.ts'
import {Face,type Vertex} from './masonry.ts'
import {bar,booths,cellar,drop,end,farBooths,passage,runs,stoolOffset,stools} from './virnyiPlan.ts'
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
  for(let i=0;i<26;i++){
    const d=3.27+i*.37
    const edge=d<end? -half:right
    f.box((left+edge)/2,base+roof-.024,edge-left,.024,-d,.027,0x311619)
    for(const s of [-7.32,-4.8,-2.28])f.box(s,base+roof-.03,.028,.008,-d,.03,brass)
  }
  // Continue the tile grid all the way around the island.
  const first=passage.end+.08,pitch=(bar.d-first)/5
  for(let j=0;j<=10;j++){
    const d=first+j*pitch,h=base+.005
    f.box(mid,base+.001,span,.002,-d,.009,0x9c7349)
    for(let i=-9;i<=9;i++){
      const s=mid+i*.57
      if(j===0)f.box(s,base+.001,.009,.002,-first,pitch*10,0x9c7349)
      f.poly([s-.081,h,-d],[s,h,.081-d],[s+.081,h,-d],[s,h,-d-.081],iron)
    }
  }
  for(const d of [bar.d-1.8,bar.d+1.8]){
    for(const s of [-7.32,-4.8,-2.28]){
      f.box(s,base+roof-.101,.23,.1,-d,.23,brass,true)
      f.box(s,base+roof-.148,.15,.047,-d-.04,.15,cream,true)
      const h=base+roof-.15
      f.glow([s-.078,h,-d-.196],[s+.078,h,-d-.196],[s+.078,h,-d-.04],[s-.078,h,-d-.04],0xffdf96)
    }
  }
  // The far end in IMG_2466 has green panes and a gold diamond grille.
  const screen=new Face(at(left,bar.d-1.55),at(left,bar.d+1.55),wall.batches)
  screen.panel(1.55,base+.13,2.96,2.31,.035,0x184437)
  for(let i=0;i<=6;i++)screen.panel(.08+i*.49,base+.13,.038,2.32,.05,oak)
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    const a=.325+i*.49,h=base+.41+j*.57
    for(const [r,d,tone] of [[.239,.056,brass],[.206,.061,0x163429]])
      screen.poly([a-r,h,d],[a,h-r*1.14,d],[a+r,h,d],[a,h+r*1.14,d],tone)
  }
  duct(g,base)
  for(const s of booths)booth(g,-s,base)
  // Reverse the frame about the bar axis so the opposite benches face it.
  const far=new Face(at(0,2*bar.d),at(1,2*bar.d),wall.batches)
  for(const s of farBooths)booth(far,s,base)
  const center=at(bar.x,bar.d)
  const nearSide=new Face(center,at(bar.x+1,bar.d),wall.batches)
  const farSide=new Face(center,at(bar.x-1,bar.d),wall.batches)
  island(nearSide,farSide,base)
}

// A single low island. Both serving edges face out into the room. Keep
// sightlines over the middle to the tables on the opposite side.
function island(f:Face,g:Face,y:number){
  const {width,depth}=bar,z=depth/2
  f.box(0,y,width-.18,1.06,z-.1,depth-.2,0x814731,true)
  f.box(0,y+1.06,width,.094,z,depth,leather,true)
  for(const side of [-1,1]){
    f.box(side*(width/2-.15),y,.115,1.06,z-.068,depth-.136,oak,true)
    f.box(side*(width/2-.046),y+1.12,.096,.014,z+.002,depth+.004,brass,true)
  }
  // Recessed cold case, glass rack and bottle shelves within the island.
  f.box(0,y+1.154,2.84,.255,.195,.39,iron,true)
  for(const face of [f,g]){
    const sign=face===f?1:-1
    face.panel(0,y+1.125,width,.014,z+.003,brass)
    for(let j=1;j<9;j++)face.panel(0,y+j*.12,width-.19,.009,z-.097,0xc18965)
    for(let j=-2;j<=2;j++)face.box(j*.95,y,.1,1.06,z-.044,.07,oak)
    for(const s of stools){
      const u=sign*(s-bar.x)
      face.box(u,y+.69,.42,.073,stoolOffset+.21,.42,leather,true)
      for(const a of [-.164,.164]){
        for(const b of [-.164,.164])face.box(u+a,y,.042,.69,stoolOffset+b+.021,.042,iron,true)
        face.box(u,y+.22,.36,.032,stoolOffset+a+.016,.032,brass,true)
      }
    }
    face.lightStrip(0,y+1.17,2.76,.216,.2,0xc9f7ff)
    for(let j=0;j<22;j++){
      const u=(j-10.5)*.12
      face.panel(u,y+1.187,.084,.157,.208,0x78a7b3)
      face.panel(u-.021,y+1.2,.014,.117,.213,0xe4faff)
      face.panel(u,y+1.344,.092,.012,.213,cream)
    }
    for(let j=0;j<9;j++){
      const u=(j-4)*.135
      face.box(u,y+1.41,.091,.19,.149,.087,[0x266553,0xb96522,0x8aa7af,0x643326][j%4],true)
      face.box(u,y+1.6,.038,.074,.123,.038,iron,true)
      face.panel(u,y+1.45,.083,.076,.151,j%2?cream:0xf0e5d4)
    }
  }
  f.box(-1.98,y+1.154,.61,.29,.31,.48,red,true)
  for(const s of [1.79,1.99]){
    f.box(s,y+1.154,.055,.33,.04,.07,brass,true)
    f.box(s,y+1.44,.06,.059,.19,.36,cream,true)
  }
  // The screens are visible from the floral passage on the 2015 site.
  for(const s of [-1.89,-.77]){
    f.box(s,y+1.87,1.06,.61,.055,.11,iron,true)
    f.panel(s,y+1.91,.98,.52,.06,0x41535c)
    g.panel(-s,y+1.91,.98,.52,.06,0x41535c)
    f.box(s,y+2.48,.045,roof-2.48,.023,.046,iron,true)
  }
  for(const s of [.56,1.24]){
    f.box(s,y+2.49,.017,roof-2.49,.016,.032,brass,true)
    f.box(s,y+1.95,.63,.54,.023,.046,brass,true)
    f.lightStrip(s,y+1.98,.57,.48,.028,0xfff3cd)
    for(let j=0;j<4;j++)f.panel(s,y+2.04+j*.11,.43-j*.023,.028,.032,j%2?red:iron)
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
