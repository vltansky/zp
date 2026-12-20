import {end,hall,nook,tables} from './entrances/dumka.ts'
import {dumkaBays,dumkaRailDepth as rail,dumkaTerraces} from '../dumkaTerraces.ts'
import {Face,type Vertex} from '../masonry.ts'
import {strip} from '../fittings.ts'
import type {Place} from './place.ts'

const iron=0x38332c,stone=0x786f66
const greens=[0x546426,0x819343,0x384c21,0x637e33]

// Each leaf has a drooping tip and an underside, visible from the seats
// and from the opposite pavement without a transparent foliage material.
function leaf(f:Face,x:number,y:number,i:number){
  const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a)
  const reach=.085+.025*(i%5),h=.078+.037*(i%5)+.023*Math.sin(i*7)
  const root:Vertex=[x,y,rail-.09]
  const mid:Vertex=[x+dx*reach*.55,y+h,root[2]+dz*reach*.55]
  const tip:Vertex=[x+dx*reach,y+h*(.37+.18*Math.cos(i)),root[2]+dz*reach]
  const left:Vertex=[mid[0]-.027*dz,mid[1],mid[2]+.027*dx]
  const right:Vertex=[mid[0]+.027*dz,mid[1],mid[2]-.027*dx]
  const tint=greens[i%4]
  const stem:Vertex=[x+.009*dz,y,root[2]-.009*dx]
  const end:Vertex=[tip[0]+.005*dz,tip[1],tip[2]-.005*dx]
  f.poly(root,left,right,stem,tint)
  f.poly(stem,right,left,root,tint,.78)
  f.poly(left,tip,end,right,tint,.91)
  f.poly(right,end,tip,left,tint,.74)
}

export const place:Place={name:'dumka',buildings:[[680080215,{
  facade:({building,b,elevation,lod})=>{
    const f=new Face(building.p[14],building.p[13],b)
    const foot=(u:number)=>elevation(f.x+f.u*u-f.v*rail,f.z+f.v*u+f.u*rail)
    for(const {offset,width} of dumkaTerraces){
      const start=f.length/2+offset-width/2,bay=width/dumkaBays
      for(let i=0;i<=dumkaBays;i++){
        const u=start+bay*i
        f.box(u,foot(u)+.35,.294,.53,rail+.049,.294,stone,true)
        f.box(u,foot(u)+.88,.326,.043,rail+.065,.326,0xad9d89,true)
        if(i===dumkaBays)continue
        const x=u+bay/2,y=foot(x),span=bay-.31
        f.box(x,y+.652,span,.168,rail+.02,.235,0xefe2bc,true)
        f.box(x,y+.79,span+.018,.036,rail+.039,.264,0xffefcf,true)
        f.box(x,y+.819,span-.04,.009,rail,.194,0x392818,true)
        f.box(x,y+.622,span,.033,rail+.014,.238,iron,true)
        for(let j=0;j<4;j++){
          const l=u+.155+j*span/4,r=l+span/4
          if(lod<2){
            // The sign of the width flips winding for the seated view.
            for(const width of [.024,-.024]){
              strip(f,l,y+.36,r,y+.65,rail+.021,width,iron)
              strip(f,l,y+.65,r,y+.36,rail+.021,width,iron)
            }
          }
          if(j){
            for(const d of [rail+.045,rail-.206])f.box(l,y+.36,.024,.45,d,.026,iron,true)
            f.box(l,y+.346,.024,.023,rail+.045,.277,iron,true)
          }
          for(let k=0;k<(lod===2?4:lod?9:21);k++){
            leaf(f,l+(r-l)*((k*13%21)+.5)/21,y+.818,k+31*j+47*i+13*(offset<0?1:0))
          }
        }
      }
    }
    // cinemaFront still draws the stone plinth, canopy and both archways.
    return false
  }
}]]}


const oak=0x985c34,walnut=0x65351f,coffee=0x42251e,honey=0xd49c58,brass=0xe1ac59
const linen=0xffedcd,oxblood=0x9b302a,plaster=0xffe4bd
const {upper,roof,stair,half,start,run,count,left,right,back,door,bar}=hall

