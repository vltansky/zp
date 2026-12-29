import {cellarLight,tileFloor} from './virnyiFinish.ts'
import {lounge} from './virnyiLounge.ts'
import {Face,type Vertex} from './masonry.ts'
import {bar,booths,cellar,drop,end,streetD,toFacade,farBooths,hall,runs,stoolOffset,stools} from './virnyiPlan.ts'
import type {Point} from './types.ts'

const oak=0x542d20,red=0x902b28,leather=0x372127,iron=0x262322,cream=0xe2bb70,brass=0xba8653
const {left,right,front,back,roof,start,steps,tread,rise,landing,half}=cellar

// 061.ua, 10 June 2016, DSC_5974–5985 and DSC_6007. Construct in the
// door frame and its reverse so the room never stamps shadows on OVAL.
export function virnyiInterior(wall:Face,x:number,sill:number,lod:number){
  // Build in plan coordinates. Reflect only this room's new faces into
  // the façade frame, reversing winding to keep the visible sides intact.
  const {plain,timber,brick,basement,sign}=wall.batches
  const slices=[plain,timber,brick,basement,sign].map(buf=>({
    buf,vertex:buf.positions.length,index:buf.indices.length
  }))
  const origin=new Face([0,0],[1,0],wall.batches)
  buildCellar(origin,sill,lod)
  for(const {buf,vertex,index} of slices){
    const {positions:p,indices:t}=buf
    for(let i=vertex;i<p.length;i+=3){
      const [w,h]=toFacade(p[i],-p[i+2])
      p[i]=wall.x+(x+w)*wall.u+h*wall.v
      p[i+2]=wall.z+(x+w)*wall.v-h*wall.u
    }
    for(let i=index;i<t.length;i+=3)[t[i],t[i+1]]=[t[i+1],t[i]]
  }
}

