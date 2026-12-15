import {Face,hash,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'

// TV5, 00:36 and 04:00. A rough, exposed base, hairline lime residue
// and older mortar repairs. The exact damage pattern is not dated to 2015.
export function foundation(f:Face,y:number,short:boolean){
  const w=f.length,top=y+(short?1.112:.461),b=f.batches
  f.panel(w/2,top,w,y+11.31-top,0,0xffb098,b.paint,6.74,1.071)
  f.panel(w/2,top-2.68,w,2.68,.008,short?0xc7b3a4:0xb19b8e,b.paint,1.84,.52)
  const count=Math.ceil(w*19),at=(i:number)=>w*i/count
  const edge=(i:number)=>top+.022*(hash(i+599)-.64)+.01*Math.cos(i*.12)
  const lime=(i:number)=>top+.144+.091*Math.sin(i*.069)+.049*Math.cos(i*.096)+.022*hash(i*51)
  const spall=(i:number)=>top-.157+.049*Math.sin(i*.284)+.088*Math.sin(i*.127)+.125*hash(57*i)
  for(let i=0;i<count;i++){
    const x=at(i),x1=at(i+1),a=edge(i),z=edge(i+1)
    const band=(d:number,h:number,k:number,m:number,n:number,tint:number,light:number)=>{
      const vertices:Vertex[]=[[x,h,d],[x1,k,d],[x1,n,d],[x,m,d]]
      for(const [j,v] of vertices.entries())f.vertex(b.paint,v,tint,v[0]/2.38,v[1]/2.38,j<2?.78:light)
      b.paint.quad()
    }
    band(.021,spall(i),spall(i+1),a,z,0xcfb6ac,1.08)
    band(.025,a,z,lime(i),lime(i+1),0xddab9c,1)
    strip(f,x,a,x1,z,.031,.017,0x756459)
    if(Math.sin(i*.021)>.28)strip(f,x,lime(i),x1,lime(i+1),.029,.012,0xe9c9b8)
    if(hash(i+8)<.19)f.patina(x,spall(i)-.138,.086,.29,.035,2)
  }
  for(let j=0;j<w*.79;j++){
    const u=.2+hash(857+j)*w,v=top-.095-hash(8573+j)*.592
    const tint=j%2?0x615046:0x7d6960
    for(let i=0;i<12;i++){
      const p=(k:number)=>v-.019*k+Math.sin(k*2.23+j)*.013+.011*hash(k+13*j)
      if(u+.052*(i+1)<w)strip(f,u+.052*i,p(i),u+.052*(i+1),p(i+1),.026,.006+hash(113*i)*.007,tint)
    }
  }
  if(!short)for(const u of [15.38,17.59,19.64,24.72]){
    f.box(u,top-.124,.854,.111,.152,.166,0x918172)
    f.panel(u,top-.122,.854,.11,.154,0xcfc6bb,b.paint,.82,.64)
  }
}
