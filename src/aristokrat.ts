import {basins,columns,frame,hall,plan,sofa,sofas,world} from './aristokratPlan.ts'
import {Face,type Batches,type Vertex} from './masonry.ts'
import type {Building,Elevation} from './types.ts'

type Lod=0|1|2
// White render and cast stone of the pavilion, pale zinc roofs, dark hall
// glass and the blue night light of the vault seen on the Telegraf photos.
const white=0xf1eee6,stone=0xe4dfd3,shadow=0xcfc8b9,zinc=0xb9bbb7,granite=0x7d7b78
const darkGlass=0x7c878d,vault=0x9ec3ea,warm=0xffd49a

export function aristokrat(b:Batches,building:Building,ground:Elevation,lod:Lod){
  const p=building.p,fr=frame(p),{width:W,depth:D}=plan
  // Face local coordinates: a along the front, d outward. Mirror if the
  // outline is wound the other way so s=0 stays on the south-east corner.
  let f=new Face(world(fr,0,0),world(fr,W,0),b),flip=false
  if(-f.v*fr.nx+f.u*fr.nz>0){f=new Face(world(fr,W,0),world(fr,0,0),b);flip=true}
  const A=(s:number)=>flip?W-s:s
  const P=(s:number,y:number,t:number):Vertex=>[A(s),y,-t]
  const level=(s:number,t:number)=>ground(...world(fr,s,t))
  const y0=level(W/2,0)+.12,at=(h:number)=>y0+h
  const cub=(s0:number,s1:number,y:number,top:number,t0:number,t1:number,col:number)=>
    f.box(A((s0+s1)/2),y,Math.abs(s1-s0),top-y,-t0,t1-t0,col,true)
  const both=(a:Vertex,c:Vertex,d:Vertex,e:Vertex,col:number,shade=1)=>{
    f.poly(a,c,d,e,col,shade);f.poly(e,d,c,a,col,shade)
  }
  const {shaft,capital,frieze,cornice,eaves,apex,outer,inner,radius}=plan
  const slope=(apex-eaves)/(W/2+.2),rake=(s:number)=>eaves+(Math.min(s,W-s)+.2)*slope
  const sides=lod===0?20:lod===1?10:6

  // Fluted shafts with a light entasis, a torus base on a square plinth and
  // a plain echinus under a square abacus.
  for(const [s,t] of columns()){
    const base=level(s,t)
    cub(s-.5,s+.5,base-.3,base+.22,t-.5,t+.5,stone)
    const x=A(s),y=base+.22,h=at(shaft)-y
    for(let i=0;i<sides;i++){
      const ring=(k:number,u:number):Vertex=>{
        const a=2*Math.PI*k/sides,w=radius*(1-.12*u)
        return [x-Math.cos(a)*w,y+u*h,-t+Math.sin(a)*w]
      }
      f.poly(ring(i,0),ring(i+1,0),ring(i+1,1),ring(i,1),white,lod===0&&i%2?.9:.97)
    }
    cub(s-.44,s+.44,y-.02,y+.16,t-.44,t+.44,white)
    cub(s-.4,s+.4,at(shaft),at(shaft)+.18,t-.4,t+.4,stone)
    cub(s-.5,s+.5,at(shaft)+.18,at(capital),t-.5,t+.5,white)
  }

  // Entablature over every column line, carried across the passage at the
  // front and back where it forms the lintel under the arch.
  const beam=(s0:number,s1:number,t0:number,t1:number)=>{
    cub(s0,s1,at(capital),at(frieze),t0,t1,stone)
    cub(s0-.06,s1+.06,at(frieze),at(cornice),t0-.06,t1+.06,white)
    cub(s0-.28,s1+.28,at(cornice),at(cornice)+.12,t0-.28,t1+.28,shadow)
    cub(s0-.36,s1+.36,at(cornice)+.12,at(eaves),t0-.36,t1+.36,white)
  }
  for(const s of [outer,inner,W-inner,W-outer])beam(s-.42,s+.42,.03,D-.03)
  for(const t of [.03,D-.87])beam(outer-.42,W-outer+.42,t,t+.84)
  if(lod<2)for(const [t0,t1] of [[-.3,-.16],[D+.16,D+.3]])for(let s=outer;s<W-outer;s+=.55){
    // Dentils under the front and back cornices.
    cub(s-.1,s+.1,at(cornice)-.1,at(cornice),t0,t1,stone)
  }

  // Coffered ceilings under both wings.
  for(const [l,r] of [[outer,inner],[W-inner,W-outer]]){
    both(P(l,at(capital),0),P(r,at(capital),0),P(r,at(capital),D),P(l,at(capital),D),0xe9e4d8)
    if(lod===0)for(let t=2.4;t<D-1;t+=2.47)cub(l,r,at(capital)-.16,at(capital),t-.08,t+.08,shadow)
  }

  // Each wing carries half of one pediment, broken by the vault. The roofs
  // slope outwards between the front and back pediments.
  for(const side of [0,1]){
    const s0=side?W+.2:-.2,s1=side?W-inner-.42:inner+.42
    const top=at(rake(s1))
    for(const t of [-.36,D+.36]){
      const tym=t<0?t+.3:t-.3
      both(P(s0,at(eaves),tym),P(s1,at(eaves),tym),P(s1,top,tym),P(s1,top,tym),stone)
      // Raking cornice.
      const out=t<0?t-.06:t+.06
      both(P(s0,at(eaves)-.02,out),P(s1,top-.02,out),P(s1,top+.3,out),P(s0,at(eaves)+.3,out),white)
    }
    both(P(s0,at(eaves)+.3,-.42),P(s1,top+.3,-.42),P(s1,top+.3,D+.42),P(s0,at(eaves)+.3,D+.42),zinc)
    // The attic wall above the passage between the wing roof and the vault.
    both(P(s1,at(eaves),-.36),P(s1,at(eaves),D+.36),P(s1,top+.3,D+.36),P(s1,top+.3,-.36),stone)
  }

  // Glazed barrel vault over the passage with white ribs; lit blue at night.
  const cx=A(W/2),r=W/2-inner-.42,spring=at(eaves),steps=lod===2?6:12
  const arc=(k:number,rr=r):[number,number]=>[cx+Math.cos(Math.PI*k/steps)*rr,spring+Math.sin(Math.PI*k/steps)*rr]
  for(let i=0;i<steps;i++){
    const [a,y]=arc(i),[c,e]=arc(i+1)
    f.glow([a,y,0],[c,e,0],[c,e,-D],[a,y,-D],vault)
    f.glow([a,y,-D],[c,e,-D],[c,e,0],[a,y,0],vault)
    for(let t=0;t<=D;t+=lod===2?D:D/6){
      const [a2,y2]=arc(i,r+.16),[c2,e2]=arc(i+1,r+.16)
      both([a,y,-t+.1],[c,e,-t+.1],[c2,e2,-t+.1],[a2,y2,-t+.1],white)
      both([a2,y2,-t-.1],[c2,e2,-t-.1],[c2,e2,-t+.1],[a2,y2,-t+.1],white)
    }
  }
  // Archivolts and glazed lunettes over the lintels at both ends.
  for(const t of [0,D]){
    const d=t?-D-.4:.4
    for(let i=0;i<steps;i++){
      const [a,y]=arc(i,r+.15),[c,e]=arc(i+1,r+.15),[a2,y2]=arc(i,r+.62),[c2,e2]=arc(i+1,r+.62)
      both([a,y,d],[c,e,d],[c2,e2,d],[a2,y2,d],white)
      both([a2,y2,d],[c2,e2,d],[c2,e2,t?-D:0],[a2,y2,t?-D:0],stone)
      const [l,m]=arc(i,r),[n,o]=arc(i+1,r),g=t?-D-.05:.05
      f.glow([cx,spring,g],[l,m,g],[n,o,g],[cx,spring,g],vault)
      f.glow([cx,spring,g],[n,o,g],[l,m,g],[cx,spring,g],vault)
    }
    // Radial glazing bars of the lunette.
    if(lod<2)for(const k of [3,6,9].map(k=>k*steps/12)){
      const [l,m]=arc(k,r),g=t?-D-.08:.08
      both([cx-.05,spring,g],[cx+.05,spring,g],[l+.05,m,g],[l-.05,m,g],white)
    }
  }

  // The restaurant hall: dark curtain walls set behind the north-west columns.
  const h=hall(),bays=plan.bays,[hx,hz]=world(fr,(h.l+h.r)/2,(h.t0+h.t1)/2)
  const glass=(s0:number,t0:number,s1:number,t1:number,seed:number)=>{
    let a=world(fr,s0,t0),e=world(fr,s1,t1),g=new Face(a,e,b)
    // Face d points along (-v,u). Turn every wall to face away from the hall.
    if(-g.v*((a[0]+e[0])/2-hx)+g.u*((a[1]+e[1])/2-hz)<0){[a,e]=[e,a];g=new Face(a,e,b)}
    const base=ground(...world(fr,(s0+s1)/2,(t0+t1)/2))
    const len=g.length,top=at(capital)-.05
    g.box(len/2,base-.3,len,.42,.04,.3,granite)
    // Solid spandrel below the clerestory makes the enclosed dining hall
    // legible through the columns from both ends of the passage.
    const transom=base+2.65
    g.pane(len/2,base+.12,len-.1,2.53,.005,seed%12,darkGlass)
    g.box(len/2,transom,len,.52,.06,.2,stone)
    g.pane(len/2,transom+.52,len-.1,top-transom-.52,.005,seed%12,darkGlass)
    if(lod<2)for(let u=0;u<=len+.01;u+=len/2)g.box(u,base+.12,.07,top-base-.12,.04,.06,0x2f3233)
  }
  const rows=Array.from({length:bays+1},(_,k)=>h.t0+k*(h.t1-h.t0)/bays)
  for(let k=0;k<bays;k++){
    glass(h.r,rows[k],h.r,rows[k+1],k)
    glass(h.l,rows[k],h.l,rows[k+1],k+5)
  }
  glass(h.l,h.t0,h.r,h.t0,3)
  glass(h.l,h.t1,h.r,h.t1,7)
  if(lod<2)f.lightStrip(A((h.l+h.r)/2),at(capital)-.25,h.r-h.l-.3,.06,-h.t0+.02,warm)

  // Name on the frieze of the terrace wing, as on the photos.
  f.text('ARISTOCRATE',A((inner+outer)/2),at(frieze)+.05,.4,.06,0xe6cf98,true)

  // Basins with a low white rim, blue mosaic and small jets.
  for(const [s,t] of basins()){
    const n=lod===2?10:24,R=plan.basin.r,low=level(s,t)-.25,rim=level(s,t)+.38
    const pt=(k:number,rr:number,y:number):Vertex=>{
      const a=2*Math.PI*k/n
      return P(s+Math.cos(a)*rr,y,t+Math.sin(a)*rr)
    }
    for(let k=0;k<n;k++){
      both(pt(k,R,low),pt(k+1,R,low),pt(k+1,R,rim),pt(k,R,rim),white)
      both(pt(k,R,rim),pt(k+1,R,rim),pt(k+1,R-.3,rim),pt(k,R-.3,rim),stone)
      both(pt(k,R-.3,rim),pt(k+1,R-.3,rim),pt(k+1,R-.3,rim-.14),pt(k,R-.3,rim-.14),0x3b86c9)
      both(pt(k,R-.3,rim-.14),pt(k+1,R-.3,rim-.14),pt(k+1,0,rim-.14),pt(k,0,rim-.14),0x4a9ad8)
    }
    if(lod===0)for(let k=0;k<12;k++){
      const a=2*Math.PI*k/12,[u,y,v]=P(s+Math.cos(a)*(R-.6),rim,t+Math.sin(a)*(R-.6))
      both([u-.03,y-.14,v],[u+.03,y-.14,v],[u+.01,y+.55,v],[u-.01,y+.55,v],0xe8f3fb)
    }
  }

  if(lod===2)return
  // Summer terrace: red sofas and tables between the open columns, planters
  // between the front shafts and warm lights under the wing ceilings.
  for(const [s,t] of sofas()){
    const y=level(s,t)
    const {half,length}=sofa
    // Face the seats across the table, leaving the tabletop visible from
    // the boulevard instead of hiding it between two solid red blocks.
    for(const side of [-1,1]){
      const end=t+side*length
      cub(s-half,s+half,y-.08,y+.44,side<0?end:end-.54,side<0?end+.54:end,0xa1232a)
      cub(s-half,s+half,y+.44,y+.87,side<0?end:end-.14,side<0?end+.14:end,0x851e28)
    }
    cub(s-.56,s+.56,y+.72,y+.78,t-.36,t+.36,0xe7d9bc)
    cub(s-.08,s+.08,y-.05,y+.72,t-.08,t+.08,0x493327)
    if(!lod){
      cub(s-.26,s+.26,y,y+.06,t-.21,t+.21,0x393733)
      cub(s-.045,s+.045,y+.78,y+.95,t-.045,t+.045,0x72989e)
    }
  }
  for(const s of [(outer+plan.middle)/2,(plan.middle+inner)/2]){
    const y=level(s,.45)
    cub(s-.35,s+.35,y,y+.55,.2,.7,0x3c3a37)
    if(lod===0)cub(s-.3,s+.3,y+.55,y+1.25,.25,.65,0x3f6a34)
  }
  f.lightStrip(A((outer+inner)/2),at(capital)-.08,inner-outer-.4,.05,-1.2,warm)
}
