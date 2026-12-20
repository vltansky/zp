import * as T from 'three'
import {loveWall,portico} from './culturePlan.ts'
import {leaf} from './climbers.ts'
import {condenser, strip} from './fittings.ts'
import {Face,hash,type Batches,type Vertex} from './masonry.ts'
import type {Building,Elevation,Point} from './types.ts'

const hallId=52501583
const cinemaId=60908465
const ivory=0xe8dfcd
const trim=0xeee7d6
const ashlar=0xc0a588
const granite=0x6e797d
const zinc=0x69747d

function faces(b:Batches,p:Point[]){
  const clockwise=T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))
  return p.map((a,i)=>{
    const next=p[(i+1)%p.length]
    return clockwise?new Face(a,next,b):new Face(next,a,b)
  })
}

function window(f:Face,x:number,y:number,w:number,h:number,seed:number,hall=false){
  const frame=hall?0x43352f:0xa5a5a0
  f.box(x,y-.022,w+.19,h+.11,.041,.048,hall?0x95877a:0x73665a)
  f.panel(x,y,w,h,.048,frame)
  f.pane(x,y+.035,w-.08,h-.073,.056,seed%12,hall?0x998681:0xaaaeb0)
  if(hall){
    f.box(x,y,.075,h,.081,.054,frame)
    f.box(x,y+h*.7,w,.071,.081,.054,frame)
  }
  f.box(x,y-.10,w+.22,.076,.17,.19,hall?trim:0xb5a18b)
}

function cornice(f:Face,y:number,col:number,lod:number){
  for(const [rise,height,out] of [[0,.11,.16],[.17,.17,.26],[.62,.16,.52],[.78,.14,.64]]){
    f.box(f.length/2,y+rise,f.length+out*.46,height,out,out+.04,col)
  }
  if(lod<2)for(let x=.36;x<f.length-.24;x+=.56){
    f.box(x,y+.31,.25,.31,.33,.35,col)
    f.box(x,y+.40,.33,.16,.43,.43,col)
  }
}

function floorAt(f:Face,ground:Elevation,x:number,d:number){
  return ground(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)
}

// Subdivide the grade so the paving meets the existing paths without a collision change.
function apron(f:Face,span:number,depth:number,ground:Elevation,lod:number){
  const start=(f.length-span)/2,end=start+span
  const surface=(x:number,d:number):Vertex=>[x,floorAt(f,ground,x,d)+.050,d]
  const thickness=lod===0?.63:lod===1?1.4:2.5
  for(let i=0,d=.10;d<depth;i++,d+=thickness){
    const back=d,front=Math.min(depth,d+thickness)
    let x=start
    for(let j=0;x<end-.007;j++){
      const c=Math.min(end,x+(i%2&&j===0?thickness:thickness*1.9))
      const border=i===0||front===depth||j===0||c===end
      const tinted=i%9===4&&i>4
      f.poly(surface(x,front-.007),surface(c-.007,front-.007),surface(c-.007,back),surface(x,back),
        border?0x999184:tinted?0xa58f83:0xafa9a0,.79+hash(i*431+j*1889)*.21)
      x=c
    }
  }
}

