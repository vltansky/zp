import {lyceum79AnnexFace,lyceum79CourtWall} from './lyceum79Facade.ts'
import {lyceum79,lyceum79Annexes,sobornyi155} from './quarter20.ts'
import {sobornyi153Main} from './quarter21.ts'
import {sobornyi153Courtyard} from './sobornyi153Courtyard.ts'
import type {Building,Elevation} from './types.ts'
import {pediment} from './facades.ts'
import {Face} from './masonry.ts'

const limestone=0xeed7b3,iron=0x4b403b

function portico(f:Face,top:number,rise:number,lod:number){
  const w=f.length,m=w/2,y=top-.66-rise*3
  f.box(m,y-.3,w+.34,.33,.83,.91,limestone,true)
  for(const pos of [-.45,-.15,.15,.45]){
    const x=m+w*pos
    f.box(x,y,.73,top-y-.41,.55,.62,0xd9b890,true)
    f.box(x,y,1.03,.49,.71,.8,limestone,true)
    f.box(x,top-1.09,1.04,.46,.72,.78,limestone,true)
    if(!lod)for(const d of [-.21,0,.21])f.box(x+d,y+.51,.067,top-y-1.62,.57,.04,limestone)
  }
  f.box(m,top-.64,w+.58,.65,.88,.96,limestone,true)
  pediment(f,m,top,w+.63,2.37,.74,0xc49770)
  if(lod<2)for(let x=.3;x<w;x+=.49)f.box(x,top-.37,.21,.24,.99,.18,0xf2dfc5)
}

// Both returns share a roof datum, but only the outgoing face owns the quadrant.
function wrap(f:Face,start:boolean,y:number,lod:number,stone:number){
  const dir=start?1:-1,origin=start?0:f.length,width=7.6,m=origin+dir*width/2
  f.box(m,y,width,.22,1.23,1.28,stone,true)
  f.box(m,y+1.17,width,.086,1.21,.08,iron,true)
  f.box(origin+dir*width,y+1.17,.08,.086,1.21,1.21,iron,true)
  const count=lod===2?9:36
  for(let j=0;j<=count;j++)f.box(origin+dir*width*j/count,y+.21,.043,1,1.19,.048,iron)
  for(const x of [1,3,5,7])f.box(origin+dir*x,y-.37,.28,.38,.73,.76,stone,true)
  if(!start)return
  for(let i=0;i<8;i++){
    const a=i*Math.PI/16,b=a+Math.PI/16
    const at=(t:number,h:number):[number,number,number]=>[-1.23*Math.sin(t),y+h,1.23*Math.cos(t)]
    for(const [h,k,c] of [[0,.22,stone],[1.17,1.256,iron]])f.poly(at(b,h),at(a,h),at(a,k),at(b,k),c)
    f.poly(at(b,.22),at(a,.22),[0,y+.22,0],[0,y+.22,0],stone)
    f.poly(at(a,0),at(b,0),[0,y,0],[0,y,0],stone)
    const [x,h,d]=at(a,.22)
    f.box(x,h,.052,1,d,.052,iron)
  }
}

export function sobornyiCorner(id:number,edge:number,f:Face,top:number,rise:number,lod:number){
  // No. 149 has its pediment above Bravo, opposite the sign at Zaitseva.
  if((id===60908477||id===60908481)&&edge===0){
    portico(f,top,rise,lod)
    return f.length
  }
  const pink=id===164367169
  if(pink?(edge!==1&&edge!==2):(id!==112577440||(edge!==13&&edge!==0)))return 0
  const start=edge!==0&&edge!==2
  for(let j=1;j<=(pink?3:2);j++)wrap(f,start,top-.66-j*rise,lod,pink?0xb16050:0xb8936f)
  return start?9:-9
}

// The 2016 street frame shows a boxed timber bay above the courtyard arch.
export function sobornyi155Loggia(f:Face,id:number,x:number,ceiling:number,lod:number){
  if(id!==sobornyi155)return
  const y=ceiling+2.01,front=.94,w=3.18
  f.box(x,y-.10,w+.25,.17,front+.09,front+.13,0x7e796f)
  f.box(x,y,w,.92,front,front,0xadaba3)
  f.box(x,y+2.08,w+.12,.12,front+.09,front+.13,0x817a71)
  f.pane(x,y+.96,w-.11,1.15,front+.041,5)
  for(const side of [-1,1]){
    f.box(x+side*(w/2-.04),y,.08,2.08,front+.013,front,0x96958f)
    f.box(x+side*.59,y+.95,.055,1.16,front+.053,.067,0xd1cec6)
  }
  if(lod===0)for(let i=1;i<9;i++)f.box(x,y+i*.096,w,.022,front+.016,.029,0x929187)
}

export function sobornyiSurveyedWall(f:Face,{id,p}:Building,edge:number,bottom:number,y:number,top:number,rise:number,height:Elevation,lod:0|1|2){
  if(id===sobornyi153Main&&edge===7&&p.length===8){
    sobornyi153Courtyard(f,bottom,y,top,rise,height,lod)
    return true
  }
  if(id===lyceum79&&edge===3){
    lyceum79CourtWall(f,y,top,bottom,rise,lod)
    return true
  }
  if(id===lyceum79Annexes[0]&&edge===1){
    lyceum79AnnexFace(f,bottom,top,height,lod)
    return true
  }
  return false
}