function buildCellar(wall:Face,sill:number,lod:number){
  const at=(s:number,d=0):Point=>[s,-d]
  const f=new Face(at(0),at(1),wall.batches),g=new Face(at(0),at(-1),wall.batches)
  const base=sill-drop,mid=(left+right)/2,span=right-left
  const illuminate=cellarLight(f,base)
  const stone=0x895839
  f.box(mid,base-.12,span,.12,-front,back-front,cream,true)
  f.box(mid,base,span,roof,-back,.1,stone)
  f.box(left-.05,base,.1,roof,-front,back-front,stone)
  f.box(right+.05,base,.1,roof,-end,back-end,stone,true)
  f.box(mid,base+roof,span,.12,-end,back-end,oak)
  f.box((left-half)/2,base+roof,-half-left,.12,-front,end-front,oak)
  lounge(f,g,at,base,lod)
  f.box(0,sill+2.09,2*half,.12,-front,end-front,oak)
  f.box(0,base+roof,2*half,sill+2.1-base-roof,-end,.1,oak)
  const nearJamb=streetD-cellar.door,farJamb=streetD+cellar.door
  f.box(-half-.055,base,.11,drop+2.1,-front,end-front,stone,true)
  for(const [a,b] of [[front,nearJamb],[farJamb,end]])
    f.box(half+.095,base,.19,drop+2.1,-a,b-a,stone,true)
  // Close the end opposite the stairs, leaving only the side entrance.
  f.box(0,base,2*half,drop+2.1,-front,.1,stone,true)
  f.box(0,sill-.16,2*right,.16,-front,start-front,oak,true)
  g.panel(0,sill,2*half,2.09,front+.105,0xac7955,g.batches.brick,1.5)
  g.lightStrip(0,sill+1.78,.69,.08,front+.115,0xffca79)
  f.box(0,sill-steps*rise-.16,2*half,.16,-start-steps*tread,landing,oak,true)
  for(const [k,a] of runs.entries()){
    const y=sill-k*steps*rise
    for(let j=0;j<steps;j++){
      const h=y-rise*(j+1),d=a+j*tread
      f.box(0,h-rise,2*half,rise,-d,tread,oak,true)
      // The tread itself hides a flush strip when viewed from above.
      f.box(0,h-.019,2*half,.024,.008-d,.039,brass)
      f.box(0,h+.002,1.24,.004,-d-.035,tread-.04,j%2?0x824635:0x72372d)
      if(j%2===0)f.box(-.74,h,.032,.94,-d,.032,iron,true)
    }
    const rail=y+.84,last=rail-steps*rise,b=a+steps*tread
    for(const s of [-.77,-.71]){
      f.poly([s,rail,-a],[s,last,-b],[s,last+.06,-b],[s,rail+.06,-a],iron)
      f.poly([s,rail+.06,-a],[s,last+.06,-b],[s,last,-b],[s,rail,-a],iron)
    }
    f.poly([-.77,rail+.06,-a],[-.71,rail+.06,-a],[-.71,last+.06,-b],[-.77,last+.06,-b],brass)
    f.box(.75,y+1.22,.18,.28,-a-.64,.13,iron,true)
    f.lightStrip(.75,y+1.24,.14,.21,-a-.632,0xffcf86)
  }
  // Only the masonry lining and furniture need close-range detail.
  const lining=(s:number,a:number,b:number,height:number)=>{
    const side=new Face(at(s,a),at(s,b),wall.batches)
    side.panel(side.length/2,base,side.length,height,.005,0xb08765,side.batches.basement,1.8,.7)
  }
  lining(-half,front,end,drop+2.09)
  lining(half,end,farJamb,drop+2.09)
  lining(half,nearJamb,front,drop+2.09)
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
  tileFloor(f,base)
  for(const d of [bar.d-1.8,bar.d+1.8]){
    for(const s of [-7.32,-4.8,-2.28]){
      f.box(s,base+roof-.101,.23,.1,-d,.23,brass,true)
      f.box(s,base+roof-.148,.15,.047,-d-.04,.15,cream,true)
      const h=base+roof-.15
      f.glow([s-.078,h,-d-.196],[s+.078,h,-d-.196],[s+.078,h,-d-.04],[s-.078,h,-d-.04],0xffdf96)
    }
  }
  // Both booth rows face the working bar. Shorten the benches at the
  // aisle, retaining the back wall and photo panels at their original depth.
  duct(g,base)
  for(const s of booths)booth(g,-s,base)
  const far=new Face(at(0,2*bar.d),at(1,2*bar.d),wall.batches)
  for(const s of farBooths)booth(far,s,base)
  const center=at(bar.x,bar.d)
  const nearSide=new Face(center,at(bar.x+1,bar.d),wall.batches)
  const farSide=new Face(center,at(bar.x-1,bar.d),wall.batches)
  serviceBar(nearSide,farSide,base)
  const across=new Face(at(bar.x+bar.width/2,bar.d),at(bar.x+bar.width/2,bar.d+1),f.batches)
  across.panel(0,base+.06,1.16,.96,.012,0xa46c3d,f.batches.brick,1.12,.57)
  across.panel(0,base+.984,1.16,.075,.017,oak,f.batches.timber,1.1)
  across.lightStrip(0,base+1.035,1.16,.014,.021,0xffb857)
  across.panel(0,base+1.064,2.12,.085,.009,0x663522,f.batches.timber,1.2)
  for(const s of [-.55,.55])across.box(s,base,.065,1.06,.049,.046,oak,true)
  performanceEnd(new Face(at(hall,bar.d),at(hall,bar.d+1),f.batches),base)
  illuminate()
}