function hallPlantings(f:Face,m:number,ground:Elevation,lod:number){
  for(const side of [-1,1]){
    const x=m+side*11.03,d=7.16
    const grade=floorAt(f,ground,x,d)
    f.box(x,grade-.12,4.42,.26,d+1.06,2.12,0x8e8172,true)
    f.box(x,grade+.08,4.16,.09,d+.95,1.90,0x514b33,true)
    // Keep the clipped silhouette at distance, then break up its edge with foliage nearby.
    for(const offset of [-1.12,0,1.18]){
      const height=offset===0?1.89:.52,width=offset===0?.54:.46
      const radius=(t:number)=>width*Math.pow(Math.max(.03,1-t),.6)*Math.min(1,.58+t*3.8)
      for(let j=0;j<10;j++){
        drum(f,x+offset,d,grade+.16+height*j/10,height*.10,radius(j/10),radius((j+1)/10),lod===0?16:8,0x374a31)
      }
      if(lod===0)for(let i=0;i<160;i++){
        const t=hash(i*149+31),a=i*2.399,r=radius(t)*(.91+hash(i*403+9)*.20)
        const p:Vertex=[x+offset+Math.sin(a)*r,grade+.15+t*height,d+Math.cos(a)*r]
        leaf(f,p,.19,.17,hash(i*971)*2.2-1.1,-a,[0x526744,0x495d3b,0x425639][i%3],.11)
      }
    }
    if(lod===2)continue
    const rail=d+.97,w=4.12
    f.box(x,grade+.57,w,.046,rail,.047,0x504943,true)
    f.box(x,grade+.21,w,.034,rail,.046,0x504943,true)
    for(let i=-8;i<=8;i++){
      f.box(x+i*.244,grade+.16,i%8===0?.075:.025,.43,rail+.016,.046,0x45423b,true)
    }
  }
}

function steps(f:Face,x:number,w:number,y:number,ground:Elevation,count:number){
  const grade=ground(f.x+x*f.u-f.v*2.7,f.z+x*f.v+f.u*2.7)
  for(let i=0;i<count;i++){
    const front=2.8-i*.41
    const top=grade+(y-grade)*(i+1)/count
    f.box(x,grade-.12,w,top-grade+.12,front,front+.05,i%2?0x686d6f:0x777c7c)
    f.box(x,top-.047,w+.05,.05,front+.033,.22,0x93918b)
  }
}

function opening(f:Face,x:number,y:number,w:number,h:number,seed:number,stone:number,metal:number,leaves=3){
  f.box(x,y-.07,w+.78,h+.48,.22,.24,stone)
  f.box(x,y,w+.23,h+.17,.242,.13,metal)
  for(let i=0;i<leaves;i++){
    const center=x+((i+.5)/leaves-.5)*w
    f.pane(center,y+.09,w/leaves-.052,h-.19,.251,(seed+i+3)%8,0x9eaaa6)
    f.box(center,y+.08,w/leaves-.045,.40,.269,.073,metal)
  }
  f.box(x,y+2.02,w,.105,.291,.069,metal)
  for(let i=0;i<=leaves;i++)f.box(x+(i/leaves-.5)*w,y-.01,.07,h+.053,.292,.075,metal)
  for(const s of leaves===2?[-.08,.08]:[-.17,.17])f.box(x+s*w,y+.97,.052,.29,.348,.09,0xb0a698)
}

function drum(f:Face,x:number,d:number,y:number,h:number,r:number,top:number,n:number,col:number){
  const point=(i:number,k:number,v:number):Vertex=>{
    const a=i*Math.PI*2/n
    return [x+Math.sin(a)*k,y+v,d+Math.cos(a)*k]
  }
  for(let i=0;i<n;i++){
    f.poly(point(i,r,0),point(i+1,r,0),point(i+1,top,h),point(i,top,h),col)
  }
}

function capital(f:Face,x:number,y:number,d:number,lod:number){
  f.box(x,y,1.12,.14,d+.53,1.06,trim,true)
  f.box(x,y+.55,1.49,.12,d+.73,1.45,trim,true)
  f.box(x,y+.67,1.58,.15,d+.79,1.56,trim,true)
  if(lod<2)for(const side of [-1,1]){
    strip(f,x+side*.17,y+.19,x+side*.48,y+.58,d+.62,.123,0xb3a48e)
    strip(f,x+side*.46,y+.54,x+side*.64,y+.43,d+.68,.106,trim)
    f.box(x+side*.47,y+.35,.34,.15,d+.69,.33,trim,true)
  }
}

// Low relief traced as paired lit and recessed strokes. The oblique photo
// resolves the scrolls, but provides no legible text or coat of arms.
function scroll(f:Face,m:number,y:number,side:number,d:number,width:number,path:Point[]){
  for(let i=1;i<path.length;i++){
    const [u,v]=path[i-1],[x,z]=path[i]
    strip(f,m+side*u,y+v,m+side*x,y+z,d,width*1.65,0x9d8d78)
    strip(f,m+side*u,y+v+width*.3,m+side*x,y+z+width*.3,d+.047,width,trim)
  }
}

