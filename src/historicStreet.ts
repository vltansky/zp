import {damYards232Crown} from './damYards232.ts'
import {damYards232Id} from './damYardsPlan.ts'
import type {Face,Vertex} from './masonry.ts'
import {pediment,steps} from './facades.ts'
import {strip} from './fittings.ts'

const limestone=0xf0e2c9,sandstone=0xc9ad85,clay=0xb57558

function fan(f:Face,c:number,y:number,w:number,h:number,depth=.146){
  const point=(i:number,r:number):Vertex=>{
    const a=i*Math.PI/16
    return [c+Math.cos(a)*(w/2+r),y+Math.sin(a)*(h+r),depth]
  }
  for(let i=0;i<16;i++){
    const a=point(i,0),b=point(i+1,0)
    f.poly([c,y,depth],a,b,[c,y,depth],0x4f626d)
    f.poly(a,point(i,.23),point(i+1,.23),b,limestone)
    if(i%2===0)strip(f,c,y,a[0],a[1],depth+.017,.052,limestone)
  }
}

function colonnade(f:Face,y:number,top:number,w:number,pedimentHeight:number){
  const c=f.length/2
  for(const k of [-1.5,-.5,.5,1.5]){
    const x=c+k*w*.283
    f.box(x,y,w*.065,top-y,.25,.26,limestone)
    for(const at of [y,top-.42])f.box(x,at,w*.084,.4,.34,.36,sandstone)
  }
  f.box(c,top-.05,w,.52,.5,.53,limestone)
  if(pedimentHeight)pediment(f,c,top+.47,w,pedimentHeight,.4,limestone)
}

