import {markDoor} from '../../../doorways.ts'
import {Face} from '../../../masonry.ts'
import {prism,turned} from '../../../turnedForms.ts'
import type {Place} from '../../place.ts'
import {arched,balustrade,entablature,giant,pediment,pilaster} from './parts/classical.ts'
import {bays,edge,opening,parallel,walls} from './parts/walls.ts'

const stone=0xd6c4a0,trim=0xe9dfc6,roof=0x8a8c8e,base=0xa08a7e,course=0x836d62
const glass=0x9fabb3,oak=0x8a5630,white=0xe4e6e6
// Storeys from the 2012 and 2021 square views: a granite-faced base of two
// rows, an arched floor and two square rows under the cornice.
const foot=8.1,cornice=19.1,crown=21.3

function storeys(f:Face,x:number,y:number,lod:number,d:number,door=false){
  if(!door)opening(f,x,y+1.5,1.5,2.1,lod,course,4,glass,d)
  opening(f,x,y+5.3,1.5,1.6,lod,course,5,glass,d)
  arched(f,x,y+8.9,1.6,2.75,lod,trim,4,glass,d)
  opening(f,x,y+12.9,1.5,2,lod,trim,4,glass,d)
  opening(f,x,y+16.2,1.5,2,lod,trim,5,glass,d)
  if(lod)return
  f.box(x,y+12.45,2.3,.22,d+.28,.28,trim)
  f.box(x,y+15.1,2.1,.18,d+.24,.24,trim)
}

function skirt(f:Face,x0:number,x1:number,y:number,bottom:number,lod:number,d:number){
  const x=(x0+x1)/2,w=x1-x0
  f.box(x,bottom,w,y+foot-bottom,d,.5,base)
  f.box(x,bottom,w,y+.9-bottom,d+.12,.6,course)
  f.box(x,y+foot-.35,w+.3,.4,d+.24,.7,trim)
  f.box(x,y+4.35,w,.3,d+.1,.5,base)
  if(!lod)for(let h=1.4;h<foot-.5;h+=.62)f.panel(x,y+h,w,.05,d+.012,course)
}

// The ring on the spire carried a state emblem in old photographs: plain here.
function spire(f:Face,x:number,y:number,lod:number){
  const n=[12,8,6][lod],a=[x,-4] as const
  prism(f,a,[[2.1,y-2.5],[2.1,y+.9],[1.5,y+.9],[1.5,y+1.9],[.95,y+1.9],[.8,y+3]],8,Math.PI/8,trim)
  turned(f,a,[[.7,y+3],[.4,y+4.6],[.28,y+7]],n,white)
  turned(f,a,[[.28,y+7],[.15,y+13.4],[.02,y+15.2]],n,white)
}

export const place:Place={name:'mykolaivCityHall',buildings:[[255096841,{
  shell({building,b,ring,y,bottom,elevation,cap,lod}){
    const p=building.p
    if(p.length!==56)return false
    const f=new Face(p[51],p[18],b),w=f.length
    const depth=(q:readonly number[])=>-(q[0]-f.x)*f.v+(q[1]-f.z)*f.u
    const top=y+crown
    cap(b,ring,top,roof)
    walls(b,p,bottom,top,stone)
    for(const i of p.keys()){
      const g=edge(p,i,b),n=g.length
      if(n<2||depth(p[i])>-3&&depth(p[(i+1)%p.length])>-3)continue
      skirt(g,0,n,y,bottom,lod,.05)
      entablature(g,0,n,y+cornice,crown-cornice,0,.55,lod,trim)
      if(n>3)balustrade(g,0,n,top,1.4,-.2,lod,trim)
      if(n>4)bays(1,n-1,Math.round((n-2)/3.5),x=>storeys(g,x,y,lod,.06))
    }
    // South pavilion, wing, portico, wing, north pavilion.
    const parts=[[0,17.8,0,3],[17.8,49,-2.25,9],[49,68.1,-.1,3],[68.1,94.4,-2.35,7],[94.4,w,0,3]] as const
    for(const [k,[x0,x1,d,count]] of parts.entries()){
      const g=parallel(f,d),mid=(x0+x1)/2,ends=k%4===0,centre=k===2
      skirt(g,x0,x1,y,bottom,lod,.25)
      const [l,r]=centre?[x0+2.3,x1-2.3]:ends?[x0+1.6,x1-1.6]:[x0,x1]
      bays(l,r,count,(x,i,step)=>{
        storeys(g,x,y,lod,0,centre)
        if(ends||centre)return
        if(i)pilaster(g,x-step/2,y+foot,y+cornice,.72,.3,lod,trim)
      })
      // Front row stands clear of the wall, as the deep shadows show.
      if(ends)bays(l,r,count,(x,i,s)=>{
        giant(g,x-s/2,.42,y+foot,y+cornice,.52,lod,trim)
        if(i===count-1)giant(g,x+s/2,.42,y+foot,y+cornice,.52,lod,trim)
      })
      if(centre)for(const s of [-1,1])for(const x of [2.42,7.25,8.95])giant(g,mid+s*x,.42,y+foot,y+cornice,.56,lod,trim)
      const out=ends||centre?1:.3
      entablature(g,x0,x1,y+cornice,crown-cornice,out,.7,lod,trim)
      if(!centre)balustrade(g,x0,x1,top,1.4,out-.1,lod,trim)
      if(ends)for(const x of [x0+.5,x1-.5]){
        prism(g,[x,out-.4],[[.55,top],[.55,top+1.7],[.3,top+1.9],[.24,top+3.1],[.03,top+4.2]],4,Math.PI/4,trim)
      }
    }
    const mid=58.6,g=parallel(f,-.1)
    g.box(mid,top,19.6,1.6,1.1,5,trim,true)
    pediment(g,mid,top+1.6,19.2,3.5,1.1,7,trim,stone,roof)
    spire(f,mid,top+4.6,lod)
    const n=[28,16,10][lod],cy=y+8.55
    for(const [r,d,c] of [[1.15,.62,0x5e5f5e],[1,.64,0xf1f0ea]] as const)
      for(let i=0;i<n;i++){
        const at=(k:number):[number,number,number]=>[mid+r*Math.cos(2*Math.PI*k/n),cy+r*Math.sin(2*Math.PI*k/n),d]
        g.poly([mid,cy,d],[mid,cy,d],at(i+1),at(i),c)
      }
    if(lod<2)for(const [a,l,t] of [[.9,.55,.11],[-.35,.8,.08]]){
      const s=Math.sin(a),c=Math.cos(a)
      g.poly([mid-c*t,cy+s*t,.66],[mid+c*t,cy-s*t,.66],[mid+s*l+c*t/2,cy+c*l-s*t/2,.66],[mid+s*l-c*t/2,cy+c*l+s*t/2,.66],0x2c2c2c)
    }
    bays(mid-7,mid+7,3,x=>{
      const floor=Math.max(y+.15,elevation(f.x+x*f.u,f.z+x*f.v)+.05)
      g.box(x,floor,2.9,3.9,.42,.2,course)
      g.panel(x,floor,2.2,3.5,.45,oak)
      if(lod<2)for(const s of [-1,1])g.pane(x+s*.54,floor+1.2,.72,1.9,.47,5,0x6c625a)
      if(!lod)markDoor(g,'door',x,floor)
    })
    if(lod<2)for(const [i,h] of [.15,.3,.45].entries())g.box(mid,bottom,16-i*.7,y+h-bottom,1.5-i*.4,1.5,0xa09a90)
    return true
  }
}]]}