function hallRoof(f:Face,y:number,l:number,r:number,depth:number,rise:number,lod:number){
  const m=(l+r)*.5, peak=y+rise
  f.poly([l,y,1.93],[r,y,1.93],[m,peak,1.93],[m,peak,1.93],0xdac6ac)
  f.poly([l,y,-depth],[l,y,2.21],[m,peak,2.21],[m,peak,-depth],zinc)
  f.poly([r,y,2.21],[r,y,-depth],[m,peak,-depth],[m,peak,2.21],zinc)
  f.poly([r,y,-depth],[l,y,-depth],[m,peak,-depth],[m,peak,-depth],ivory)
  for(const [a,c] of [[l,m],[m,r]]){
    const ya=a===m?peak:y,yc=c===m?peak:y
    for(const [out,width,col] of [[2.02,.74,0x847b6b],[2.1,.43,trim],[2.23,.095,zinc]]){
      strip(f,a,ya,c,yc,out,width,col)
    }
    if(lod<2)for(let s=.04;s<.985;s+=.037){
      f.box(a+(c-a)*s,ya+(yc-ya)*s-.32,.24,.22,2.14,.24,trim)
    }
  }
  for(const side of [-1,1]){
    scroll(f,m,y,side,1.98,.14,[[0,.43],[.74,.66],[.85,1.26],[.54,1.67],[.38,2.17],[.61,2.38],[.79,2.23],[.61,2.09]])
    scroll(f,m,y,side,2.04,.11,[[0,.81],[.22,1.36],[.11,2.08],[0,2.78]])
    for(let j=0;j<7;j++){
      const base=m+side*(.8+j*.72),v=y+.48+(j%2)*.11
      scroll(f,base,v,side,2,.085,[[0,.19],[.34,0],[.72,.13],[.91,.44]])
      if(lod<2)scroll(f,base,v,side,2.07,.086,[[.3,.04],[.28,.29],[.02,.43]])
    }
  }
  f.box(m,peak,.044,2.94,-1.16,.054,0xc7c7bc,true)
  for(let i=0;i<16;i++){
    const a=m+2.1*i/16,c=m+2.1*(i+1)/16
    const u=peak+2.8+Math.sin(i*.6)*.077-i*.009,v=peak+2.8+Math.sin((i+1)*.6)*.077-(i+1)*.009
    const d=-1.16+Math.sin(i*.65)*.115,e=-1.16+Math.sin((i+1)*.65)*.115
    for(const [offset,col] of [[0,0x2769ab],[.46,0xf0ce4c]]){
      const p:Vertex=[a,u-offset-.46,d],q:Vertex=[c,v-offset-.46,e],r:Vertex=[c,v-offset,e],s:Vertex=[a,u-offset,d]
      f.poly(p,q,r,s,col)
      f.poly(q,p,s,r,col,.86)
    }
  }
}