// IMG_2479 and DSC_5975. Two customer ledges flank an open service
// lane. A short tiled return faces the entrance. Staff enter by the coolers.
function serviceBar(f:Face,g:Face,y:number){
  const {width,depth,rim}=bar,z=depth/2
  f.box(width/2-rim/2,y,rim,1.06,z-rim,depth-2*rim,0x865033,true)
  f.box(width/2-rim/2,y+1.06,rim,.095,z-rim,depth-2*rim,leather,true)
  for(let i=1;i<9;i++)f.box(width/2,y+i*.12,.009,.008,z-rim,depth-2*rim,brass)
  // Raised register and glass jars on the short return beneath the screens.
  f.box(2.02,y+1.155,.34,.26,.16,.43,iron,true)
  f.box(2.04,y+1.415,.25,.042,.12,.36,0x889393,true)
  for(let i=0;i<4;i++){
    f.box(2.04,y+1.155,.072,.15,.55-i*.076,.07,0x8fa9b0,true)
    f.box(2.04,y+1.305,.078,.012,.55-i*.076,.073,brass,true)
  }
  for(const face of [f,g]){
    face.box(0,y,width-.12,1.06,z-.1,rim-.1,0x814731,true)
    face.box(0,y+1.06,width,.094,z,rim,leather,true)
    face.box(0,y+.82,width-.16,.065,z-rim,.12,0xaabcc0,true)
    face.box(0,y+.27,width-.16,.04,z-rim,.12,0x527070,true)
    const inside=face===f?g:f
    inside.lightStrip(0,y+.96,width-.24,.038,rim-z+.002,0xa4ecff)
    for(let i=0;i<15;i++){
      const u=(i-7)*.22
      inside.box(u,y+.31,.098,.22,rim-z+.11,.09,[0x266553,0xb96522,0x8aa7af,0x643326][i%4],true)
      inside.box(u,y+.53,.038,.091,rim-z+.08,.038,iron,true)
      inside.panel(u,y+.38,.082,.075,rim-z+.113,cream)
    }
    const sign=face===f?1:-1
    face.panel(0,y+.025,width-.13,1.023,z-.096,0x986343,f.batches.brick,1.23,.46)
    face.panel(0,y+1.06,width,.09,z+.002,0x593123,f.batches.timber,1.25)
    face.lightStrip(0,y+1.021,width-.13,.013,z-.034,0xffbd66)
    face.panel(0,y+1.125,width,.014,z+.003,brass)

    for(let j=-2;j<=2;j++)face.box(j*.95,y,.1,1.06,z-.044,.07,oak)
    for(const s of stools){
      const u=sign*(s-bar.x)
      face.box(u,y+.69,.42,.073,stoolOffset+.21,.42,leather,true)
      face.panel(u,y+.694,.42,.052,stoolOffset+.214,0x693727,f.batches.timber,.73)
      face.box(u,y+.762,.39,.021,stoolOffset+.195,.39,0x552e29,true)
      for(const a of [-.164,.164]){
        for(const b of [-.164,.164])face.box(u+a,y,.042,.69,stoolOffset+b+.021,.042,iron,true)
        face.box(u,y+.22,.36,.032,stoolOffset+a+.016,.032,brass,true)
      }
    }
    // Upside-down glasses under the cool shelf lighting.
    for(let i=0;i<12;i++){
      const u=.18+i*.114
      face.box(u,y+1.154,.078,.152,z-.313,.078,0x75acbc,true)
      face.box(u,y+1.157,.085,.014,z-.309,.085,0xe1f7ff,true)
      face.panel(u-.02,y+1.17,.013,.12,z-.31,0xe4faff)
      face.lightStrip(u,y+1.298,.09,.012,z-.31,0xdefaff)
    }
    face.box(-.86,y+1.154,.087,.43,z-.24,.09,brass,true)
    for(const u of [-.98,-.74]){
      face.box(u,y+1.49,.24,.062,z-.21,.12,brass,true)
      face.box(u,y+1.4,.052,.093,z-.285,.15,iron,true)
      face.box(u,y+1.55,.052,.123,z-.245,.05,cream,true)
    }
  }
  f.box(-1.72,y+1.154,.62,.32,z-.04,.4,red,true)
  g.box(-1.86,y+1.154,.57,.39,z-.04,.41,iron,true)
  g.panel(-1.86,y+1.22,.47,.21,z-.035,0x94a6a8)
  // The screens are visible from the floral passage on the 2015 site.
  for(const s of [-1.68,-.55]){
    f.box(s,y+1.99,1.06,.49,.055,.11,iron,true)
    f.panel(s,y+2.03,.98,.41,.06,0x41535c)
    g.panel(-s,y+2.03,.98,.41,.06,0x41535c)
    f.box(s,y+2.48,.045,roof-2.48,.023,.046,iron,true)
  }
  for(const s of [.56,1.24]){
    f.box(s,y+2.49,.017,roof-2.49,.016,.032,brass,true)
    f.box(s,y+2.01,.63,.48,.023,.046,brass,true)
    f.lightStrip(s,y+2.04,.57,.42,.028,0xfff3cd)
    for(let j=0;j<4;j++)f.panel(s,y+2.04+j*.11,.43-j*.023,.028,.032,j%2?red:iron)
  }
}