// Local depth runs away from the street. Face expects the front plane of
// a box, so all furniture is positioned by its centre here.
export function tavern(front:Face,u:number,y:number,lod:number,unit:number){
  const origin=front.x+u*front.u,z0=front.z+u*front.v
  const f=new Face([origin,z0],[origin+front.u,z0+front.v],front.batches)
  const box=(x:number,h:number,d:number,w:number,t:number,l:number,c:number)=>
    f.box(x,y+h,w,t,l/2-d,l,c,true)
  const point=(x:number,h:number,d:number):Vertex=>[x,y+h,-d]
  function turned(x:number,h:number,d:number,profile:number[][],c:number,n=6,lit=false){
    const at=(i:number,j:number)=>{
      const [a,r]=profile[j],theta=i*2*Math.PI/n
      return point(x+r*Math.sin(theta),h+a,d-r*Math.cos(theta))
    }
    for(let i=0;i<n;i++)for(let j=1;j<profile.length;j++){
      const a=at(i,j-1),b=at(i+1,j-1),p=at(i+1,j),q=at(i,j)
      if(lit)f.glow(a,b,p,q,c)
      else f.poly(a,b,p,q,c)
    }
  }
  const post=(x:number,h:number,d:number,large=false)=>{
    const r=large?.068:.036
    box(x,h,d,r*2,.2,r*2,walnut)
    turned(x,h,d,[[.18,r],[.235,r*1.26],[.32,r*.72],[.44,r*1.24],[.64,r*.56],[.7,r*1.2],[.76,r]],oak)
    box(x,h+.75,d,r*2,.17,r*2,walnut)
    if(large)turned(x,h+.92,d,[[0,.083],[.04,.063],[.115,.088],[.18,.024],[.18,0]],honey,8)
  }
  function rail(x:number,offset:number,width:number,c:number){
    const a=start-run/2,b=end-run/2
    const p=(side:number,d:number,h:number)=>point(x+side*width/2,offset+h+(d-a)*upper/(b-a),d)
    for(const s of [-1,1]){
      f.poly(p(s,a,0),p(s,b,0),p(s,b,.08),p(s,a,.08),c)
      f.poly(p(s,a,.08),p(s,b,.08),p(-s,b,.08),p(-s,a,.08),c)
    }
    f.poly(p(1,a,0),p(-1,a,0),p(-1,b,0),p(1,b,0),walnut)
  }

  // Granite sill, recessed red reveals, open timber leaves with strap hinges.
  box(0,-.25,-.55,2.08,.24,1.16,0x716866)
  box(0,-.045,-.55,2.11,.045,1.18,0xb0a192)
  for(const s of [-1,1]){
    box(s*(door+.095),0,-.23,.205,2.74,.67,0xa4382f)
    box(s*(door+.01),0,-.37,.082,2.54,.22,coffee)
    box(s*1.099,0,-.31,.225,2.8,.4,0x99908a)
    for(let i=0;i<6;i++)box(s*1.099,i*.46+.01,-.325,.24,.437,.43,0xc1b9ae)
    for(const d of [-.47,-1.135])box(s*.762,0,d,.081,2.432,.094,oak)
    for(const h of [0,.53,2.3])box(s*.762,h,-.8,.083,.13,.62,walnut)
    box(s*.762,.09,-.8,.065,.46,.59,oak)
    for(const h of [.28,1.97]){
      box(s*.762,h,-.61,.096,.065,.43,iron)
      box(s*.762,h-.023,-.43,.105,.11,.049,brass)
    }
    box(s*.677,.87,-1.09,.032,.27,.036,brass)
    for(const h of [.88,1.1])box(s*.71,h,-1.09,.08,.025,.025,brass)
  }
  box(0,2.47,-.2,1.76,.33,.78,coffee)
  box(0,2.58,-.52,2.02,.18,.18,0xae4132)
  box(1.53,1.37,-.42,.55,.69,.115,oak)
  f.panel(1.53,y+1.407,.495,.612,.484,0x26322d)
  for(const [i,label] of ['МЕНЮ','БОРЩ','ПИВО'].entries())f.text(label,1.53,y+1.91-i*.18,.096,.49,linen)
  // The lower stairwell stays open to the high ceiling. Only the short
  // entrance bridge, right-hand dining aisle and rear landing span it.
  const edge=stair+half
  function slab(a:number,b:number,near:number,far:number,h:number){
    box((a+b)/2,h-.16,(near+far)/2,b-a,.143,far-near,plaster)
    if(lod){box((a+b)/2,h-.01,(near+far)/2,b-a,.01,far-near,oak);return}
    box((a+b)/2,h-.019,(near+far)/2,b-a,.004,far-near,coffee)
    const rows=Math.ceil((b-a)/.165),w=(b-a)/rows
    for(let i=0;i<rows;i++){
      const x=a+(i+.5)*w
      for(let d=near;d<far;){
        const l=Math.min(far-d,d===near?.61+(i*7%9)*.24:2.43)
        box(x,h-.014,d+l/2,w-.002,.014,l-.004,[0x9a6038,0xb67c49,0xa86a39,0xc48954,0x91562e][(i+Math.floor(d*3))%5])
        d+=l
      }
    }
  }
  slab(left,edge,0,start,upper)
  slab(edge,right,0,back,upper)
  slab(left,edge,end,back,upper)
  box((right+left)/2,roof,back/2,right-left,.12,back,plaster)
  box(.8,-.14,bar/2,5.1,.131,bar,0x80604b)
  for(let i=0;i<10;i++)for(let j=0;j<10;j++)box(left+.25+i*.5,-.014,.264+j*.528,.495,.014,.524,
    [0xb87650,0xc58a59,0xd09360,0xcb8352][(i*3+j*7+i*j)%4])
  for(let i=0;i<count;i++){
    const h=(i+1)*upper/count,d=start+(i+.5)*run
    box(stair,0,d,half*2,h,run,walnut)
    box(stair,h-.048,d-.027,half*2+.02,.048,run+.047,oak)
    box(stair,h-.043,d-.19,half*2,.014,.014,honey)
    if(!lod||i%3===0)for(const s of [-1,1])post(stair+s*half,h,d,i===0||i===count-1)
  }
  for(const s of [-1,1]){
    const x=stair+s*half
    rail(x,.89,.128,walnut)
    rail(x,.965,.104,honey)
    rail(x,-.035,.11,oak)
  }
  for(let i=0;i<=16;i++)post(edge,upper,start+i*(end-start)/16,i%8===0)
  box(edge,upper+.9,(start+end)/2,.128,.084,end-start,oak)
  for(let i=0;i<6;i++)post(edge-.28*(i+1),upper,start)
  box(stair,upper+.9,start,1.8,.084,.126,oak)
  box(edge,upper-.19,(start+end)/2,.14,.206,end-start,oak)
  if(lod===2){
    box(.85,0,bar,5.1,roof,.15,walnut)
    return
  }
  // Opposite-facing arched lights inside the two street bays.
  const wall=0xb34836
  box((right+left)/2,upper,.027,right-left,roof-upper,.078,wall)
  for(const s of [-1,1]){
    const x=s<0?left:right
    box(x+s*.06,upper,back/2,.12,roof-upper,back,s<0?wall:plaster)
    const m=s<0?left:3.3
    box(m+s*.06,0,bar/2,.12,upper-.16,bar,s<0?wall:plaster)
    box(s*(door+.5),0,-.02,1,upper-.16,.15,wall)
  }
  box(2.64,0,-.02,1.42,upper-.16,.15,wall)
  box((right+left)/2,upper,back+.06,right-left,roof-upper,.12,plaster)
  for(const h of [0,upper]){
    const far=h?back:bar,r=h?right:3.3,top=h?roof:upper-.16
    for(const s of [-1,1]){
      const x=s<0?left:r
      box(x,h,far/2,.075,.94,far,0x7c4736)
      if(!lod)for(let i=0;i<6;i++)for(let j=0;j<Math.floor(far/.42);j++){
        const d=j*.42+.22+(i%2)*.16
        box(x,h+.015+i*.154,d,.096,.14,.405,[0xb06b46,0xc18355,0x9c5335][(i+j*5)%3])
      }
      for(const [a,t] of [[h,.1],[h+.93,.07],[top-.12,.12]])box(x,a,far/2,.16,t,far,oak)
      for(let i=1;i<far;i+=2)box(x,h,i,.164,top-h,.117,walnut)
    }
    for(let i=1;i<far;i+=2){
      const a=h?left:edge
      box((a+r)/2,top-.086,i,r-a,.096,.16,plaster)
    }
  }
  for(const x of [0,unit]){
    const spring=upper+1.88
    box(x,upper+.56,.071,1.72,1.36,.069,coffee)
    box(x,upper+.65,.112,1.49,1.18,.03,0xb7d4db)
    for(let j=0;j<18;j++){
      const a=Math.PI*j/18,b=Math.PI*(j+1)/18
      const arc=(t:number,r:number,d:number)=>point(x+r*Math.cos(t),spring+r*Math.sin(t),d)
      f.poly(arc(a,.86,.105),arc(a,.75,.105),arc(b,.75,.105),arc(b,.86,.105),walnut)
      f.glow(arc(a,.75,.102),point(x,spring,.102),point(x,spring-.01,.102),arc(b,.75,.102),0xc5def0)
    }
    box(x,spring-.075,.137,1.62,.088,.052,walnut)
    box(x,upper+.59,.143,.046,1.22,.052,oak)
    box(x,upper+.54,.143,1.86,.069,.29,oak)
    box(x,roof-.25,.23,2.3,.048,.053,brass)
    for(let i=0;i<20;i++){
      const fold=(h:number,w:number,c:number,d:number,j:number)=>point(x+c+w*(j/20-.5),upper+h,d+.047*Math.cos(j*Math.PI*.89))
      const p=(j:number)=>fold(2.95,1.88,0,.254,j)
      const q=(j:number)=>fold(.94,.21,.8,.25,j)
      const r=(j:number)=>fold(.24,.57,.81,.29,j)
      const tint=i%2?0xffefd7:0xe0bb91
      f.poly(p(i),p(i+1),q(i+1),q(i),tint)
      f.poly(q(i),q(i+1),r(i+1),r(i),tint)
    }
    box(x+.8,upper+.91,.26,.25,.073,.16,brass)
  }
  // Bake the pools of lamplight into the plaster. They share the wall
  // batch and do not consume street-light slots during night streaming.
  const lamps=[-1.22,unit/2,unit+1.26]
  if(!lod){
    const buf=f.batches.plain
    function vertex(i:number,j:number){
      const x=left+(right-left)*i/64,h=(roof-upper)*j/24
      const dx=Math.min(...lamps.map(a=>Math.abs(a-x)))
      const light=Math.exp(-4*dx*dx-2*(h-1.86)**2)
      f.vertex(buf,point(x,upper+h,.067),wall,0,0,.65+.23*h+light*3)
    }
    for(let i=0;i<64;i++)for(let j=0;j<24;j++){
      vertex(i+1,j);vertex(i,j);vertex(i,j+1);vertex(i+1,j+1)
      buf.quad()
    }
  }
  for(const x of lamps){
    box(x,upper+1.61,.11,.14,.34,.096,brass)
    turned(x,upper+1.72,.24,[[0,.075],[.22,.137],[.24,0]],0xffe6a3,10,true)
  }

  // Timber bar, stepped bottle shoulders, paper labels and brass foot rail.
  const bottle=(x:number,h:number,d:number,i:number)=>{
    const c=[0x325439,0x71431d,0x4c2822,0x477264][i%4],k=.17+.016*(i%4)
    turned(x,h,d,[[0,.041],[k,.041],[k+.036,.017],[k+.117,.017],[k+.117,0]],c)
    turned(x,h+.035,d,[[0,.042],[.086,.042]],i%3?linen:oxblood)
    turned(x,h+k+.097,d,[[0,.019],[.024,.019]],brass)
  }
  box(1.7,0,6.94,3.48,upper-.16,.13,coffee)
  for(const x of [.04,3.36]){
    box(x,0,6.09,.16,upper-.16,1.84,walnut)
    box(x,1.12,5.31,.22,1.39,.22,oak)
    box(x,2.33,5.31,.3,.09,.31,honey)
  }
  box(1.7,2.36,6.18,3.42,.08,1.6,walnut)
  for(const x of [.51,1.73,2.9]){
    turned(x,2.32,5.86,[[0,0],[0,.137],[.05,.137]],0xffe1ac,10,true)
  }
  box(1.7,0,5.58,3.32,1.03,.6,walnut)
  box(1.7,1.03,5.54,3.49,.103,.77,coffee)
  box(1.7,1.11,5.54,3.49,.034,.78,honey)
  for(let j=0;j<28;j++)box(.109+j*.118,.08,5.258,.098,.89,.082,j%3?oak:walnut)
  box(1.7,.18,5.115,3.22,.045,.045,brass)
  for(let j=0;j<4;j++)box(.26+j*.96,.18,5.21,.04,.045,.22,brass)
  for(let i=0;i<3;i++){
    const h=1.03+.45*i
    box(1.7,h,6.67,3.33,.061,.37,oak)
    f.lightStrip(1.7,y+h+.4,3.26,.024,-6.49,0xffce79)
    if(!lod)for(let j=0;j<21;j++){
      if((j*13+i*7)%17===3)continue
      bottle(.22+j*.146,h+.061,6.62+.05*Math.sin(j),i*21+j+Math.floor(j/4))
    }
  }
  for(let i=0;i<3;i++){
    const x=1.03+i*.23
    box(x,1.14,5.54,.054,.38,.054,brass)
    box(x,1.45,5.44,.056,.076,.22,brass)
    box(x,1.49,5.36,.049,.149,.049,coffee)
  }
  box(1.7,2.42,5.39,3.35,.3,.28,oak)
  f.text('ДУМКА',1.7,y+2.51,.155,-5.238,linen)
  // Vents, coffer trim and framed sepia streetscapes fill the panels
  // photographed with later club posters. The images are drawn in geometry.
  for(const x of [.57,2.56]){
    box(x,upper-.184,1.94,.32,.034,.72,coffee)
    for(let i=0;i<6;i++)box(x-.13+i*.052,upper-.192,1.94,.014,.015,.71,iron)
  }
  function picture(x:number,h:number,d:number,w:number){
    box(x,h,d,w,.98,.085,walnut)
    box(x,h+.047,d-.039,w-.096,.886,.039,honey)
    box(x,h+.07,d-.063,w-.14,.84,.022,linen)
    f.panel(x,y+h+.13,w-.25,.72,.08-d,0xc8b399)
    for(let i=0;i<8;i++){
      const a=x+(i-3.5)*(w-.26)/8,b=.18+.18*Math.sin(i*13)**2
      f.panel(a,y+h+.13,(w-.26)/8,b,.083-d,i%2?0x866046:0x68503b)
      for(const j of [-1,1])f.panel(a+j*.036,y+h+.21,.031,.055,.085-d,0xeac18d)
    }
    f.panel(x,y+h+.13,w-.25,.045,.09-d,coffee)
  }
  picture(-.58,upper+1.23,back-.08,1.73)
  picture(2.18,upper+1.23,back-.08,1.73)
  // Layered contact patches under the chair legs stay on the same
  // floor as the furniture even where the bar sits directly beneath it.
  function dining(t:typeof nook,h:number){
    const {x,d,w,n}=t
    if(!lod)for(let j=0;j<3;j++){
      const width=w/2+.016-j*.054,depth=.87-j*.105
      const p=(u:number,v:number)=>point(x+u*width,h+.002+j*.001,d+v*depth)
      f.poly(p(-1,-1),p(1,-1),p(1,1),p(-1,1),[0x935f3a,0x80502f,0x694128][j])
    }
    box(x,h+.73,d,w,.069,.79,walnut)
    box(x,h+.799,d,w+.024,.012,.81,linen)
    for(const s of [-1,1])for(const j of [-1,1])box(x+s*(w/2-.092),h,d+j*.28,.076,.74,.076,oak)
    for(let i=0;i<n;i++){
      const a=x+w*((i+.5)/n-.5)
      const diamond=(u:number,v:number)=>point(a+u,h+.813,d+v)
      f.poly(diamond(-.315,0),diamond(0,-.376),diamond(.315,0),diamond(0,.376),oxblood)
      for(const s of [-1,1]){
        const b=d+s*.614
        box(a,h+.43,b,.432,.06,.422,honey)
        for(const j of [-1,1]){
          box(a+j*.183,h,b+s*.184,.049,.986,.052,walnut)
          box(a+j*.183,h,b-s*.161,.049,.45,.052,walnut)
        }
        for(const k of [.66,.833,.937])box(a,h+k,b+s*.185,.397,.063,.046,oak)
        if(lod)continue
        const z=d+s*.228
        turned(a,h+.816,z,[[0,.087],[.022,.123],[.028,.12],[.01,.083],[.01,0]],0xfff8ee,14)
        turned(a+.171*s,h+.816,d+s*.12,[[0,.037],[.009,.011],[.071,.009],[.098,.036],[.158,.04]],0xe2e5db,8)
        for(const j of [-1,1])box(a+j*.145,h+.816,z,.015,.012,.168,0xe3e1c9)
        box(a-.19*s,h+.816,z,.052,.014,.18,0xffedce)
      }
      if(!lod&&i%2===0)bottle(a-.116,h+.817,d,i)
    }
  }
  dining(nook,0)
  for(const t of tables)dining(t,upper)

  // The wheel follows the old café description. Amber bottle shades borrow
  // the silhouette of the later fixture without copying its branding.
  const cx=2.23,cd=3.56
  turned(cx,roof-.78,cd,[[0,.146],[.154,.146],[.18,.039],[.78,.039]],walnut)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a)
    const p=(r:number,j:number,h:number)=>point(cx+dx*r-dz*j,roof-.72+h,cd+dz*r+dx*j)
    f.poly(p(.08,.034,0),p(.87,.034,0),p(.87,-.034,0),p(.08,-.034,0),oak)
    for(const j of [-.034,.034])f.poly(p(.08,j,0),p(.87,j,0),p(.87,j,.066),p(.08,j,.066),walnut)
    const x=cx+.78*dx,d=cd+.78*dz
    turned(x,roof-1.05,d,[[.11,.073],[.16,.071],[.21,.032],[.33,.026]],brass)
    turned(x,roof-1.06,d,[[0,0],[0,.074],[.124,.074]],0xffda86,8,true)
  }
}
