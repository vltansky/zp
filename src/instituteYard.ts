import {branch,buffer,courtPoint,craneWall,fenceDepth,frontPosts,gateHalf,sidePosts,siding} from './institutePlan.ts'
import {Face,type Batches} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

const brick=0x935744,cap=0xc9c4b6,iron=0x3a4240,gold=0xb99a4c,steel=0xaab0b1

function post(b:Batches,p:Point,ahead:Point,elevation:Elevation,lod:number,tall:number){
  // Four sides of a square brick post, 51 cm wide.
  const l=Math.hypot(ahead[0]-p[0],ahead[1]-p[1]),u=(ahead[0]-p[0])/l*.26,v=(ahead[1]-p[1])/l*.26
  const f=new Face([p[0]-u,p[1]-v],[p[0]+u,p[1]+v],b),y=elevation(...p)
  f.box(.26,y-.3,.52,tall+.3,.26,.52,brick,true)
  f.box(.26,y+tall,.66,.1,.33,.66,cap,true)
  f.box(.26,y+tall+.1,.4,.12,.2,.4,cap,true)
  if(lod)return
  for(let k=1;k<tall/.3;k++)f.box(.26,y+k*.3-.012,.526,.02,.263,.526,0x8d8578,true)
}

function fence(b:Batches,elevation:Elevation,lod:number){
  const front=frontPosts.map(u=>courtPoint(u,fenceDepth)),side=sidePosts.map(p=>courtPoint(...p))
  for(const [i,p] of front.entries())
    post(b,p,front[i+1]??courtPoint(frontPosts[i]+1,fenceDepth),elevation,lod,Math.abs(frontPosts[i])===gateHalf?2.7:2.05)
  for(const [i,p] of side.entries())if(i)post(b,p,side[i+1]??courtPoint(sidePosts[i][0]-1,sidePosts[i][1]),elevation,lod,2.05)
  if(lod===2)return
  // The arch over the gate with gilt tips along the fence.
  const g=new Face(courtPoint(gateHalf,fenceDepth),courtPoint(-gateHalf,fenceDepth),b)
  const y=elevation(...courtPoint(0,fenceDepth)),n=12
  const top=(k:number)=>y+2.75+.62*Math.sin(Math.PI*k/n),half=.045
  for(let i=0;i<n;i++){
    const x0=g.length*i/n,x1=g.length*(i+1)/n,low=top(i),high=top(i+1)
    g.poly([x0,low-half,.03],[x1,high-half,.03],[x1,high+half,.03],[x0,low+half,.03],iron)
    g.poly([x1,high-half,-.03],[x0,low-half,-.03],[x0,low+half,-.03],[x1,high+half,-.03],iron)
    g.poly([x0,low+half,.03],[x1,high+half,.03],[x1,high+half,-.03],[x0,low+half,-.03],iron)
    if(!lod&&i)g.box(x0,y+2.72,.03,low-y-2.72,.02,.03,iron,true)
  }
  g.box(g.length/2,y+2.68,g.length,.06,.04,.07,iron,true)
  // The grille of the shared barriers thins out within a few metres of the eye,
  // and this open yard is seen from across the drive, so every tip gets a bar.
  for(const run of [front,side])for(let i=1;i<run.length;i++){
    if(run===front&&frontPosts[i]===gateHalf||run===side&&i===run.length-1)continue
    const f=new Face(run[i-1],run[i],b),count=Math.round(f.length/.42)
    for(let k=1;k<count;k++){
      const x=f.length*k/count,h=elevation(f.x+f.u*x,f.z+f.v*x)
      f.box(x,h+.1,.05,1.6,.015,.03,iron,true)
      f.box(x,h+1.7,.045,.17,.02,.045,gold,true)
    }
  }
}