// Only the mapped street edge receives the parapet. Shops retain their
// original glazing and collision footprint underneath the upper cornice.
export function streetCrown(f:Face,id:number,y:number,rise:number,top:number,near:boolean){
  const w=f.length,c=w/2
  f.box(c,top-.47,w,.24,.46,.49,limestone)
  if(near){
    f.box(c,top-.65,w,.09,.27,.29,sandstone)
    for(let x=.42;x<w-.2;x+=.74)f.box(x,top-.81,.17,.18,.22,.24,limestone)
  }
  if(id===damYards232Id)damYards232Crown(f,top,near)
  if(id===279454652||id===47497952){
    const trim=id===279454652?0xa35342:0xbaa083
    f.box(c,top-.33,w,.35,.51,.56,trim)
    f.box(c,top,6.2,.51,.27,.39,trim,true)
    f.box(c,top+.5,4.35,.44,.28,.41,trim,true)
    f.box(c,top+.93,2.87,1.32,.3,.47,trim,true)
    pediment(f,c,top+2.21,3.22,.68,.36,trim)
    fan(f,c,top+1.27,.97,.53,.39)
    if(id===279454652){
      f.box(c,y+rise*3+.19,w,.21,.31,.34,trim)
      const pitch=w/Math.floor(w/3.44)
      for(let i=2;i*pitch<w-1;i+=4)f.box(i*pitch,y+.3,.46,top-y-.62,.23,.25,trim)
    }
  }
  if(id===47497954||id===353766693||id===353766682){
    const width=Math.min(w*.47,id===47497954?15:12)
    pediment(f,c,top-.18,width,id===47497954?3.15:1.69,.31,limestone)
    f.box(c,top-.34,width+.47,.24,.47,.5,sandstone)
    if(id===353766693)for(const k of [-1,1]){
      for(const inset of [.51,3.1,6.4]){
        f.box(c+k*(c-inset),top-.06,.65,.92,.38,.69,limestone,true)
      }
    }
  }
  if(id===164041840){
    f.box(c,top-.17,w,.92,.13,.37,0xa59077,true)
    for(let i=0;i<7;i++){
      const x=w*(i+.5)/7
      f.panel(x,top+.06,1.76,.41,.15,0x483c36)
      f.box(x,top+.49,2,.11,.23,.24,sandstone)
    }
  }
  if(id===198796571){
    f.box(c,y+rise+.14,w,.24,.25,.29,0xf4f1eb)
    for(let i=0;i<=14;i++){
      const x=.44+(w-.88)*i/14
      f.box(x,top-.15,.55,.77,.24,.62,0xe4dfd6,true)
      f.box(x,top+.57,.68,.13,.32,.76,0xf3eee5,true)
    }
  }
  if(id===476045791||id===379448288){
    const tower=id===379448288,trim=tower?0xe7d4b7:0x82909d
    const count=tower?9:7,pitch=w/count
    f.box(c,top-.99,w,.23,.26,.31,trim)
    for(let i=0;i<count;i++){
      if(i===(count-1)/2)continue
      const x=pitch*(i+.5)
      f.pane(x,y+1.02,1.62,2.51,.09,2)
      for(const k of [-1,1])f.box(x+k*.91,y+.92,.19,2.78,.19,.22,trim)
      f.box(x,y+.86,2.11,.17,.29,.31,trim)
      if(tower)pediment(f,x,y+3.71,2.24,.44,.23,trim)
      else f.box(x,y+3.55,2.08,.23,.21,.26,trim)
    }
    for(const k of [-1,1])for(const offset of [pitch*.54,c-.38]){
      const x=c+k*offset
      f.box(x,y,.52,top-y,.24,.29,trim)
      if(near)for(let h=y+.36;h<top-.34;h+=.48)f.box(x,h,.64,.12,.31,.34,limestone)
    }
    f.pane(c,y+.12,2.47,2.85,.16,12)
    fan(f,c,y+2.97,2.47,1.16,.26)
    if(tower){
      f.box(c,top-.33,5.32,.63,.47,.61,trim,true)
      for(let j=0;j<12;j++){
        const d=.43-j*.13
        f.box(c,top+.3+j*.21,5.24-j*.26,.216,d,4.84-.26*j,0x55736a,true)
      }
      f.box(c,top+2.81,2.56,.21,-.91,2.12,0x354c46,true)
    }else{
      for(const k of [-1,1])pediment(f,c+k*pitch*2.5,top-.17,pitch*2,1.47,.26,limestone)
    }
    return true
  }
  if(id===430218954||id===163557387||id===430220907){
    const start=id===430220907?0:id===163557387?w-20.8:-1
    if(start>=0){
      const x=start+10.4
      for(const k of [-1,1])f.box(x+k*2.8,y+rise,.39,top-y-rise-.21,.47,.51,limestone)
    }
    for(let x=4;x<w-1;x+=10.2)for(const k of [-1,1])f.panel(x+k*.39,top-.97,.27,.52,.12,0x504e46)
    f.box(c,top-.27,w,.26,.41,.45,limestone)
  }
  if(id===3999289||id===163552853)steps(f,id,y,0x847c72)
  if(id===3999289){
    pediment(f,c,top-.24,w+.35,1.82,.42,limestone)
    for(const k of [-1,1]){
      f.box(c+k*.457*w,y+.08,.39,top-y-.47,.24,.28,limestone)
      for(let i=0;i<12;i++)f.box(c+k*.457*w,y+.49+i*.82,.54,.19,.29,.32,sandstone)
    }
    f.box(c,y+5.31,w,.25,.32,.35,limestone)
    fan(f,c,y+5.8,w*.71,2.36)
    colonnade(f,y,y+4.84,w*.94,0)
    for(const k of [-1,0,1])f.pane(c+k*w*.269,y+.2,w*.19,3.52,.12,12)
    return true
  }
  if(id===163552853){
    colonnade(f,y,top-.42,w*.93,0)
    f.box(c,top+.07,w*.78,.86,.21,.29,limestone)
    for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
      const x=c+i*w*.263
      f.pane(x,y+j*rise+(j?.98:.17),1.69,j?2.53:3.41,.12,j?2:12)
      if(near)f.box(x,y+j*rise+.92,.076,2.72,.18,.08,limestone)
    }
    return true
  }
  if(id===353746778){
    f.box(c,top-.33,w,1.19,.23,.26,0xd8c7a8)
    pediment(f,c,top+.81,w*.61,.93,.25,0xd8c7a8)
    fan(f,c,top+.97,.73,.35,.36)
    for(const k of [-.46,-.31,.31,.46])f.box(c+k*w,y+rise+.26,.51,top-y-rise+.62,.31,.33,limestone)
    for(let i=-2;i<=2;i++)f.box(c+i*w*.1,y+rise+.22,.21,top-y-rise-1,.21,.23,sandstone)
  }
  if(id===114432057||id===47497960){
    const span=w/Math.floor(w/3.44)
    const base=y+rise*2+.1
    f.box(c,base-.42,span*3.7,.47,.48,.52,sandstone)
    f.box(c,base-.08,span*3.86,.14,.57,.59,limestone)
    colonnade(f,base,top-.37,span*3.54,2.47)
    for(const k of [-1,1])strip(f,c+k*span*1.7,top+.25,c,top+2.55,.63,.16,sandstone)
    fan(f,c,top+.86,.75,.38,.46)
  }
  if(id===354667583||id===206312513||id===163935769){
    const accent=id===354667583?clay:limestone
    f.box(c,y+rise+.14,w,.26,.25,.28,accent)
    for(const k of [-1,1]){
      const x=c+k*(c-.42)
      f.box(x,y+.3,.63,top-y-.73,.17,.2,accent)
      if(near)for(let v=y+.52;v<top-.84;v+=.53)f.box(x,v,.82,.19,.23,.26,limestone)
      f.box(c+k*(c-2),top,4,.64,.24,.29,accent)
    }
  }
  return false
}

export function historicLintel(f:Face,id:number,x:number,y:number,w:number,h:number){
  const c=id===354667583?clay:limestone
  for(const k of [-1,1])f.box(x+k*(w+.21)/2,y-.1,.17,h+.21,.16,.17,c)
  f.box(x,y+h,w+.63,.18,.24,.26,c)
  if(id===354667583||id===206312513){
    for(const k of [-1,1])strip(f,x+k*(w+.62)/2,y+h+.23,x,y+h+.6,.24,.14,c)
  }
}
