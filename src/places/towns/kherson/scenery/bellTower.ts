import type {Group} from 'three'
import {domeCross,prism} from '../../../../turnedForms.ts'
import {Face,batches} from '../../../../masonry.ts'
import type {World} from '../../../../geography.ts'
import {solidBox,type Scene} from '../../scene.ts'
import {band,block,gable,grown,pediment,sides,type Rect} from '../parts/masses.ts'
import {arched,door,sash} from '../parts/openings.ts'
import {fortress} from '../parts/fortress.ts'
import {planBox,spot} from '../parts/paving.ts'

// Photographs of 2013-2018: cream plaster, sea-green tin, a gilded spire. The tower is missing
// from the town map, so its place is set from the sight lines of two photographs.
const plaster=0xe6e0cd,white=0xf3f0e6,tin=0x35615f,gold=0xd9ae3c,wood=0x5b3a26,tile=0x8a4a38,lime=0xe9e7e0
const a:[number,number]=[29102.5,-23278.2],b:[number,number]=[29107.2,-23270]
const depth=10.2,eave=8.6

function tower(w:World,out:Group){
  const layers=batches(),f=new Face(a,b,layers),l=f.length,m=l/2,c=-depth/2
  const y=w.ground((a[0]+b[0])/2+4.4,(a[1]+b[1])/2-2.5),body:Rect=[0,l,-depth,0]
  const square=(half:number):Rect=>[m-half,m+half,c-half,c+half]
  block(f,body,y-1,y+eave,plaster)
  band(f,body,y-1,1.7,.12,0xb9b2a0)
  band(f,body,y+eave-.45,.45,.35,white)
  const walls=sides(f,body)
  for(const [i,s] of walls.entries()){
    for(const x of [.5,2.9,s.length-2.9,s.length-.5])s.box(x,y+.7,.75,eave-1.15,.16,.2,white)
    if(i%2)sash(s,s.length/2,y+2.2,1.3,2.8,0,0,{trim:white,sill:true})
    else{door(s,s.length/2,y+.1,1.8,3.6,0,0,wood,false);arched(s,s.length/2,y+5,1.3,1,0,0,{trim:white})}
  }
  pediment(walls[0],-.4,l+.4,y+eave,2.3,.4,.5,plaster,white)
  pediment(walls[2],-.4,l+.4,y+eave,2.3,.4,.5,plaster,white)
  gable(f,[-.4,l+.4,-depth-.2,.2],y+eave+.25,2.3,tin,plaster)
  // Two steps of tin gather the roof to the shaft.
  block(f,square(3.3),y+eave,y+10.9,plaster)
  prism(f,[m,c],[[3.6*Math.SQRT2,y+10.9],[2.8*Math.SQRT2,y+11.6]],4,Math.PI/4,tin)
  block(f,square(2.75),y+11.4,y+12,white)
  const belfry=square(2.3)
  block(f,belfry,y+12,y+17.6,plaster)
  for(const s of sides(f,belfry)){
    arched(s,2.3,y+12.9,1.5,2.5,0,0,{trim:white,sill:true})
    for(const x of [.35,.95,3.65,4.25])s.box(x,y+12,.42,5,.14,.2,white)
    s.box(2.3,y+17,4.7,.3,.2,.3,white)
  }
  block(f,grown(belfry,.55),y+17.5,y+17.8,tin)
  for(const s of sides(f,grown(belfry,.4))){
    for(const h of [.45,.85])s.box(s.length/2,y+17.8+h,s.length,.05,0,.05,0x3a4644,true)
    for(let x=0;x<=s.length;x+=s.length/12)s.box(x,y+17.8,.04,.87,0,.04,0x3a4644,true)
  }
  const lantern=square(1.45)
  block(f,lantern,y+17.8,y+20.7,plaster)
  for(const s of sides(f,lantern)){
    arched(s,1.45,y+18.5,.8,1.1,0,0,{trim:white})
    for(const x of [.2,2.7])s.box(x,y+17.8,.36,2.6,.1,.15,white)
  }
  block(f,grown(lantern,.3),y+20.5,y+20.75,white)
  prism(f,[m,c],[[1.85*Math.SQRT2,y+20.75],[.8*Math.SQRT2,y+21.7],[.36*Math.SQRT2,y+22.1]],4,Math.PI/4,tin)
  prism(f,[m,c],[[.36,y+22],[.3,y+22.7],[.06,y+24.9]],8,0,gold)
  domeCross(f,[m,c],y+24.7,y+26.6,12,gold)
  for(const layer of Object.values(layers))layer.add(out,true)
}

// The whitewashed precinct wall with its tiled coping, and the brown gate left of the tower.
const line=-40,runs=[[-15,-1],[12,32],[38,95]] as const
function precinct(w:World,out:Group){
  const layers=batches()
  const ground=(x:number)=>w.ground(...spot(fortress,x,line))
  const stretch=(x0:number,x1:number,h:number,t:number,col:number,cap:boolean)=>{
    const p=spot(fortress,x0,line),q=spot(fortress,x1,line),f=new Face([...p],[...q],layers),m=f.length/2,y=Math.max(ground(x0),ground(x1)),low=Math.min(ground(x0),ground(x1))-.4
    f.box(m,low,f.length,y+h-low,t/2,t,col,true)
    if(cap)f.box(m,y+h,f.length,.14,t/2+.1,t+.2,tile,true)
  }
  for(const [x0,x1] of runs){
    const n=Math.round((x1-x0)/3.6),step=(x1-x0)/n
    for(let i=0;i<n;i++)stretch(x0+i*step,x0+(i+1)*step,2,.3,lime,true)
    for(let i=0;i<=n;i++)stretch(x0+i*step-.24,x0+i*step+.24,2.3,.5,lime,true)
  }
  for(const [x0,x1] of [[32.25,34.95],[35.05,37.75]])stretch(x0,x1,1.9,.08,0x4d3024,false)
  for(const layer of Object.values(layers))layer.add(out,true)
}

export const scene:Scene={name:'kherson-bell-tower',points:[a,b,[29116.1,-23275.1],[29111.4,-23283.2],[...spot(fortress,-15,line)],[...spot(fortress,95,line)]],margin:4,solids:[
  solidBox('scene/bell-tower',[29109.3,-23276.6],9.45,10.2,b[0]-a[0],b[1]-a[1]),
  // The gate between the last two runs is shut.
  planBox('scene/precinct/north',fortress,-15,-1,line-.25,line+.25),
  planBox('scene/precinct/south',fortress,12,95,line-.25,line+.25),
],draw(w,_s,out){
  tower(w,out)
  precinct(w,out)
}}