function hall(b:Batches,building:Building,ground:Elevation,lod:number,cap:RoofCap){
  const p=building.p,sides=faces(b,p)
  const front=sides[13],m=front.length*.5
  const {columns,windows,doors}=portico(front.length)
  const y=ground(front.x+m*front.u,front.z+m*front.v)+.73
  const top=y+15.38
  cap(b,p,top,zinc)
  for(const [i,f] of sides.entries()){
    const w=f.length,x=w/2
    f.panel(x,y-2,w,2.27,0,0x99948b,b.basement,2.6,.77)
    f.panel(x,y+.27,w,3.49,0,0xc6b69e,b.stucco,2.8)
    f.panel(x,y+3.75,w,top-y-3.75,0,i===13?0xb1a18e:ivory,b.stucco,3.75,.94)
    for(let h=.79;h<3.58;h+=.51)f.box(x,y+h,w,.048,.049,.056,0x9e8d77)
    for(const [h,t,d] of [[3.48,.13,.16],[3.62,.18,.28],[3.80,.16,.16]]){
      f.box(x,y+h,w+.1,t,d,d+.025,trim)
    }
    cornice(f,top-.87,trim,lod)
    const n=i===13?windows.length:Math.max(1,Math.round(w/(i===11||i===15?3.18:3.5)))
    for(let j=0;j<n;j++){
      const u=i===13?windows[j]:w*(j+.5)/n
      if(i!==13)window(f,u,y+.76,Math.min(1.31,w*.45),2.20,j+8,true)
      for(let row=0;row<3;row++){
        if(w<5&&row)continue
        window(f,u,y+4.23+row*3.21,Math.min(1.45,w*.48),2.27,j+row*3,true)
        if(lod===0&&i!==13&&w>10&&hash(i*193+j*17+row)>.58)condenser(f,u+.67,y+4.02+row*3.21,true)
      }
    }
    if(i!==13&&w>6&&lod<2)for(let j=0;j<=n;j+=2){
      const u=.41+j*(w-.82)/n
      f.box(u,y+4.02,.62,9.21,.105,.20,trim)
      f.box(u,y+3.95,.79,.27,.20,.27,trim)
      f.box(u,y+13.14,.84,.27,.205,.28,trim)
      capital(f,u,y+13.13,-.37,1)
    }
    if(i!==13&&w>15&&lod===0)for(const u of [w*.13,w*.86]){
      f.box(u,y+.18,.089,top-y-.23,.225,.11,0x788088,true)
    }
  }
  for(const edge of [11,15]){
    const wing=sides[edge],w=wing.length,l=-.27,r=w+.27,a:[number,number,number]=[3.1,top+2.72,-9],c:[number,number,number]=[w-3.1,top+2.72,-9]
    // Two small dormers on each flanking hip sit back from the cornice.
    for(const x of [w*.29,w*.71]){
      const base=top+.69,d=-2.14
      wing.box(x,base,1.83,1.13,d,3.32,ivory,true)
      wing.panel(x,base+.12,.84,.86,d+.03,0x534e49)
      wing.poly([x-1.12,base+1.13,d],[x+1.12,base+1.13,d],[x,base+1.82,d],[x,base+1.82,d],trim)
      for(const sign of [-1,1]){
        const e=x+sign*1.15
        strip(wing,e,base+1.13,x,base+1.84,d+.07,.12,zinc)
        wing.poly([e,base+1.13,d],[x,base+1.84,d],[x,base+1.84,-6.52],[e,base+1.13,-6.52],zinc)
      }
    }
    wing.poly([l,top,.38],[r,top,.38],c,a,zinc)
    wing.poly([r,top,-16],[l,top,-16],a,c,zinc,.83)
    wing.poly([l,top,-16],[l,top,.38],a,a,zinc)
    wing.poly([r,top,.38],[r,top,-16],c,c,zinc)
  }
  front.box(m,y+3.43,front.length+.36,.40,1.87,1.92,trim,true)
  front.box(m,y+3.73,front.length+.44,.14,1.95,2.0,trim,true)
  const colDepth=1.14
  for(const x of columns){
    front.box(x,y+3.83,1.37,.24,colDepth+.68,1.36,trim,true)
    drum(front,x,colDepth,y+4.06,.24,.60,.54,16,trim)
    drum(front,x,colDepth,y+4.30,8.88,.52,.42,lod===2?8:20,ivory)
    if(lod===0)for(let j=1;j<6;j++){
      const r=.52-j*.015
      drum(front,x,colDepth,y+4.30+j*1.45,.031,r+.004,r+.001,20,0xbdb09c)
    }
    drum(front,x,colDepth,y+13.24,.52,.43,.64,12,0xd3c6af)
    if(lod<2)for(const side of [-1,1]){
      scroll(front,x,y+13.16,side,colDepth+.73,.053,[[.07,.13],[.11,.38],[.32,.55],[.48,.53],[.51,.41],[.39,.39]])
    }
    capital(front,x,y+13.16,colDepth,lod)
  }
  front.box(m,top-1.34,front.length+.26,.52,1.91,2.0,trim,true)
  for(const [h,t,d] of [[.86,.19,1.51],[.45,.16,1.67],[.19,.14,1.81]]){
    front.box(m,top-h,front.length+.44,t,d+.51,2.42,trim,true)
  }
  front.box(m,top-.67,front.length+.22,.22,2.02,.32,0x887965)
  if(lod<2)for(let j=0;j<40;j++){
    front.box((j+.5)*front.length/40,top-.71,.31,.23,2.21,.39,trim)
  }
  hallRoof(front,top,-.13,front.length+.13,12.3,4.24,lod)
  for(const [i,x] of windows.entries()){
    if(doors.includes(x))opening(front,x,y,2.05,3.04,i,0xc5b6a0,0x694635,2)
    else window(front,x,y+.57,1.37,2.30,3+i,true)
  }
  if(lod<2){
    for(let i=1;i<doors.length;i++)front.box((doors[i-1]+doors[i])/2,y+1.93,.75,1,.10,.09,0x233d66)
    front.text('206',doors[2]+1.74,y+2.45,.29,.081,0x3d4950)
  }
  apron(front,front.length+1.8,24.0,ground,lod)
  hallPlantings(front,m,ground,lod)
  steps(front,m,16,y,ground,5)
}

