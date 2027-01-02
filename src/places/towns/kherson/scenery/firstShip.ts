import {rake} from '../../../../classicalParts.ts'
import {turned} from '../../../../turnedForms.ts'
import {Face,batches,type Vertex} from '../../../../masonry.ts'
import {solidBox,type Scene} from '../../scene.ts'
import {block} from '../parts/masses.ts'

// Photographs of 2011-2016, one by night: a white slab on a carved block and a bronze
// three-master. The bow is turned to the nearest water; the exact bearing is an estimate.
const at:[number,number]=[29019.69,-22139.28],u=-.3912,v=.9203
const granite=0x54504d,tan=0x8f7a55,carved=0x6b583b,white=0xd9d7d0,seam=0xb4b2ab,bronze=0x4a3c29,sail=0x5d4d36,flags=0x837d76,step=0x989289

type Span=readonly [number,number]
/** A block whose long sides narrow upward: spans along the axis below and above. */
function slab(f:Face,[a,b]:Span,[c,e]:Span,half:number,top:number,y:number,t:number,col:number){
  f.poly([a,y,half],[b,y,half],[e,t,top],[c,t,top],col)
  f.poly([b,y,-half],[a,y,-half],[c,t,-top],[e,t,-top],col,.94)
  f.poly([b,y,half],[b,y,-half],[e,t,-top],[e,t,top],col,.97)
  f.poly([a,y,-half],[a,y,half],[c,t,top],[c,t,-top],col,.9)
  f.poly([c,t,top],[e,t,top],[e,t,-top],[c,t,-top],col)
}

function relief(f:Face,y:number){
  for(let i=0;i<9;i++)for(const k of [1,-1]){
    const x=-3.7+i*.95,h=2.9+.45*Math.sin(i*2.4),d=k*2.28
    const body=(cx:number,cy:number,w:number,tall:number)=>f.box(cx,cy,w,tall,d+.16,.32,carved,true)
    body(x,y+.45,.24,h*.45);body(x+.26,y+.45,.24,h*.45);body(x+.13,y+.45+h*.42,.58,h*.4)
    body(x+.13,y+.5+h*.84,.28,.34)
    if(i%2)rake(f,x+.3,y+h*.95,x+.95,y+h*.62,.18,d+k*.16,.2,carved)
  }
}

/** The ship in her own axes, pitched up by the bow about the top of the slab. */
function ship(f:Face,y:number){
  const pitch=.3,c=Math.cos(pitch),s=Math.sin(pitch)
  const on=(l:number,h:number,d:number):Vertex=>[2.1+l*c-h*s,y+.95+l*s+h*c,d]
  const both=(a:Vertex,b:Vertex,e:Vertex,g:Vertex,col:number)=>{f.poly(a,b,e,g,col);f.poly(g,e,b,a,col,.85)}
  // Stations from stern to bow: position, half beam, keel and gunwale.
  const hull=[[-3.3,.62,.55,2.1],[-2.6,.88,.15,1.85],[-1,1.02,0,1.35],[1,1,0,1.3],[2.4,.68,.2,1.55],[3.5,.06,.95,1.85]] as const
  for(let i=0;i+1<hull.length;i++)for(const k of [1,-1]){
    const [l,b,q,t]=hull[i],[l2,b2,q2,t2]=hull[i+1]
    both(on(l,q,0),on(l2,q2,0),on(l2,(q2+t2)/2,k*b2*.9),on(l,(q+t)/2,k*b*.9),bronze)
    both(on(l,(q+t)/2,k*b*.9),on(l2,(q2+t2)/2,k*b2*.9),on(l2,t2,k*b2),on(l,t,k*b),bronze)
    both(on(l,t-.12,0),on(l2,t2-.12,0),on(l2,t2-.12,k*b2),on(l,t-.12,k*b),bronze)
  }
  both(on(-3.3,.55,0),on(-3.3,2.1,.62),on(-3.3,2.1,0),on(-3.3,2.1,-.62),bronze)
  const spar=(a:Vertex,b:Vertex,w:number)=>{for(const [p,q] of [[0,w],[w,0]])both([a[0]-p,a[1]-p,a[2]-q],[a[0]+p,a[1]+p,a[2]+q],[b[0]+p,b[1]+p,b[2]+q],[b[0]-p,b[1]-p,b[2]-q],bronze)}
  spar(on(3.2,1.7,0),on(5.1,2.6,0),.07)
  for(const [l,top,wide] of [[-2.1,5.4,1.15],[0,6.5,1.5],[2,5.8,1.3]] as const){
    spar(on(l,1,0),on(l,top,0),.08)
    // Each sail bellies towards the bow.
    const tiers=3,foot=1.9,high=(top-.3-foot)/tiers
    for(let t=0;t<tiers;t++){
      const h=foot+t*high,half=wide*(1-t*.2),n=4
      spar(on(l,h+high*.94,-half),on(l,h+high*.94,half),.05)
      for(let i=0;i<n;i++)for(let j=0;j<2;j++){
        const point=(a:number,b:number)=>{
          const g=-1+2*a/n,q=b/2
          return on(l+.12+.62*(1-g*g*.75)*Math.sin(Math.PI*(.15+.7*q)),h+.06+q*high*.86,g*half*(1.06-.12*q))
        }
        both(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),sail)
      }
    }
  }
  both(on(2.5,1.7,0),on(4.9,2.5,0),on(2.2,4.9,0),on(2.2,4.9,0),sail)
}

