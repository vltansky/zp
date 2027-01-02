import {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {axes,block,sides,type Lod,type Rect} from './parts/masses.ts'
import {dark,door} from './parts/openings.ts'

// The river port station, after a photograph from the pier. Only the river side is documented:
// the other sides repeat its storeys without the gallery.
const concrete=0xb1aea4,stain=0xa39a88,white=0xdcdad3,tile=0xcdc3a4,rust=0x85604c,brown=0x6f564c
const iron=0xaeb2b4,yellow=0xc3a24e,blue=0x2f7fa8,shade=0x4b4a46,roof=0x85817a
const gallery=4.5,high=17.6
// The upper floors stand back from the gallery, whose edge is the mapped outline.
const west:Rect=[0,15.2,-18,-.1],office:Rect=[14.7,68.2,-18,5.1],link:Rect=[68,74,-22.8,-1.4],hall:Rect=[73.8,129.5,-23.1,-2.6]

function railing(f:Face,x0:number,x1:number,y:number,d:number,lod:Lod,col:number){
  const m=(x0+x1)/2,l=x1-x0
  for(const h of lod?[1]:[.25,.5,.75,1])f.box(m,y+h,l,h===1?.08:.045,d,.05,col,true)
  if(lod===2)return
  const n=Math.max(1,Math.round(l/(lod?4.2:1.4)))
  for(let i=0;i<=n;i++)f.box(x0+l*i/n,y,.06,1.02,d,.06,col,true)
}

/** The closed concrete storey and the two ribbons of windows over it. */
function floors(f:Face,x0:number,x1:number,y:number,lod:Lod,loggia=false){
  const l=x1-x0,m=(x0+x1)/2,n=Math.max(1,Math.round(l/3.55)),at=axes(x0,x1,n)
  for(const x of at){
    f.panel(x,y+8.1,1.15,3.2,.03,stain)
    f.panel(x,y+8.5,.85,2.5,.05,dark)
    if(!lod)f.box(x,y+8.35,1.1,.14,.16,.16,concrete)
  }
  for(const [a,b] of [[12.9,14.2],[15.2,16.4]]){
    f.panel(m,y+a,l,b-a,.02,0x6c6b66)
    for(const [i,x] of at.entries()){
      if(loggia&&i>n-3){f.panel(x,y+a-.05,l/n-.3,b-a+.1,.06,0x26282a);continue}
      if(lod===2)f.panel(x,y+a+.1,l/n-.5,b-a-.15,.05,dark)
      else for(const k of [-1,0,1])f.pane(x+k*.98,y+a+.1,.9,b-a-.15,.05,3)
    }
  }
  f.box(m,y+11.9,l+.1,1,.3,.3,white);f.box(m,y+14.2,l+.1,1,.3,.3,white)
  f.box(m,y+16.4,l+.3,1.2,.55,.55,concrete)
  f.panel(m,y+17.25,l+.3,.3,.57,0x8c7554)
  if(!lod)for(let i=1;i<n;i++)for(const h of [11.9,14.2])f.panel(x0+l*i/n,y+h,.04,1,.32,0xb9b7b0)
}

function front(f:Face,y:number,lod:Lod){
  const [x0,x1,,d]=office,l=x1-x0,n=15,step=l/n,edge=7
  // Both lower storeys are set back behind slim piers.
  f.panel((x0+x1)/2,y,l,gallery,d-1.25,tile)
  f.panel((x0+x1)/2,y+gallery,l,3.3,d-1.25,0x59605f)
  for(let i=0;i<=n;i++){
    const x=x0+.25+(l-.5)*i/n
    f.box(x,y,.45,7.8,d-.1,.45,concrete,true)
    if(i%2===0)f.box(x,y,.4,gallery,edge-.15,.4,concrete,true)
  }
  for(const [i,x] of axes(x0,x1,n).entries()){
    if(lod<2)for(const k of [-.8,.8])f.pane(x+k,y+gallery+.5,1.45,2.5,d-1.2,3)
    else f.panel(x,y+gallery+.5,step-.6,2.5,d-1.2,dark)
    if(i%3===1)door(f,x,y+.05,1.9,2.6,d-1.24,lod,0xd9d9d4)
    else if(i%3===2)f.panel(x,y+.2,step-.5,3.6,d-1.2,shade)
    else if(!lod)for(const h of [.9,1.8,2.7,3.6])f.panel(x,y+h,step-.5,.035,d-1.22,0xb3a67f)
  }
  f.box((x0+x1)/2,y+gallery-.35,l,.35,edge,edge-d+1.3,concrete,true)
  f.box((x0+x1)/2,y+gallery-.5,l,.5,edge+.02,.1,stain,true)
  // Two flights go down along the gallery, as in the photograph.
  const flights:[number,number][]=[[30,37.5],[14.9,22.4]]
  for(const [a,b] of flights){
    const t=lod?8:22,out=edge+1.7
    for(let i=0;i<t;i++)f.box(a+(b-a)*(i+.5)/t,y+gallery*(i+.4)/t-.12,(b-a)/t+.06,.16,out,1.6,concrete,true)
    for(const q of [out,out-1.55])for(const h of lod?[1]:[0,.5,1]){
      const c=h?.05:.16,lo=y+h-(h?0:.25)
      f.poly([a,lo,q],[b,lo+gallery,q],[b,lo+gallery+c,q],[a,lo+c,q],h?iron:concrete)
      f.poly([b,lo+gallery,q-.01],[a,lo,q-.01],[a,lo+c,q-.01],[b,lo+gallery+c,q-.01],h?iron:concrete)
    }
    f.box(b+.8,y+gallery-.3,1.8,.3,out,1.75,concrete,true)
    railing(f,b,b+1.7,y+gallery,out-.02,lod,iron)
    f.box(b+1.5,y,.3,gallery-.3,out-.1,.3,concrete,true)
  }
  let from=x0
  for(const [,b] of [...flights].reverse()){railing(f,from,b,y+gallery,edge-.05,lod,iron);from=b+1.7}
  railing(f,from,x1,y+gallery,edge-.05,lod,iron)
}

function glazedHall(f:Face,y:number,lod:Lod){
  const [x0,x1,back,d]=hall,m=(x0+x1)/2,l=x1-x0,n=14,step=l/n,edge=-1.45
  f.panel(m,y,l,gallery,d+.03,brown)
  for(const [i,x] of axes(x0,x1,n).entries()){
    if(i>3&&i<9){
      f.panel(x,y+.1,step-.5,3.3,d+.06,yellow)
      if(lod<2)for(const k of [-.85,.85])f.pane(x+k,y+.3,1.4,2.9,d+.1,3)
      else f.panel(x,y+.3,step-1,2.8,d+.1,dark)
    }else f.panel(x,y+.9,step-.6,2.4,d+.06,shade)
  }
  f.box(m,y+gallery-.35,l,.35,edge,1.4,concrete,true)
  railing(f,x0,x1,y+gallery,edge-.05,lod,yellow)
  // Tall glass between slim posts.
  f.panel(m,y+gallery,l,6.4,d+.03,0x2c3336)
  for(let i=0;i<n;i++)for(const [h,t] of [[.15,2],[2.25,2],[4.35,1.9]]){
    if(lod<2)for(const k of [-1,1])f.pane(x0+(i+.5)*step+k*step/4,y+gallery+h,step/2-.14,t,d+.06,3)
    else f.panel(x0+(i+.5)*step,y+gallery+h,step-.25,t,d+.06,dark)
  }
  if(lod<2)for(let i=0;i<=n;i++)f.box(x0+.1+(l-.2)*i/n,y+gallery,.16,6.4,d+.2,.18,0x4a4d4e)
  // The sheet-metal fascia leans back over the glass.
  const a=y+10.8,b=y+14.3,lean=2.4,o=.75
  f.poly([x0,a,d+o],[x1,a,d+o],[x1,b,d+o-lean],[x0,b,d+o-lean],rust)
  f.poly([x0,a,d-.05],[x1,a,d-.05],[x1,a,d+o],[x0,a,d+o],shade)
  for(const [x,s] of [[x0,-1],[x1,1]] as const){
    const p:[number,number,number][]=[[x,a,d+o],[x,a,d-2.5],[x,b,d-2.5],[x,b,d+o-lean]]
    f.poly(...(s>0?p:[...p].reverse()) as [typeof p[0],typeof p[0],typeof p[0],typeof p[0]],rust)
  }
  if(!lod)for(let i=1;i<28;i++){
    const x=x0+l*i/28
    f.poly([x-.03,a,d+o+.02],[x+.03,a,d+o+.02],[x+.03,b,d+o-lean+.02],[x-.03,b,d+o-lean+.02],i%3?0x80553f:0xa8785a)
  }
  // The word stands free on a frame at the edge of the roof.
  const sign=x0+17
  if(lod<2){
    f.text('Херсон',sign,b+.6,2.3,d-1.9,blue)
    f.box(sign,b+.5,9,.09,d-1.95,.09,iron,true)
    if(!lod)for(let i=0;i<=6;i++)f.box(sign-4.2+i*1.4,b-.05,.08,2.6,d-2.05,.08,iron,true)
  }else f.panel(sign,b+.9,7.4,1.5,d-1.9,blue)
  block(f,[x0+.1,x1-.1,back+.1,d-1.75],b-.1,b+.02,roof)
}

export const place:Place={name:'kherson-river-station',buildings:[[108158686,{
  shell({building:{p},b,y,bottom,lod}){
    if(p.length!==10)return false
    const f=new Face(p[0],p[5],b)
    const [ox0,ox1,oback,od]=office
    block(f,[ox0,ox1,oback,od-1.3],bottom,y+7.8,concrete)
    block(f,[ox0,ox1,oback,od],y+7.8,y+high,concrete)
    block(f,west,bottom,y+high,concrete)
    block(f,link,bottom,y+high-3.4,concrete)
    block(f,[15,70,-22.8,-17],bottom,y+high-5.5,concrete)
    block(f,[hall[0],hall[1],hall[2],hall[3]],bottom,y+10.9,concrete)
    block(f,[hall[0],hall[1],hall[2],hall[3]-2.3],y+10.8,y+14.2,concrete)
    for(const r of [west,office])block(f,[r[0]+.3,r[1]-.3,r[2]+.3,r[3]-.3],y+high,y+high+.04,roof)
    front(f,y,lod)
    floors(sides(f,office)[0],0,ox1-ox0,y,lod,true)
    floors(sides(f,west)[0],0,14.6,y,lod)
    // A narrow bay with dark loggias joins the two halves.
    for(const h of [5,8.7,11.7])f.panel(70.9,y+h,4.6,h===5?2.6:1.7,link[3]+.03,h===5?0x59605f:0x26282a)
    f.box(70.9,y+10.5,5.6,1,link[3]+.25,.3,white);f.box(70.9,y+13.4,5.6,.9,link[3]+.25,.3,white)
    f.panel(70.9,y,4.6,3.6,link[3]+.03,shade)
    f.box(70.9,y+gallery-.35,6.2,.35,-.1,1.4,concrete,true)
    railing(f,68.2,73.8,y+gallery,-.15,lod,iron)
    glazedHall(f,y,lod)
    const plain=(s:Face,from:number,to:number,upto:number)=>{
      for(const x of axes(from,to,Math.max(1,Math.round((to-from)/3.6))))for(const h of [1.1,5.3,8.8,12.3])
        if(h+2<upto)s.panel(x,y+h,2.2,1.9,.04,dark)
      s.box((from+to)/2,y+upto-.6,to-from,.6,.2,.2,white)
    }
    const end=sides(f,west)
    floors(end[3],0,17.9,y,lod)
    for(const s of [end[2],end[3]])for(const x of axes(0,s.length,4))for(const h of [1.1,5.1])s.panel(x,y+h,2.2,1.9,.04,dark)
    for(const x of axes(0,14.6,4))for(const h of [1.1,5.1])f.panel(x,y+h,2.2,1.9,-.05,dark)
    plain(sides(f,[15,129.5,-22.8,-3])[2],60,114,12.1)
    plain(sides(f,hall)[2],.2,55.5,14.2)
    plain(sides(f,hall)[1],.2,18,10.9)
    floors(sides(f,office)[2],0,ox1-ox0,y,lod===0?1:lod)
    return true
  }
}]]}
