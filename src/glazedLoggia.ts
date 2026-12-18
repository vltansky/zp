import {hash,type Face,type Vertex} from './masonry.ts'
import {strip} from './fittings.ts'

export function veranda(f:Face,x:number,y:number,width:number,seed:number,white:boolean){
  const wood=white?0xf3eee2:0x785a4a
  f.panel(x,y,width,2.65,.042,0x38332e)
  f.panel(x,y+.042,width-.06,.78,.077,white?wood:0x976f5a,f.batches.stucco)
  const n=white?5:4,span=(width-.13)/n
  for(let j=0;j<n;j++){
    const xx=x+(j-(n-1)*.5)*span
    f.pane(xx,y+.79,span,1.76,.085,(seed+j*3)%12,white?0xffffff:0xbeb2a9)
    f.box(xx-span*.5,y+.81,.041,1.78,.137,.108,wood)
  }
  for(const dy of [.05,.81,2.58])f.box(x,y+dy,width,.076,.171,.19,wood)
  for(const sign of [-1,1])f.box(x+sign*(width/2-.03),y,.082,2.65,.151,.17,wood)
}
// Cut the semicircle from the interior of one atlas light. Sampling the whole
// tile here adds a second rectangular frame inside the curved one.
function fanlight(f:Face,x:number,spring:number,r:number,cell:number,trim:number,white:boolean){
  const glass=f.batches.glass
  const tint=white?0xe8edf3:0xc4bcc0
  const curve=(i:number,radius:number,d:number):Vertex=>{
    const a=i*Math.PI/30
    return [x+radius*Math.cos(a),spring+radius*Math.sin(a),d]
  }
  const at=(p:Vertex)=>{
    const u=.115+.163*(1+(p[0]-x)/r),v=.811-.486*(p[1]-spring)/r
    f.vertex(glass,p,tint,(cell%4+u)/4,1-((cell>>2)+v)/4)
  }
  for(let i=0;i<30;i++){
    const center:Vertex=[x,spring,.078]
    at(center);at(curve(i,r,.078));at(curve(i+1,r,.078));at(center)
    glass.quad()
    f.poly(curve(i,r-.054,.078),curve(i,r-.054,.18),curve(i+1,r-.054,.18),curve(i+1,r-.054,.078),0x77695c)
    f.poly(curve(i,r-.054,.18),curve(i,r+.054,.18),curve(i+1,r+.054,.18),curve(i+1,r-.054,.18),trim)
    f.poly(curve(i,r+.054,.18),curve(i,r+.054,.013),curve(i+1,r+.054,.013),curve(i+1,r+.054,.18),trim,.74)
  }
}

function siding(f:Face,x:number,b:number,w:number,h:number,red:boolean){
  const count=red?15:21,step=w/count
  f.panel(x,b,w,h,.126,red?0x723f32:0xc4beb4)
  for(let i=0;i<count;i++){
    const center=x-w/2+(i+.5)*step
    const col=red?(i%3===1?0xac543e:0xa04937):(i%3===1?0xe8e4d9:0xf5f1e6)
    f.box(center,b+.007,step-.009,h-.013,.162,.044,col)
    f.panel(center-step*.374,b+.008,.012,h-.016,.164,red?0xb76147:0xded8cb)
  }
  for(const h0 of [0,h-.042])f.box(x,b+h0,w+.061,.051,.184,.091,red?0x904436:0xf6f2e9)
}


type Bay='ivory'|'timber'|'striped'|'red'
export function glazedArch(f:Face,x:number,y:number,seed:number,bay:Bay){
  const spring=y+5.51,r=1.48,white=bay!=='timber',red=bay==='red'
  const frame=white?0xf6f0e6:0x8c6150
  const lower=red?0x754031:frame
  veranda(f,x,y+.89,r*2,seed,white&&!red)
  f.panel(x,y+3.54,r*2,1.99,.05,0x473d34)
  fanlight(f,x,spring,r,white?(seed%2?3:9):6,frame,white)
  const n=bay==='timber'?4:5,step=r*2/n
  for(let i=0;i<n;i++){
    const u=-r+i*step
    f.pane(x+u+step*.5,y+4.37,step-.012,1.14,.076,(seed+i)%12)
    if(i===0)continue
    const h=Math.sqrt((r-.018)**2-u*u)
    f.box(x+u,y+4.321,.052,h+1.19,.151,.087,frame)
    f.box(x+u+.019,y+4.371,.011,h+1.117,.156,.012,white?0xcfc9bd:0xb08570)
  }
  if(red||bay==='striped')siding(f,x,y+3.583,r*2,.777,red)
  else f.box(x,y+3.62,r*2,.75,.14,.142,frame)
  for(const h of [y+4.322,spring-.023])f.box(x,h,r*2,.064,.18,.13,frame)
  for(const a of [-1,1]){
    f.box(x+a*r,y+.87,.087,2.75,.17,.171,lower)
    f.box(x+a*r,y+3.62,.087,1.904,.17,.171,frame)
  }
  for(let j=-9;j<=9;j++)f.box(x+j*.16,y+1.61,.019,1.91,.19,.026,white&&!red?0xdedbcf:0x2d2826)
  for(const h of [1.61,2,3.19,3.54])f.box(x,y+h,2*r,.029,.204,.028,lower)
  if(bay==='striped'){
    siding(f,x,y+.968,r*2-.101,.622,false)
    // Hairline breaks by the southwest opening are visible from the gate.
    // Actual branches of the cracks are below the panorama resolution.
    for(const [side,h] of [[1,2.48],[1,4.68],[-1,3.59]]){
      let a=x+side*1.492,b=y+h
      for(let j=0;j<9;j++){
        const u=a+side*(.013+.061*hash(h+j)),v=b-.105+.116*hash(j*side+h)
        strip(f,a,b,u,v,.031,.012,0x8b624e)
        if(j===4)strip(f,a,b,a+side*.167,b+.148,.031,.009,0x936552)
        a=u;b=v
      }
    }
  }
}