// March 2015 VCube photo. Circular vents above the lamps, a continuous
// steel duct and cylindrical glassware in the illuminated service recess.
function duct(g:Face,y:number){
  const h=y+roof-.19
  const point=(x:number,a:number):Vertex=>[x,h+.155*Math.sin(a),4.06+.155*Math.cos(a)]
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,b=a+Math.PI/6
    g.poly(point(1,a),point(9.5,a),point(9.5,b),point(1,b),j%2?0x7a5c44:0x684d3c)
    const c:Vertex=[1,h,4.06]
    g.poly(c,point(1,a),point(1,b),c,iron)
  }
  for(let i=0;i<14;i++){
    const x=1.36+i*.61
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5,b=a+Math.PI/5
      const rim=(t:number,r:number,d:number):Vertex=>[x+r*Math.cos(t),h+r*Math.sin(t),d]
      g.poly(rim(a,.093,4.23),rim(a,.106,4.23),rim(b,.106,4.23),rim(b,.093,4.23),brass)
      g.poly(rim(a,0,4.228),rim(a,.093,4.228),rim(b,.093,4.228),rim(b,0,4.228),iron)
    }
  }
}

// The 2017 Karabas concert photo shares the coolers and linked figures
// with the 2015 shoot. Keep the microphone beside the bar, without a stage.
function performanceEnd(w:Face,y:number){
  w.panel(.5,y,4.1,roof,.01,0x925939,w.batches.brick,1.8,.65)
  for(const x of [-.38,.38]){
    w.box(x,y,.74,2.17,.6,.57,iron,true)
    w.panel(x,y+.13,.66,1.69,.61,0x243e58)
    w.lightStrip(x,y+1.86,.64,.23,.62,0x538ad8)
    for(let j=0;j<5;j++){
      const h=y+.18+j*.32
      w.panel(x,h,.66,.023,.615,0x8ab6bc)
      for(let i=-2;i<=2;i++){
        const a=x+i*.122
        w.panel(a,h+.027,.084,.19,.617,[0x346555,0x829fac,0x895133][(i+j+2)%3])
        w.panel(a,h+.085,.08,.064,.621,j%2?cream:red)
        w.panel(a,h+.215,.038,.05,.618,0xb7b99e)
      }
    }
  }
  for(let i=0;i<7;i++)w.box(2+i*.1,y,.104,roof,.11+i%2*.06,.1,i%2?red:0x5c1322,true)
  w.box(1.37,y+1.48,1.13,.76,.13,.12,iron,true)
  w.panel(1.37,y+1.53,1.03,.65,.14,0x365069)
  for(let i=0;i<5;i++){
    const x=-1.35+i*.34
    w.panel(x,y+1.79,.083,.09,.026,cream)
    w.panel(x,y+1.58,.072,.2,.026,cream)
    for(const sign of [-1,1])for(const h of [1.59,1.74])
      w.poly([x,y+h,.03],[x+.17*sign,y+h-.12,.03],[x+.17*sign,y+h-.07,.03],[x,y+h+.05,.03],cream)
  }
  w.box(1.09,y,.29,.042,.42,.28,iron,true)
  w.box(1.09,y,.026,1.44,.32,.026,iron,true)
  w.box(1.09,y+1.42,.064,.063,.43,.23,iron,true)
  w.box(1.09,y+1.41,.083,.084,.49,.07,0x99999a,true)
}

