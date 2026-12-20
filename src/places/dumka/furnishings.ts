import type {Face,Vertex} from '../../masonry.ts'
import {football,hall,tables} from '../entrances/dumka.ts'

interface Room {
  f:Face
  box:(x:number,h:number,d:number,w:number,t:number,l:number,c:number)=>void
  point:(x:number,h:number,d:number)=>Vertex
  turned:(x:number,h:number,d:number,profile:number[][],c:number,n?:number,lit?:boolean)=>void
}
const gold=0xd1a264,dark=0x321f1b,cream=0xffeec8

// Orient each board independently, with continuous long grain and darker
// edges at the wall. UVs use the existing table scan at metre scale.
export function board({f,point}:Room,x:number,h:number,d:number,w:number,l:number,tint:number,shade=1){
  const b=f.batches.timber
  const vertex=(a:number,c:number)=>{
    const u=x+a*w*.5,v=d+c*l*.5
    const edge=Math.min(u-hall.left,hall.right-u,v,hall.back-v)
    const light=.66+.34*Math.max(0,Math.min(1,edge*2))+.27*Math.exp(-.42*v)
    let exposure=light*shade
    if(h===hall.upper)for(const t of tables){
      const dx=Math.max(0,Math.abs(u-t.x)-t.w/2+.11),dz=Math.max(0,Math.abs(v-t.d)-.58)
      exposure*=1-.54*Math.exp(-9*(dx*dx+dz*dz))
    }
    f.vertex(b,point(u,h,v),tint,(w>l?v:u)*.61+x*.37,(w>l?u:v)*.56+d*.33,exposure)
  }
  vertex(-1,-1);vertex(1,-1);vertex(1,1);vertex(-1,1)
  b.quad()
}

export function gameTable({box,point,f,turned}:Room){
  const {x,d,width:w,length:l,rod}=football
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const u=x+a*.295,v=d+b*.55
      box(u,0,v,.132,.7,.136,dark)
      box(u,.024,v,.14,.043,.142,gold)
    }
    box(x+a*w/2,.63,d,.065,.287,l,0x27563a)
    box(x+a*w/2,.917,d,.072,.016,l,0x764431)
    box(x,.63,d+a*l/2,w+.066,.26,.06,dark)
    box(x,.76,d+a*(l/2-.034),.2,.095,.012,0x110e0c)
    for(let j=0;j<9;j++)box(x+(j-4)*.035,.898,d+a*l/2,.026,.033,.033,a>0?cream:0xb33122)
  }
  box(x,.64,d,w,.117,l,0x24704b)
  for(let i=-1;i<=1;i++)box(x,.758,d+i*.624,w-.13,.003,.009,cream)
  for(const a of [-1,1])box(x+a*.325,.758,d,.008,.003,1.25,cream)
  const arc=(a:number,r:number)=>point(x+Math.cos(a)*r,.762,d+Math.sin(a)*r)
  for(let i=0;i<20;i++)f.poly(arc(i*.314,.114),arc(i*.314,.12),arc((i+1)*.314,.12),arc((i+1)*.314,.114),cream)
  for(const [i,n] of [1,2,3,5,5,3,2,1].entries()){
    const v=d+(i-3.5)*.161,s=[0,1,3,5].includes(i)?-1:1
    box(x,.836,v,rod-.17,.014,.014,0xc6c8bf)
    box(x+s*(rod/2-.082),.825,v,.164,.037,.039,dark)
    for(let j=0;j<n;j++){
      const u=x+(j-(n-1)/2)*.56/n+.035*Math.sin(i*9)
      box(u,.769,v,.021,.044,.024,dark)
      box(u,.813,v,.04,.051,.036,s>0?cream:0xc33022)
      box(u,.864,v,.026,.027,.026,gold)
    }
  }
  turned(x+.105,.762,d+.03,[[0,.006],[.017,.018],[.034,.004]],cream,8)
}

// Stitched leather channels and a rolled top follow the window banquettes.
export function booth({box,f,point}:Room,x:number,h:number,d:number,w:number,s:number){
  box(x,h,d,w,.35,.42,dark)
  box(x,h+.35,d,w,.115,.49,0x60392b)
  box(x,h+.445,d,w,.018,.495,0x946342)
  const n=Math.ceil(w/.206),step=w/n
  const profile=[[.42,.06],[.92,.105],[1.03,.128],[1.075,.174],[1.086,.227],[1.045,.279],[.42,.28]]
  const vertex=(u:number,i:number,t:number)=>{
    const [a,b]=profile[i]
    return point(u,h+a,d+s*(b-(i<3?.018:0)*Math.sin(t*Math.PI)))
  }
  for(let j=0;j<n;j++){
    const start=x-w/2+j*step
    for(let i=1;i<profile.length;i++)for(let k=0;k<4;k++){
      const p=(m:number,r:number)=>vertex(start+step*m/4,r,m/4)
      const a=p(k,i-1),b=p(k+1,i-1),c=p(k+1,i),e=p(k,i)
      const tint=i===3?0x835541:0x533126
      const shade=k===0?.63:k===3?.82:1.1
      if(s===1)f.poly(a,b,c,e,tint,shade)
      else f.poly(b,a,e,c,tint,shade)
    }
  }
  for(const a of [-1,1])box(x+a*(w/2-.016),h+.43,d+s*.177,.034,.61,.185,0x4a3026)
}