const spot=(x:number,d:number):[number,number]=>[at[0]+x*u-d*v,at[1]+x*v+d*u]
export const scene:Scene={name:'kherson-first-ship',points:[spot(-13,-9),spot(13,-9),spot(13,11),spot(-13,11)],margin:4,solids:[solidBox('scene/first-ship',spot(-2.1,0),19,12.4,u,v)],draw(w,_s,out){
  const layers=batches(),f=new Face(at,[at[0]+u,at[1]+v],layers)
  const y=Math.max(...[[-11,-7],[11,-7],[11,7],[-11,7]].map(([x,d])=>w.ground(...spot(x,d))))
  for(let k=0;k<4;k++)block(f,[-11.6+k*.35,7.4-k*.35,-6.2+k*.35,6.2-k*.35],y-1.6,y+.15+k*.15,k<3?step:flags)
  const base=y+.6
  slab(f,[-4.9,4.7],[-4.9,4.7],2.1,2.1,base-.2,base+2.6,granite)
  slab(f,[-5.5,4.9],[-4.3,4.9],2.3,2.3,base+2.6,base+7.4,tan)
  f.poly([-5.5,base+2.6,-2.3],[4.9,base+2.6,-2.3],[4.9,base+2.6,2.3],[-5.5,base+2.6,2.3],tan,.55)
  relief(f,base+2.7)
  slab(f,[-2.1,4.1],[.1,4],1.3,1.15,base+7.4,base+21.4,white)
  for(let k=1;k<7;k++){
    const t=k/7,h=base+7.4+14*t,x0=-2.1+2.2*t,x1=4.1-.1*t,half=1.3-.15*t
    f.box((x0+x1)/2,h,x1-x0+.02,.05,half+.012,2*half+.024,seam,true)
  }
  const top=base+21.4
  block(f,[0,4.1,-1.25,1.25],top,top+.2,seam)
  // The bronze swell that carries the hull.
  slab(f,[.3,3.8],[1,3.3],.95,.35,top+.2,top+1.7,bronze)
  ship(f,top+.35)
  const bed=w.ground(...spot(10.6,3))
  block(f,[8.4,12.8,1.6,4.4],bed-.5,bed+.3,0xd3b04a)
  block(f,[8.6,12.6,1.8,4.2],bed,bed+.34,0x4a3f2e)
  for(let i=0;i<7;i++)turned(f,[9+i*.55,3+.5*Math.sin(i*2)],[[.1,bed+.3],[.42,bed+.6],[.3,bed+.95],[0,bed+1.1]],7,0x4a5f32)
  for(const layer of Object.values(layers))layer.add(out,true)
}}