function poster(f:Face,x:number,y:number,w:number,seed:number){
  const warm=seed%2!==0
  f.box(x,y,w,1.78,.335,.30,0xbab6a5)
  f.panel(x,y+.065,w-.12,1.64,.344,warm?0x684039:0x314d60)
  for(let i=0;i<27;i++){
    const u=x+(hash(seed*751+i*353)-.5)*w*.76
    const h=y+.22+hash(seed*1459+i*733)*1.29
    const tones=warm?[0xda945c,0xd3a17b,0x965647,0x633430]:[0x536e86,0x799bab,0x383956,0x776389]
    f.panel(u,h,.035+hash(i*419)*.29,.036+hash(i*383)*.31,.348+i*.0003,tones[i%tones.length])
  }
  f.text('КІНО',x,y+.27,.235,.37,warm?0xffd88f:0xe1ded2)
  f.text('АФІША',x,y+.12,.109,.369,0xe9dfcf)
}

type ScriptPoint=[number,number]
type ScriptLetter={width:number,strokes:ScriptPoint[][]}
const marqueeLetters:ScriptLetter[]=[
  {width:1.15,strokes:[[[.01,.08],[.21,.21],[.51,.24],[.85,.19],[1.00,.34],[.90,.58],[.72,.76],[.43,.83],[.19,.77],[.13,.67],[.35,.71],[.80,.72]],[[.68,.88],[.59,.64],[.46,.40],[.29,.13],[.18,.05],[.33,.03],[.73,.05],[1.08,.14]]]},
  {width:.68,strokes:[[[0,.13],[.13,.38],[.38,.50],[.49,.37],[.48,.18],[.31,.05],[.13,.09],[.14,.29],[.33,.42],[.47,.37],[.51,.21],[.66,.20]]]},
  {width:.67,strokes:[[[0,.19],[.15,.42],[.31,.69],[.46,.88],[.55,.83],[.52,.68],[.35,.48],[.15,.27],[.21,.40],[.45,.48],[.55,.35],[.41,.28],[.21,.28],[.43,.29],[.50,.13],[.34,.05],[.18,.10],[.21,.20],[.66,.18]]]},
  {width:.95,strokes:[[[0,.14],[.20,.38],[.13,.53],[.04,.48],[.12,.36],[.40,.30]],[[.56,.49],[.43,.29],[.31,.05]],[[.84,.52],[.69,.43],[.53,.31],[.67,.24],[.68,.09],[.79,.09],[.93,.18]]]},
  {width:.58,strokes:[[[0,.18],[.22,.26],[.43,.38],[.44,.49],[.34,.52],[.19,.37],[.14,.19],[.25,.08],[.38,.09],[.57,.19]]]},
  {width:.67,strokes:[[[0,.16],[.17,.34],[.28,.49],[.10,.08]],[[.16,.23],[.42,.28],[.54,.46],[.41,.25],[.38,.11],[.49,.10],[.66,.18]]]},
  {width:.67,strokes:[[[0,.17],[.20,.39],[.27,.49],[.13,.26],[.07,.07]],[[.56,.50],[.47,.43],[.24,.27],[.44,.29],[.44,.16],[.47,.10],[.66,.19]]]},
  {width:.66,strokes:[[[0,.15],[.19,.37],[.38,.50],[.47,.42],[.37,.22],[.23,.10],[.11,.16],[.16,.33],[.31,.43]],[[.49,.48],[.40,.24],[.41,.12],[.52,.12],[.66,.28]]]},
]

