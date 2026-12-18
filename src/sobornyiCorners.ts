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
  if((id===60908477&&edge===4)||(id===60908481&&edge===0)){
    portico(f,top,rise,lod)
    return f.length
  }
  const pink=id===164367169
  if(pink?(edge!==1&&edge!==2):(id!==112577440||(edge!==13&&edge!==0)))return 0
  const start=edge!==0&&edge!==2
  for(let j=1;j<=(pink?3:2);j++)wrap(f,start,top-.66-j*rise,lod,pink?0xb16050:0xb8936f)
  return start?9:-9
}

