import {porches} from './entrances.ts'
import {Face,hash,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'

// TV5, 00:36 and 04:00. A rough, exposed base, hairline lime residue
// and older mortar repairs. The exact damage pattern is not dated to 2015.
export function foundation(f:Face,y:number,short:boolean){
  const w=f.length,top=y+(short?1.112:.461),b=f.batches
  f.panel(w/2,top,w,y+11.31-top,0,0xffb098,b.paint,6.74,1.071)
  f.panel(w/2,top-2.68,w,2.68,.008,short?0xc7b3a4:0xb19b8e,b.paint,1.84,.52)
  if(!short){
    weatheredPlinth(f,y)
    return
  }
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
}

// TV5 04:00–04:02 shows surviving ledges in a continuous damaged base.
// Fixed noise and shared vertices keep the edge stable across streamed visits.
function weatheredPlinth(f:Face,y:number){
  const {paint}=f.batches
  const count=Math.ceil(f.length/.055)
  const ledges=[2.61,9.24,12.43,15.38,17.59,24.72,29.04,32.26]
  // Trim against the same bay centres used by the physical doorway.
  const thresholds=porches(0,f.length).map(s=>s.center*f.length)
  const isDoor=(u:number)=>thresholds.some(x=>Math.abs(u-x)<1.46)
  for(const [i,centre] of ledges.entries())coping(f,centre,y+.49,i)
  const sample=(u:number,scale:number,seed:number)=>{
    const p=u*scale,a=Math.floor(p),t=p-a
    return hash(a+seed)*(1-t)+hash(a+seed+1)*t
  }
  const section=(i:number)=>{
    const u=f.length*i/count
    const coarse=sample(u,4,651),fine=hash(i+74)
    const lip=.466+(coarse-.5)*.081+(fine-.5)*.032
    const wash=lip+.145+sample(u,3.2,733)*.207+fine*.044
    return {
      u,
      points:[
        [u,y-.41,.029],
        [u,y+lip-.31-coarse*.055,.04+fine*.008],
        [u,y+lip-.094,.036+coarse*.026],
        [u,y+lip,.047+coarse*.023],
        [u,y+lip+.025+fine*.024,.022],
        [u,y+wash,.017],
        [u,y+wash+.014+coarse*.019,.014],
      ] as Vertex[],
      tone:.84+coarse*.24+fine*.11,
      lime:sample(u,2.9,974),
    }
  }
  let left=section(0)
  const colors=[0x8e8174,0x9e9082,0xb0a092,0xbeb0a1,0xc3a191,0xe6af9c]
  for(let i=0;i<count;i++){
    const right=section(i+1)
    for(let j=isDoor((left.u+right.u)*.5)?4:0;j<colors.length;j++){
      const corners=[left.points[j],right.points[j],right.points[j+1],left.points[j+1]]
      for(const [k,v] of corners.entries()){
        const {tone,lime}=k===0||k===3?left:right
        const light=j===5?(.86+lime*.27):j===4&&k>=2?(.82+lime*.20):tone
        f.vertex(paint,v,colors[j],v[0]*1.13,v[1]*1.13,light)
      }
      paint.quad()
    }
    left=right
  }
  // The remaining lime coat breaks into broad islands over porous aggregate.
  // Flat boundary triangles sink into the base so cracks avoid a decal rim.
  for(let i=0;i<365;i++){
    const x=.22+hash(i*13+911)*(f.length-.44)
    if(isDoor(x)||ledges.some(u=>Math.abs(x-u)<.43))continue
    const h=.15+.27*hash(i*7+434)**.6
    const width=.015+.14*hash(i*37+89)**2,depth=.066+hash(i+609)*.012
    const center:Vertex=[x,y+h,depth]
    const boundary=(k:number):Vertex=>{
      const a=k*Math.PI/4,r=.55+hash(i*8+k%8+1291)*.66
      return [x+Math.cos(a)*width*r,y+h+Math.sin(a)*width*.54*r,depth-.014]
    }
    const tone=[0xc4b3a4,0xb4a293,0xa99787,0xd0bfb2][i%4]
    for(let j=0;j<8;j++){
      for(const v of [center,boundary(j),boundary(j+1),center]){
        f.vertex(paint,v,tone,v[0]*1.13,v[1]*1.13,.8+hash(i+j*713)*.17)
      }
      paint.quad()
    }
  }

  // Faded loops are visible beneath the broad light in the TV5 close-up.
  for(const [x,h,w,angle] of [[16.64,1.26,.36,.48],[16.94,1.13,.31,1.34],
    [16.7,.99,.24,2.38],[16.34,1.045,.24,2.81],[17.11,1.17,.21,.88]]){
    const trace=(j:number)=>{
      const a=j*.217,r=1+.07*Math.cos(j*1.78)
      return [x+Math.cos(a+angle)*w*r,y+h+Math.sin(a)*w*.64*r] as const
    }
    for(let j=0;j<27;j++){
      if(hash(j+Math.round(x*53))<.24)continue
      strip(f,...trace(j),...trace(j+1),.024,.007,0xc7ab9b)
    }
  }
}

// The old cap broke away in separate pieces. Keep the bearing face almost
// level and break the projecting edge independently of the lime band.
function coping(f:Face,centre:number,y:number,key:number){
  const stone=f.batches.paint
  const width=.66+.54*hash(key+136),n=Math.ceil(width/.055)
  const cross=(i:number):Vertex[]=>{
    const x=centre+width*(i/n-.5),k=105*key+i
    const taper=Math.min(1,i/(2+key%3),(n-i)/(2+key%4))
    const d=.043+taper*(.115+.032*hash(k+310)-.042*hash(k+98)**4)
    const top=y+.009*hash(k+221)+.018*hash(key+18)
    const low=top-.072-.062*hash(k+37)
    return [[x,y-.24,.031],[x,low,d-.036],[x,top-.054*hash(k+87)-.018,d],
      [x,top,d-.015],[x,top+.005,.017]]
  }
  let a=cross(0)
  for(let i=1;i<=n;i++){
    const b=cross(i)
    for(let j=0;j<4;j++){
      const corners=[a[j],b[j],b[j+1],a[j+1]]
      for(const [v,h,d] of corners){
        const shade=[.57,.78,.96,1.07][j]*(.94+.11*hash(key*45+i))
        f.vertex(stone,[v,h,d],0xb7aa9e,v*1.13,(h-d)*1.13,shade)
      }
      stone.quad()
    }
    a=b
  }
}