function booth(g:Face,x:number,y:number){
  const green=0x1c4934
  for(const side of [-1,1]){
    const s=x+side*.87
    g.box(s,y,.59,.46,5.22,2.0,leather,true)
    g.box(s+side*.224,y+.46,.16,.85,5.23,2.0,leather,true)
    g.box(s+side*.328,y,.071,1.46,5.34,2.16,oak,true)
    g.box(s+side*.328,y+1.44,.104,.075,5.36,2.16,brass,true)
    g.box(s,y+1.74,.17,.25,3.36,.19,iron,true)
    g.lightStrip(s,y+1.77,.14,.17,3.37,0xffecd1)
    // Short rails along each bench leave the centre of the table visible.
    const u=x+side*.84
    for(const h of [.23,1.02])g.box(u,y+h,.69,.046,5.364,.052,green,true)
    for(let j=-2;j<=2;j++){
      const a=u+j*.16
      g.box(a,y+.04,.035,1.07,5.36,.037,green,true)
      g.box(a,y+1.086,.066,.069,5.375,.067,brass,true)
      for(const h of [.35,.86])g.box(a,y+h,.055,.056,5.371,.058,0x83663b,true)
    }
    for(let j=0;j<4;j++){
      const a=u+(j-1.5)*.16
      const h=y+.612
      const tip=(i:number,r:number):Vertex=>[a+.082*r*Math.cos(i*Math.PI/2),h+.186*r*Math.sin(i*Math.PI/2),5.386]
      for(let i=0;i<4;i++)g.poly(tip(i,1),tip(i+1,1),tip(i+1,.79),tip(i,.79),green)
    }
    g.box(s,y+.46,.54,.042,5.237,1.98,0x542b1d,true)
  }
  const post=x+.54
  g.box(post,y,.036,1.91,5.32,.036,green,true)
  g.box(x,y+.73,.84,.073,5.13,1.46,oak,true)
  g.box(x,y,.19,.73,4.5,.24,iron,true)
  for(const side of [-1,1]){
    const d=4.4+side*.54
    g.box(x,y+.804,.86,.005,d+.167,.334,0xb5783e)
    for(let j=-5;j<=5;j++){
      const a=x+j*.073
      g.box(a,y+.809,.032,.002,d+.163,.326,0x63351c)
      g.box(a,y+.812,.062,.002,d+.027,.054,0xe8ad58)
    }
  }
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,b=a+Math.PI/8
    const shade=(angle:number,r:number,h:number):Vertex=>[post+r*Math.sin(angle),y+h,5.26+r*Math.cos(angle)]
    g.poly(shade(a,.29,1.7),shade(b,.29,1.7),shade(b,.134,2.18),shade(a,.134,2.18),j%2?0xc72b22:0x94141a)
    g.glow(shade(a,.288,1.694),shade(b,.288,1.694),shade(b,.292,1.712),shade(a,.292,1.712),0xffb02a)
    const fringe=j%2?1.607:1.634
    g.glow(shade(a,.293,1.67),shade(a+.08,.293,1.67),shade(a+.08,.293,fringe),shade(a,.293,fringe),0xffcb7e)
    g.poly(shade(a,.3,1.67),shade(b,.3,1.67),shade(b,.29,1.7),shade(a,.29,1.7),0x63131b)
  }
  g.lightStrip(post,y+1.62,.094,.088,5.33,0xffb763)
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
