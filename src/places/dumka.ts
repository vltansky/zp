import {board,bookcase,booth,condiments,wheel} from './dumka/furnishings.ts'
import {banquet,bays,boothDepth,boothWidth,divider,end,hall,partitions,party,seats,tables} from './entrances/dumka.ts'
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
      const end=start+(offset>0?width:0),base=foot(end)
      // The side wall runs from the facade to the end post of the canopy.
      f.box(end,base-.06,.16,1.23,rail,rail-.35,stone,true)
      f.box(end,base+1.17,.21,.075,rail,rail-.35,0xad9d89,true)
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
const {upper,roof,stair,half,start,run,count,left,right,back,rear,door,bar,turn}=hall

// Local depth runs away from the street. Face expects the front plane of
// a box, so all furniture is positioned by its centre here.
export function tavern(front:Face,u:number,y:number,lod:number,unit:number,spring:number){
  const origin=front.x+u*front.u,z0=front.z+u*front.v
  const f=new Face([origin,z0],[origin+front.u,z0+front.v],front.batches)
  function frame(f:Face){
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
        if(lit){
          const buf=f.batches.sign,first=buf.colors.length
          f.glow(a,b,p,q,c)
          // The sign atlas dims daylight lettering. Bottle bulbs stay warm
          // in the shaded stairwell even when the outside sun is high.
          for(let k=first;k<buf.colors.length;k++)buf.colors[k]*=2.55
        }
        else f.poly(a,b,p,q,c,.9+.23*Math.cos(i*2*Math.PI/n)+.32*(i===1?1:0))
      }
    }
    return {f,point,box,turned}
  }
  const room=frame(f),{box,point,turned}=room
  const post=(x:number,h:number,d:number,large=false)=>{
    const r=large?.068:.036
    box(x,h,d,r*2,.2,r*2,walnut)
    turned(x,h,d,[[.18,r],[.235,r*1.26],[.32,r*.72],[.44,r*1.24],[.64,r*.56],[.7,r*1.2],[.76,r]],oak)
    box(x,h+.75,d,r*2,.17,r*2,walnut)
    if(large)turned(x,h+.92,d,[[0,.083],[.04,.063],[.115,.088],[.18,.024],[.18,0]],honey,8)
  }
  function rail(x:number,offset:number,width:number,c:number){
    const a=start+run/2,b=end+run/2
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
  // The flight returns towards the façade. The front landing joins
  // both window bays without crossing the opening in the upper floor.
  const edge=stair-half
  function slab(a:number,b:number,near:number,far:number,h:number){
    box((a+b)/2,h-.16,(near+far)/2,b-a,.143,far-near,plaster)
    if(lod){box((a+b)/2,h-.01,(near+far)/2,b-a,.01,far-near,oak);return}
    box((a+b)/2,h-.019,(near+far)/2,b-a,.004,far-near,coffee)
    const rows=Math.ceil((b-a)/.165),w=(b-a)/rows
    for(let i=0;i<rows;i++){
      const x=a+(i+.5)*w
      for(let d=near;d<far;){
        const l=Math.min(far-d,d===near?.38+(i*7%9)*.117:1.26)
        const tint=[0x9a6038,0xb67c49,0xa86a39,0xc48954,0x91562e][(i+Math.floor(d*3))%5]
        board(room,x,h,d+l/2,w-.002,l-.004,tint,.84)
        d+=l
      }
    }
  }
  slab(left,edge,0,back,upper)
  slab(edge,right,0,end,upper)
  slab(edge,right,start,back,upper)
  box((right+left)/2,roof,back/2,right-left,.12,back,plaster)
  // A closed ceiling over the rear room keeps the upstairs footprint unchanged.
  box((left+right)/2,upper-.16,(back+rear)/2,right-left,.16,rear-back,plaster)
  box((left+right)/2,-.14,rear/2,right-left,.131,rear,0x80604b)
  for(let i=0;i<14;i++)for(let j=0;j<Math.round(rear/.528);j++){
    const x=left+.25+i*.5,d=.264+j*.528
    const tint=[0xb87650,0xc58a59,0xd09360,0xcb8352][(i*3+j*7+i*j)%4]
    const buf=f.batches.basement
    for(const a of [-1,1])for(const b of [a,-a]){
      const u=x+.2475*b,v=d+.262*a
      const shadow=Math.min(1,
        ...seats.map(t=>Math.hypot(u-t.x,v-t.d)),.57+.42*Math.abs(v-bar))
      f.vertex(buf,point(u,0,v),tint,u*.64,v*.64,.39+.83*shadow)
    }
    buf.quad()
  }
  for(let i=0;i<count;i++){
    const h=(i+1)*upper/count,d=start-(i+.5)*run
    box(stair,0,d,half*2,h,run,walnut)
    box(stair,h-.048,d+.027,half*2+.02,.048,run+.047,oak)
    if(!lod)board(room,stair,h+.002,d+.027,half*2+.018,run+.046,oak,.94+.37*Math.cos(i*.26))
    box(stair,h-.043,d+.19,half*2,.014,.014,honey)
    if(!lod||i%3===0)for(const s of [-1,1])post(stair+s*half,h,d,i===0||i===count-1)
  }
  for(const s of [-1,1]){
    const x=stair+s*half
    rail(x,.89,.128,walnut)
    rail(x,.965,.104,honey)
    rail(x,-.035,.11,oak)
  }
  for(let i=0;i<=16;i++)post(edge,upper,start+i*(end-start)/16,i%8===0)
  box(edge,upper+.9,(start+end)/2,.128,.084,start-end,oak)
  for(let i=0;i<6;i++)post(edge+.26*(i+1),upper,start)
  box(stair,upper+.9,start,1.8,.084,.126,oak)
  box(edge,upper-.19,(start+end)/2,.14,.206,start-end,oak)
  for(const {x,d,w,l} of partitions.slice(0,2))box(x,0,d,w,upper-.16,l,plaster)
  if(lod===2)return
  // The right wall upstairs opens into the party room.
  const beside=[[0,party.door-party.half],[party.door+party.half,back]]
  // Opposite-facing arched lights inside the two street bays.
  const wall=0xb34836
  const sill=spring-1.546,crown=spring+.804
  // The structural openings use the exterior spring line. A continuous
  // lower wall still prevents a player slipping out through the glass.
  box((right+left)/2,upper,.027,right-left,sill-upper,.078,wall)
  box((right+left)/2,crown,.027,right-left,roof-crown,.078,wall)
  for(const [a,b] of [[left,-door],[door,unit-door],[unit+door,right]]){
    box((a+b)/2,sill,.027,b-a,crown-sill,.078,wall)
  }
  for(const s of [-1,1]){
    const x=s<0?left:right
    for(const [a,b] of s<0?[[0,back]]:beside)box(x+s*.06,upper,(a+b)/2,.12,roof-upper,b-a,s<0?wall:plaster)
    box(x+s*.06,0,rear/2,.12,upper,rear,plaster)
  }
  box((right+left)/2,upper,back+.06,right-left,roof-upper,.12,plaster)
  box((right+left)/2,0,rear+.06,right-left,upper,.12,plaster)
  box(divider.x,0,back,divider.w,upper-.16,divider.l,plaster)
  const jamb=divider.x+divider.w/2
  box(jamb,0,back,.15,upper-.16,.23,walnut)
  box((jamb+right)/2,upper-.42,back,right-jamb,.26,.21,oak)
  for(const h of [.08,.96]){
    box(divider.x,h,back,divider.w,.085,.24,walnut)
    box((right+left)/2,h,rear-.04,right-left,.085,.12,walnut)
  }
  box((right+left)/2,.14,rear-.02,right-left,.82,.06,oak)
  box(divider.x,.14,back,divider.w,.82,.19,oak)
  box((right+door)/2,0,-.02,right-door,upper-.16,.15,wall)
  box((left-door)/2,0,-.02,-left-door,upper-.16,.15,wall)
  for(const h of [0,upper]){
    const far=h?back:rear,r=right,top=h?roof:upper-.16
    for(const s of [-1,1]){
      const x=s<0?left:r
      const open=(d:number)=>!!h&&s>0&&Math.abs(d-party.door)<party.half+.2
      const runs=h&&s>0?beside:[[0,far]]
      for(const [a,b] of runs)box(x,h,(a+b)/2,.075,.94,b-a,0x7c4736)
      if(!lod)for(let i=0;i<6;i++)for(let j=0;j<Math.floor(far/.42);j++){
        const d=j*.42+.22+(i%2)*.16
        if(open(d))continue
        box(x,h+.015+i*.154,d,.096,.14,.405,[0xb06b46,0xc18355,0x9c5335][(i+j*5)%3])
      }
      for(const [a,t] of [[h,.1],[h+.93,.07],[top-.12,.12]])for(const [p,q] of a>h+2?[[0,far]]:runs)box(x,a,(p+q)/2,.16,t,q-p,oak)
      for(let i=1;i<far;i+=2)box(x,h,i,.164,top-h,.117,walnut)
    }
    for(let i=1;i<far;i+=2){
      const b=!h&&i>end&&i<start?edge:r
      box((left+b)/2,top-.086,i,b-left,.096,.16,plaster)
    }
  }
  for(const x of [0,unit]){
    for(const side of [-1,1]){
      box(x+.754*side,sill,.02,.081,spring-sill,.29,walnut)
      box(x+.81*side,sill,.115,.09,spring-sill,.116,linen)
    }
    for(let j=0;j<24;j++){
      const a=Math.PI*j/24,b=Math.PI*(j+1)/24
      const arc=(t:number,r:number,d:number)=>point(x+r*Math.cos(t),spring+r*Math.sin(t),d)
      const top=(t:number,d:number)=>point(x+door*Math.cos(t),crown,d)
      f.poly(arc(a,door,.068),arc(b,door,.068),top(b,.068),top(a,.068),wall)
      f.poly(top(a,-.035),top(b,-.035),arc(b,door,-.035),arc(a,door,-.035),0xeece9f)
      f.poly(arc(a,.872,.17),arc(a,.713,.17),arc(b,.713,.17),arc(b,.872,.17),linen)
      f.poly(arc(a,.713,.17),arc(a,.713,-.135),arc(b,.713,-.135),arc(b,.713,.17),walnut)
    }
    box(x,spring-.075,.099,1.62,.088,.18,walnut)
    box(x,sill,.045,.045,spring-sill,.105,oak)
    box(x,sill-.07,.063,1.86,.106,.38,linen)
    box(x,sill+.021,.061,1.89,.028,.413,honey)
    // The café side of the glass catches a narrow sky highlight.
    box(x-.69,sill,.127,.016,spring-sill,.01,0xd0b996)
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
      const x=left+(right-left)*(i+.5)/64,h=upper+(roof-upper)*j/24
      if(h<crown&&h+(roof-upper)/24>sill&&Math.min(Math.abs(x),Math.abs(x-unit))<.85)continue
      vertex(i+1,j);vertex(i,j);vertex(i,j+1);vertex(i+1,j+1)
      buf.quad()
    }
  }
  for(const x of lamps){
    box(x,upper+1.61,.11,.14,.34,.096,brass)
    turned(x,upper+1.72,.24,[[0,.075],[.22,.137],[.24,0]],0xffe6a3,10,true)
  }

  if(!lod){
    // Only the high end of the stair stringer can support the pegs.
    const d=3.22
    box(edge-.05,1.68,d,.075,.146,1.45,oak)
    for(const offset of [-.51,-.17,.17,.51]){
      box(edge-.14,1.734,d+offset,.133,.027,.032,brass)
      turned(edge-.197,1.733,d+offset,[[0,.016],[.055,.015],[.076,.027],[.096,0]],brass)
    }
    // The small prints sit between the arched windows, clear of the
    // curtain tieback. Recreate the grouping with original landscapes.
    for(const [i,[u,v,w,t]] of [[-.14,1.18,.27,.21],[.17,1.03,.22,.27],[.12,1.41,.32,.23],[-.21,1.55,.18,.26],[.19,2.25,.24,.19]].entries()){
      const a=unit/2+u,h=upper+v
      box(a,h,.095,w,t,.041,[walnut,0x7d261b,0x536032,coffee,brass][i])
      box(a,h+.016,.12,w-.031,t-.031,.013,linen)
      box(a,h+.033,.129,w-.064,t-.065,.012,0x819aa5)
      box(a,h+.033,.139,w-.064,t*.25,.009,0x546437)
      box(a+.016,h+.066,.145,w*.29,t*.25,.008,0xd79652)
      box(a+.016,h+.066+t*.24,.145,w*.36,.016,.012,oxblood)
    }
  }

  // Timber bar, stepped bottle shoulders, paper labels and brass foot rail.
  const bottle=(turned:typeof room.turned,x:number,h:number,d:number,i:number)=>{
    const c=[0x325439,0x71431d,0x4c2822,0x477264][i%4],k=.17+.016*(i%4)
    turned(x,h,d,[[0,.041],[k,.041],[k+.036,.017],[k+.117,.017],[k+.117,0]],c)
    turned(x,h+.035,d,[[0,.042],[.086,.042]],i%3?linen:oxblood)
    turned(x,h+k+.097,d,[[0,.019],[.024,.019]],brass)
  }
  // Rotate the entire counter, including the text and rack, so guests
  // turn right out of the passage and see the taps on their right.
  const bx=partitions[2].x+1.7,bd=bar+5.15
  const X=origin+bx*f.u+bd*f.v,Z=z0+bx*f.v-bd*f.u
  counter(frame(new Face([X,Z],[X-f.u,Z-f.v],f.batches)))
  function counter(room:ReturnType<typeof frame>){
    const {f,box,turned}=room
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
    if(!lod)board(room,1.7,1.147,5.54,3.49,.78,oak,1.18)
    for(let j=0;j<28;j++)box(.109+j*.118,.08,5.258,.098,.89,.082,j%3?oak:walnut)
    box(1.7,.18,5.115,3.22,.045,.045,brass)
    for(let j=0;j<4;j++)box(.26+j*.96,.18,5.21,.04,.045,.22,brass)
    for(let i=0;i<3;i++){
      const h=1.03+.45*i
      box(1.7,h,6.67,3.33,.061,.37,oak)
      f.lightStrip(1.7,y+h+.4,3.26,.024,-6.49,0xffce79)
      if(!lod)for(let j=0;j<21;j++){
        if((j*13+i*7)%17===3)continue
        bottle(turned,.22+j*.146,h+.061,6.62+.05*Math.sin(j),i*21+j+Math.floor(j/4))
      }
    }
    // Inverted stemware and a wooden tasting paddle break up the rack.
    if(!lod){
      for(let i=0;i<7;i++){
        const x=1.79+i*.18
        turned(x,2.125,5.66,[[0,.059],[.073,.053],[.105,.009],[.192,.009],[.198,.04],[.203,.04]],0xe5dbba,10)
      }
      box(2.38,1.15,5.4,.62,.021,.246,oak)
      for(let i=0;i<5;i++)turned(2.15+i*.114,1.171,5.4,[[0,.025],[.067,.036],[.071,0]],
        [0xab4f32,0xe5af40,0x9b312b,0x8c8b43,0xde9953][i],10)
    }
    for(let i=0;i<3;i++){
      const x=1.03+i*.23
      box(x,1.14,5.54,.054,.38,.054,brass)
      box(x,1.45,5.44,.056,.076,.22,brass)
      box(x,1.49,5.36,.049,.149,.049,coffee)
    }
    box(1.7,2.42,5.39,3.35,.3,.28,oak)
    f.text('ДУМКА',1.7,y+2.51,.155,-5.238,linen)
  }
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
      const a=x+(i-3.5)*(w-.26)/8,b=.18+.18*Math.sin(i*13+x*2)**2
      f.panel(a,y+h+.13,(w-.26)/8,b,.083-d,i%2?0x866046:0x68503b)
      for(const j of [-1,1])f.panel(a+j*.036,y+h+.21,.031,.055,.085-d,0xeac18d)
    }
    f.panel(x,y+h+.13,w-.25,.045,.09-d,coffee)
  }
  // Timber wainscot wraps the blind end of the entry passage.
  for(const [x,d,w,l] of [[-.91,turn/2,.06,turn],[0,turn-.085,1.94,.06],[.99,bar/2,.06,bar]]){
    box(x,0,d,w,1,l,oak)
    for(const h of [.07,.94,2.54])box(x,h,d,w+.05,.083,l+.05,walnut)
    for(let j=0;j<12;j++)box(x+(j/12-.5)*w,.14,d+(j/12-.5)*l,w>.1?.014:.074,.8,l>.1?.014:.074,coffee)
  }
  picture(0,1.23,turn-.12,1.38)
  if(!lod)bookcase(room,-.49,back-.11)
  picture(1.13,1.39,back-.106,1.02)
  picture(-.52,1.32,rear-.08,1.5)
  picture(1.74,1.22,rear-.08,1.95)
  picture(4.02,1.32,rear-.08,1.5)
  for(const x of [.52,2.95]){
    box(x,1.45,rear-.1,.12,.39,.075,brass)
    turned(x,1.62,rear-.22,[[0,.074],[.23,.15],[.25,0]],0xffdfa1,10,true)
  }
  picture(-.58,upper+1.23,back-.08,1.73)
  picture(2.18,upper+1.23,back-.08,1.73)
  function dining(t:typeof seats[number],h:number,room:ReturnType<typeof frame>,paired=false){
    const {box,point,f,turned}=room
    const {x,d,w,n}=t
    box(x,h+.73,d,w,.069,.79,walnut)
    const banquet=n>2
    if(banquet){
      box(x,h+.799,d,w+.024,.012,.81,linen)
      for(const side of [-1,1]){
        const z=d+side*.402
        box(x,h+.643,z,w+.024,.166,.016,linen)
        for(const t of [.657,.702])box(x,h+t,z,w+.025,.008,.019,oxblood)
        if(!lod)for(let k=-8;k<=8;k++){
          const u=x+k*.101
          const p=(a:number,b:number)=>point(u+a,h+.683+b,z+side*.011)
          f.poly(p(-.032,0),p(0,-.014*side),p(.032,0),p(0,.014*side),oxblood)
        }
      }
    }else if(!lod)board(room,x,h+.802,d,w,.79,0x99442a)
    if(h)booth(room,x,h,d-.61,w,-1)
    if(paired||!h&&d>7)booth(room,x,h,d+.61,w,1)
    for(const s of [-1,1])for(const j of [-1,1])box(x+s*(w/2-.092),h,d+j*.28,.076,.74,.076,oak)
    for(let i=0;i<n;i++){
      const a=x+w*((i+.5)/n-.5)
      const diamond=(u:number,v:number)=>point(a+u,h+.813,d+v)
      if(banquet)f.poly(diamond(-.315,0),diamond(0,-.376),diamond(.315,0),diamond(0,.376),oxblood)
      for(const s of [-1,1]){
        const b=d+s*.614
        if(!paired&&(s>0?!!h||d<7:!h)){
          box(a,h+.43,b,.432,.06,.422,honey)
          for(const j of [-1,1]){
            box(a+j*.183,h,b+s*.184,.049,.986,.052,walnut)
            box(a+j*.183,h,b-s*.161,.049,.45,.052,walnut)
          }
          for(const k of [.66,.833,.937])box(a,h+k,b+s*.185,.397,.063,.046,oak)
        }
        if(lod)continue
        const z=d+s*.228
        turned(a,h+.816,z,[[0,.087],[.022,.123],[.028,.12],[.01,.083],[.01,0]],0xfff8ee,14)
        turned(a+.171*s,h+.816,d+s*.12,[[0,.037],[.009,.011],[.071,.009],[.098,.036],[.158,.04]],0xe2e5db,8)
        for(const j of [-1,1])box(a+j*.145,h+.816,z,.015,.012,.168,0xe3e1c9)
        box(a-.19*s,h+.816,z,.052,.014,.18,0xffedce)
      }
      if(!lod){
        if(i%2===0)condiments(room,a,h+.815,d)
        else bottle(turned,a-.116,h+.817,d,i)
      }
    }
  }
  for(const t of seats)dining(t,0,room)
  for(const t of tables)dining(t,upper,room)
  // Across each window two padded benches face one another. Their
  // open ends face the aisle that connects to the stair landing.
  for(const x of bays){
    const a=origin+x*f.u+boothDepth*f.v,b=z0+x*f.v-boothDepth*f.u
    const bay=frame(new Face([a,b],[a+f.v,b-f.u],f.batches))
    dining({x:0,d:0,w:boothWidth,n:2},upper,bay,true)
  }

  partyRoom()
  function partyRoom(){
    const {left:l,right:r,front:n,back:b,door:c,half:w}=party,m=(l+r)/2,long=b-n,mid=(n+b)/2,h=upper
    slab(right,r,n,b,h)
    box(m,roof,mid,r-l,.12,long,plaster)
    // Whitewashed upper walls over timber, as the café was described in 2011.
    for(const [x,d,wide,deep] of [[r+.06,mid,.12,long],[m,n-.06,r-l+.24,.12],[m,b+.06,r-l+.24,.12]]){
      box(x,h,d,wide,roof-h,deep,plaster)
      box(x,h,d,wide+.05,.96,deep+.05,0x7c4736)
      for(const [a,t] of [[h,.1],[h+.94,.07],[roof-.13,.13]])box(x,a,d,wide+.12,t,deep+.12,oak)
    }
    for(const [p,q] of [[n,c-w],[c+w,b]])box(l-.02,h,(p+q)/2,.07,.96,q-p,0x7c4736)
    // Doorway: posts, a lintel and the wall above it. The leaf stands open.
    for(const s of [-1,1])box((right+l)/2,h,c+s*(w+.04),.26,2.16,.08,walnut)
    box((right+l)/2,h+2.12,c,.26,.1,w*2+.16,walnut)
    box((right+l)/2,h+2.22,c,.13,roof-h-2.22,w*2+.16,plaster)
    box(l+.52,h+.02,c-w-.03,.98,2.06,.05,oak)
    if(!lod)for(const [a,t] of [[.2,.78],[1.12,.8]])box(l+.52,h+a,c-w-.002,.7,t,.02,walnut)
    for(let i=1;i<4;i++)box(m,roof-.1,n+long*i/4,r-l,.1,.16,walnut)
    const {x,d,w:tw,l:tl,seats:count}=banquet
    box(x,h+.72,d,tw,.075,tl,walnut)
    box(x,h+.796,d,tw+.04,.012,tl+.05,linen)
    box(x,h+.809,d,.34,.006,tl-.3,oxblood)
    for(const s of [-1,1]){
      box(x+s*(tw/2+.018),h+.62,d,.014,.18,tl+.05,linen)
      box(x,h+.62,d+s*(tl/2+.022),tw+.04,.18,.014,linen)
      box(x,h,d+s*(tl/2-.42),.72,.72,.11,oak)
      box(x,h,d+s*(tl/2-.42),.9,.09,.2,walnut)
    }
    box(x,h+.26,d,.09,.11,tl-.8,oak)
    // Turned out by one seat row on both sides and a chair at each head.
    const chair=(cx:number,cd:number,ox:number,od:number)=>{
      box(cx,h+.43,cd,.42,.06,.42,honey)
      for(const a of [-1,1])for(const e of [-1,1]){
        const out=a*ox+e*od>0||(ox?a===ox:e===od)
        box(cx+a*.18,h,cd+e*.18,.048,out?1.0:.44,.048,walnut)
      }
      for(const k of [.62,.8,.93])box(cx+ox*.18,h+k,cd+od*.18,ox?.04:.38,.075,ox?.38:.04,oak)
    }
    for(let i=0;i<count;i++){
      const at=d+tl*((i+.5)/count-.5)
      for(const s of [-1,1]){
        chair(x+s*(tw/2+.17),at,s,0)
        if(lod)continue
        const px=x+s*.34
        turned(px,h+.81,at,[[0,.087],[.022,.123],[.028,.12],[.01,.083],[.01,0]],0xfff8ee,14)
        turned(px-s*.18,h+.815,at+.13,[[0,.037],[.009,.011],[.071,.009],[.098,.036],[.158,.04]],0xe2e5db,8)
        for(const j of [-1,1])box(px,h+.811,at+j*.15,.168,.012,.015,0xe3e1c9)
      }
      if(!lod){if(i%2)bottle(turned,x,h+.816,at,i);else condiments(room,x,h+.815,at)}
    }
    for(const s of [-1,1])chair(x,d+s*(tl/2+.17),0,s)
    picture(6.6,h+1.25,b-.05,1.2);picture(8.9,h+1.25,b-.05,1.2)
    // Wall lamps only: the hall was described as dim, lit by sconces.
    for(const at of [2,4.6])for(const u of [r-.1])
      {box(u,h+1.62,at,.1,.32,.09,brass);turned(u-.13,h+1.73,at,[[0,.075],[.22,.137],[.24,0]],0xffe6a3,10,true)}
    for(const u of [6.4,8.8]){box(u,h+1.62,n+.05,.1,.32,.09,brass);turned(u,h+1.73,n+.17,[[0,.075],[.22,.137],[.24,0]],0xffe6a3,10,true)}
    wheel(room,x,d,roof-.66,.7)
  }

  // Leave the upper landing clear. The lower pendant hangs over the
  // bottom of the flight where the double-height void has headroom.
  wheel(room,stair,5.94,3.8,.66)
  wheel(room,-.45,5.92,2.26,.46)
  for(const x of [-.49,4.07])wheel(room,x,11.25,2.32,.42)
  wheel(room,0,2.3,2.45,.255)
  wheel(room,1.62,3.56,roof-.61,.88)
}
