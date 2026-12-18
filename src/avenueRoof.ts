import {strip} from './fittings.ts'
import {roundPane} from './fanlight.ts'
import {ring as molding} from './poliakStone.ts'
import {avenueRoof} from './avenueRoofPlan.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Building,Point} from './types.ts'

type Cap=(b:Batches,ring:Point[],y:number,tint:number)=>void

// No. 38/18 has three closely grouped arches on each exposed face.
// The two returns facing the adjoining roof are not visible in the photos.
function archedBay(f:Face,x:number,y:number,lod:number){
  const trim=0xe0cbaa,r=.64,spring=y+1.49
  roundPane(f,x,y,r,1.49,.06,2,lod===2?6:12)
  molding(f,x,spring,r+.064,.104,.128,trim,Math.PI,lod===2?6:12)
  f.box(x,spring,1.32,.079,.135,.11,trim)
  f.box(x,y-.13,1.66,.146,.21,.23,trim)
  if(lod===2)return
  f.box(x,y,.065,1.49,.111,.078,trim)
  for(const dx of [-.71,.71])f.box(x+dx,y,.14,1.49,.134,.15,trim)
  for(let i=-2;i<=2;i++)f.box(x+i*.289,y-.45,.111,.321,.132,.147,trim)
}

function parapet(f:Face,top:number,lod:number){
  const w=f.length
  f.box(w/2,top,w,.68,.02,.34,0x956d50,true)
  f.box(w/2,top+.68,w+.19,.094,.104,.49,0x605045,true)
  for(let j=0;j<5;j++){
    const x=.19+(w-.38)*j/4
    f.box(x,top,.38,.74,.139,.48,0x705544,true)
    if(lod<2)f.box(x,top+.74,.443,.104,.167,.56,0x65534c,true)
  }
}

// The continuous glazed loggias at 185 stop before the solid end bay.
// The measured setback remains in the plan, the joins follow the avenue view.
function ribbon(f:Face,base:number,top:number,lod:number){
  const w=f.length
  for(const [start,end,n] of [[.015,.25,10],[.334,.743,17]]){
    const l=start*w,r=end*w,x=(l+r)/2
    f.panel(x,base+.37,r-l,1.86,.061,0x596673)
    f.box(x,base+.21,r-l,.17,.21,.236,0xc6c1b8)
    f.box(x,base+2.21,r-l,.133,.18,.21,0xe0dccc)
    for(let j=0;j<=n;j++)f.box(l+(r-l)*j/n,base+.36,.071,1.88,.123,.104,0xe2dfd3)
    if(!lod)f.box(x,base+1.73,r-l,.053,.13,.09,0xded9d1)
  }
  for(const u of [.284,.804,.913])f.pane(u*w,base+.49,1.62,1.62,.07,2)
  for(const [l,r] of [[0,.319],[.78,1]])f.box((l+r)*w/2,top-.22,(r-l)*w,.62,.45,.63,0xb4a596,true)
}

// Five round vents and four groups of swags are visible only on the
// avenue face of 224. The return has a plain band under its cornice.
function frieze(f:Face,top:number,lod:number){
  const y=top-.87,span=(f.length-1.64)/4,stone=0xeadbbd
  f.box(f.length/2,top-1.31,f.length,.071,.084,.111,stone)
  f.box(f.length/2,top-.57,f.length,.066,.154,.182,stone)
  for(let i=0;i<=4;i++){
    const x=.82+i*span,centre:Vertex=[x,y,.042]
    const at=(j:number):Vertex=>[x+.192*Math.cos(j*Math.PI/6),y+.192*Math.sin(j*Math.PI/6),.042]
    for(let j=0;j<12;j++)f.poly(centre,at(j),at(j+1),centre,0x362f2c)
    if(lod===2)continue
    molding(f,x,y,.22,.066,.062,stone)
    if(i===4)continue
    const dx=(span-.86)/16
    const height=(j:number)=>y+.09-.237*Math.abs(Math.sin(j*Math.PI/4))
    for(let j=0;j<16;j++)strip(f,x+.43+j*dx,height(j),x+.43+(j+1)*dx,height(j+1),.075,.078,stone)
  }
  if(!lod)for(let x=.21;x<f.length;x+=.48)f.box(x,top-.54,.14,.16,.239,.26,stone)
}

// Add only the volume above the shared deck. Keeping the deck intact also
// preserves the original courtyard, ground entrances and collision polygon.
export function raisedSection(b:Batches,building:Building,base:number,rise:number,tint:number,lod:number,cap:Cap){
  const plan=avenueRoof(building)
  if(!plan)return false
  const {ring,rows,columns}=plan
  const attic=building.id===163553744
  const step=attic?2.78:rise,top=base+rows*step
  const stone=building.id===163557387?0xf1ebda:attic?0xc3b8a5:0xd1b795
  cap(b,ring,top,0x766961)
  for(let i=0;i<4;i++){
    const f=new Face(ring[(i+1)%4],ring[i],b),w=f.length,c=w/2
    f.panel(c,base,w,top-base,0,tint)
    const vents=building.id===163553688&&i===0
    if(vents)frieze(f,top,lod)
    const arches=building.id===127596107&&(i===0||i===3)
    const count=i%2?3:columns,pitch=arches?w*.204:w/count
    if(attic&&i===0)ribbon(f,base,top,lod)
    else for(let row=0;row<rows;row++){
      const high=row===rows-1
      const h=attic?1.47:vents?1.61:high?step*.58:step*.47
      const bottom=base+row*step+(high?.46:.64)
      for(let j=0;j<count;j++){
        const x=c+pitch*(j+.5-count/2),width=pitch*(attic?.86:.48)
        if(arches&&high)archedBay(f,x,bottom,lod)
        else if(lod===2)f.panel(x,bottom,width,h,.04,0x45535a)
        else f.pane(x,bottom,width,h,.06,2)
        if(lod===0&&!(arches&&high))f.box(x,bottom-.12,width+.27,.13,.21,.23,stone)
        if(high&&rows===2){
          const u=arches?x-pitch/2:j*pitch+(j===0?.18:0)
          f.box(u,top-step+.07,.35,step-.46,.19,.21,stone)
        }
      }
    }
    if(rows===2){
      f.box(arches?c+pitch*1.5:w-.18,top-step+.07,.35,step-.46,.19,.21,stone)
      f.box(c,top-step,w+.34,.19,.21,.23,stone)
    }
    f.box(c,top-.38,w+.51,.23,.31,.34,stone)
    f.box(c,top-.15,w+.84,.16,.45,.48,0x74675a)
    if(building.id===163552843||building.id===162775557)parapet(f,top,lod)
    if(!lod&&rows===2)for(let x=.18;x<w;x+=.56)f.box(x,top-.54,.16,.17,.21,.24,stone)
  }
  return true
}