// Steel letters of the crane works, about 90 cm tall, on a wall of rough stone.
function craneSign(b:Batches,elevation:Elevation,lod:number){
  const f=new Face(...craneWall,b),w=f.length,y=Math.max(elevation(...craneWall[0]),elevation(...craneWall[1]))
  f.box(w/2,y-.6,w+.1,2.98,.32,.64,0xb4ad99,true)
  f.box(w/2,y+2.3,w+.2,.14,.36,.72,0xc4bda9,true)
  if(!lod)for(let row=0;row<8;row++){
    const n=22,step=w/n
    for(let k=0;k<n;k++){
      const seed=(k*7+row*11)%5
      f.box(step*(k+.5),y+row*.29+.02,step-.03,.265-seed*.008,.325+seed*.009,.02,[0xbab29c,0xa8a18e,0xc6bfab,0x9f9988,0xb1a994][seed])
    }
  }
  // Eleven boxes behind the glyphs would read as a slab, so stack the sheet.
  const text='ЗАПОРІЖКРАН',size=1.62,layers=lod?1:5
  for(let i=0;i<layers;i++)f.text(text,w/2,y+2.42,size,.16-i*.055,i?0x5f6668:steel)
}

function rails(b:Batches,line:Point[],elevation:Elevation,lod:number,buried:boolean){
  for(let i=1;i<line.length;i++){
    const f=new Face(line[i-1],line[i],b),n=Math.max(1,Math.round(f.length/6)),step=f.length/n
    for(let k=0;k<n;k++){
      const x=step*(k+.5),h=elevation(f.x+f.u*x,f.z+f.v*x)
      const drive=!buried&&f.x+f.u*x>-3177&&f.x+f.u*x<-3167
      if(!buried&&!drive){
        f.box(x,h-.2,step+.02,.27,1.35,2.7,0x7d766b,true)
        if(!lod)for(let j=0;j<8;j++)f.box(x+(j-3.5)*step/8,h+.05,.23,.05,1.2,2.4,0x57493d,true)
      }
      const top=buried||drive?h+.012:h+.13
      for(const side of [-1,1])f.box(x,top-.12,step+.02,.13,side*.76+.035,.07,buried||drive?0x6d5a4d:0x7b5c49,true)
    }
  }
}

// Rails end at a bent-rail stop with a painted beam, not in the grass.
function bufferStop(b:Batches,elevation:Elevation,lod:number){
  const [x,z]=buffer,[u,v]=siding[1],l=Math.hypot(u-x,v-z),e:Point=[(u-x)/l,(v-z)/l]
  const f=new Face([x-e[1]*1.5,z+e[0]*1.5],[x+e[1]*1.5,z-e[0]*1.5],b),y=elevation(x,z)
  for(const at of [.74,2.26]){
    f.box(at,y,.12,1.15,.06,.12,0x6d5a4d,true)
    f.poly([at-.05,y+1.1,0],[at+.05,y+1.1,0],[at+.05,y+.1,-1.4],[at-.05,y+.1,-1.4],0x6d5a4d)
    f.poly([at+.05,y+1.1,0],[at-.05,y+1.1,0],[at-.05,y+.1,-1.4],[at+.05,y+.1,-1.4],0x6d5a4d)
  }
  for(let k=0;k<(lod?1:6);k++)f.box(lod?1.5:.25+k*.5,y+.82,lod?3:.5,.34,.16,.2,k%2?0xe9e6dc:0xa8301f,true)
}

// Signs of the ground floor of No. 16, read on the panorama: «ВЗУТТЯ» and
// «АТЕЛЬЄ» side by side over two windows at the drive end of the street wall.
function atelier(b:Batches,elevation:Elevation){
  const f=new Face([-3239.1,-2298.8],[-3187.1,-2292.1],b),x=f.length-4.2,y=elevation(-3190,-2291)
  f.box(x,y+3.02,4.3,.72,.16,.14,0xc4252c)
  f.text('Ательє',x,y+3.12,.58,.17,0xf6f1e6,true)
  f.box(x-4.1,y+3.02,3.6,.66,.16,.14,0x8a3f86)
  f.text('Взуття',x-4.1,y+3.12,.46,.17,0xf6f1e6,true)
}

export function instituteYard(b:Batches,elevation:Elevation,lod:number){
  fence(b,elevation,lod)
  craneSign(b,elevation,lod)
  rails(b,siding,elevation,lod,false)
  rails(b,branch,elevation,lod,true)
  bufferStop(b,elevation,lod)
  if(lod<2)atelier(b,elevation)
}