export function condiments({box,turned,point,f}:Room,x:number,h:number,d:number){
  box(x,h,d,.195,.016,.103,dark)
  for(const s of [-1,1]){
    const a=x+s*.053
    turned(a,h+.016,d,[[0,.028],[.08,.028],[.088,.019]],s<0?cream:0x78412b,8)
    turned(a,h+.103,d,[[0,.023],[.02,.019],[.026,0]],gold,8)
    const p=(u:number,v:number)=>point(x+u,h+v,d+s*.04)
    f.poly(p(-.018,.02),p(.018,.02),p(.083,.174),p(-.058,.155),cream)
    f.poly(p(.018,.02),p(-.018,.02),p(-.058,.155),p(.083,.174),cream)
  }
}

export function wheel({turned,point,f}:Room,x:number,d:number,h:number,r:number){
  turned(x,h,d,[[0,.1],[.14,.12],[.17,.027],[(h<hall.upper?hall.upper-.16:hall.roof)-h,.027]],dark)
  const rim=(i:number,h1:number)=>point(x+r*.52*Math.cos(i*Math.PI/12),h+h1,d+r*.52*Math.sin(i*Math.PI/12))
  for(let i=0;i<24;i++){
    f.poly(rim(i,.018),rim(i+1,.018),rim(i+1,-.026),rim(i,-.026),gold)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a)
    const p=(l:number,j:number,t:number)=>point(x+dx*l-dz*j,h+t,d+dz*l+dx*j)
    f.poly(p(.07,.027,0),p(r,.027,0),p(r,-.027,0),p(.07,-.027,0),0x99582d)
    for(const j of [-.027,.027]){
      const a=p(.07,j,0),b=p(r,j,0),c=p(r,j,.058),e=p(.07,j,.058)
      if(j<0)f.poly(a,b,c,e,dark)
      else f.poly(b,a,e,c,dark)
    }
    for(const k of i%2?[.91]:[.91,.51]){
      const u=x+r*k*dx,v=d+r*k*dz,drop=k>.6?.31:.49
      turned(u,h-drop,v,[[.12,.052],[.16,.052],[.215,.021],[drop,.021]],0x916036)
      turned(u,h-drop,v,[[0,0],[.014,.051],[.127,.051]],0xffe198,8,true)
      turned(u,h-drop,v,[[0,.055],[.012,.055]],gold)
    }
  }
}

// The photographed bookcase uses alternating sloped shelves. Front and
// top faces share the same slope so the spines rest flush against the wood.
export function bookcase({box,point,f}:Room,x:number,d:number){
  box(x,1.16,d,1.94,1.18,.08,0x593827)
  for(const s of [-1,1])box(x+s*.94,1.16,d-.09,.063,1.18,.23,dark)
  for(const h of [1.16,2.29])box(x,h,d-.09,1.93,.058,.23,dark)
  const colors=[0x8c4536,0x4b6560,0xd5be8f,0x322a22,0x85613c,0x52607a]
  for(let i=0;i<3;i++){
    const s=i===1?-1:1
    const at=(a:number,b:number,t:number)=>point(x+(i-1)*.6+a-.3-b*s*.64,1.42+(a-.3)*s*.64+b,d-t)
    const part=(a:number,b:number,w:number,h:number,t:number,c:number)=>{
      const p=(u:number,v:number,l=t)=>at(a+u*w,b+v*h,l)
      f.poly(p(0,0),p(1,0),p(1,1),p(0,1),c)
      f.poly(p(0,1),p(1,1),p(1,1,.04),p(0,1,.04),c,1.36)
    }
    part(0,0,.6,.041,.214,0x976649)
    for(let j=0;j<12;j++){
      const h=.153+(j*7+i*3)%8*.014,u=.15+.036*j
      part(u,.041,.034,h,.19,colors[(i+j)%colors.length])
      part(u,.083,.034,.009,.196,cream)
    }
  }
  for(let i=0;i<6;i++){
    const a=x+(i-2.5)*.288
    box(a,1.89,d-.051,.23,.302,.019,cream)
    box(a,1.94,d-.064,.193,.221,.016,colors[i])
    box(a,1.94,d-.076,.153,.074+i*.014,.014,0xb49975)
  }
}