function marquee(f:Face,x:number,y:number,lod:number){
  const width=37.3,d=.95
  f.box(x,y-.155,width+.22,.17,d+.036,1.12,0x49342d,true)
  f.box(x,y,width,.88,d,1.12,0x7b2722,true)
  f.box(x,y+.86,width+.2,.045,d+.02,1.16,0xbd7a58,true)
  const color=0xead2a4,scale=1.99
  let u=x-5.99
  for(const letter of marqueeLetters){
    for(const points of letter.strokes){
      const path=new T.SplineCurve(points.map(([a,b])=>new T.Vector2(u+a*scale,y+.054+b*1.14)))
      const smooth=path.getPoints(points.length*(lod===0?3:2))
      for(let i=1;i<smooth.length;i++){
        const a=smooth[i-1],b=smooth[i]
        strip(f,a.x,a.y,b.x,b.y,d+.033,.135,0x4c2118)
        strip(f,a.x,a.y+.018,b.x,b.y+.018,d+.052,.093,color)
      }
    }
    u+=letter.width*scale
  }
  for(const side of [-1,1])f.text('К І Н О Т Е А Т Р',x+side*13.1,y+.21,.51,d+.02,color)
  if(lod<2)for(let i=-6;i<=6;i++){
    f.box(x+i*2.75,y-.10,.31,.048,d-.36,.16,0xdab994,true)
  }
}

// An original faceted heart and a sample of multilingual greetings.
// Dimensions from the July 2015 report, placement estimated in docs/culture.md.
function paintLoveWall(f:Face,base:number,lod:number){
  const m=f.length/2
  f.panel(m,base,19,5.32,.055,0xe8e4d9)
  if(lod<2)f.box(m,base-.13,f.length,.105,.15,.13,0x70665e)
  const outline=[[0,.43,3.86],[.96,1.54,4.63],[1.62,2.34,4.45],[1.95,3.07,3.89]]
  for(const side of [-1,1]){
    for(let i=1;i<outline.length;i++){
      const [a,b]=side===1?[outline[i-1],outline[i]]:[outline[i],outline[i-1]]
      const x=m+side*a[0],u=m+side*b[0]
      f.poly([x,base+a[1],.064],[u,base+b[1],.064],[u,base+b[2],.064],[x,base+a[2],.064],
        side===1?[0,0xba2942,0xc7344a,0xd94a64][i]:[0,0xd53652,0xe35167,0xec7383][i])
    }
  }
  if(lod===2)return
  f.text('Я КОХАЮ ТЕБЕ',m,base+.04,.31,.07,0xa13747)
  const words=['I LOVE YOU','JE T’AIME','TE AMO','ICH LIEBE DICH','TI AMO','IK HOU VAN JOU','TE QUIERO','EU TE AMO']
  for(let i=0;i<words.length;i++){
    const row=i%4,side=i<4?-1:1
    f.text(words[i],m+side*(5.4+(row%2)*.72),base+.76+row*1.06,.43,.07,[0x426d53,0xa54153,0x4b545c][i%3])
  }
}

function cinema(b:Batches,building:Building,ground:Elevation,lod:number,cap:RoofCap){
  const p=building.p,sides=faces(b,p),facade=sides[1],mid=facade.length*.5
  const y=ground(facade.x+mid*facade.u,facade.z+mid*facade.v)+.72
  const top=y+18.04
  cap(b,p,top,0x77746e)
  for(const [i,f] of sides.entries()){
    const w=f.length,center=w/2,street=i===1
    f.panel(center,y-1.80,w,top-y+1.8,0,ashlar,b.paint,4,.84)
    f.panel(center,y-1.30,w,2.54,.021,granite,b.basement,3,.70)
    const mural=loveWall(p[i],p[(i+1)%p.length])
    if(mural)paintLoveWall(f,floorAt(f,ground,center,0)+.6,lod)
    else f.box(center,y+1.16,w,.14,.128,.14,0x687073)
    cornice(f,top-.92,0xc5b39b,lod)
    if(lod<2&&w>2)for(let row=0;row<46;row++){
      const h=y+1.33+row*.34
      f.panel(center,h,w,.017,.033,0x75685d,b.plain,3,.67)
      if(lod===0&&street)for(let x=.42+(row%2)*.40;x<w-.14;x+=.81){
        const rnd=hash(i*6730+row*211+Math.floor(x)*352)
        f.panel(x,h+.015,.014,.322,.038,0x77675c,b.plain,3,.6+rnd*.37)
        if(rnd>.61)f.panel(x+.27,h+.027,.42,.296,.036,rnd>.87?0xbca68c:0xac957c,b.paint,2.4,.88)
      }
    }
    const n=Math.max(1,Math.round(w/(street?3.32:3.75))),bay=w/n
    for(let j=0;j<n;j++){
      const x=(j+.5)*bay
      const entrance=street&&Math.abs(x-center)<16.8
      if(!entrance&&!mural)window(f,x,y+1.33,Math.min(1.66,w*.52),1.49,j+3)
      for(let row=0;row<4;row++){
        const h=y+(row===0?5.62:4.68+row*3.12)
        window(f,x,h,Math.min(street?1.91:1.66,w*.52),1.84,j+row*3)
        if(lod===0&&street&&hash(j*249+row*17)>.72)condenser(f,x+.64,h-.17,true)
      }
      if(street&&j%2===0&&j){
        f.box(x-bay/2,y+1.30,.59,16.12,.12,.14,0xa9937d)
        f.box(x-bay/2,y+1.30,.14,16.12,.16,.16,0xb39a81)
      }
    }
  }
  const transoms=['','ZIFF','КІНОКОНЦЕРТНИЙ ЗАЛ','VERTICAL','']
  for(let i=-2;i<=2;i++){
    const x=mid+i*6.19
    opening(facade,x,y,3.35,4.06,i,granite,0x403b34)
    if(!transoms[i+2])continue
    facade.box(x,y+2.60,3.63,1.53,.305,.10,0xc1a981)
    facade.panel(x,y+2.71,3.39,1.31,.310,0x883d34)
    facade.text(transoms[i+2],x,y+3.12,i===0?.226:.47,.319,0xf1d2a8)
  }
  if(lod<2)for(let i=-2;i<2;i++)poster(facade,mid+(i+.5)*6.19,y+.29,1.51,i+4)
  apron(facade,37,10.7,ground,lod)
  steps(facade,mid,32.0,y,ground,4)
  marquee(facade,mid,y+4.61,lod)
}

type RoofCap=(b:Batches,p:Point[],y:number,color:number)=>void

export function culture(b:Batches,building:Building,ground:Elevation,lod:number,cap:RoofCap){
  // These landmarks own their full mapped shells. Additional apartment windows
  // and balcony meshes would show through the cinema portals and hall portico.
  if(building.id===hallId)hall(b,building,ground,lod,cap)
  else if(building.id===cinemaId)cinema(b,building,ground,lod,cap)
  else return false
  return true
}
