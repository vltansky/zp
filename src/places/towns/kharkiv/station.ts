import {Face,type Batches} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {column} from '../../../classicalParts.ts'
import type {Point} from '../../../types.ts'
import {archedPane,blocksOf,drawBlocks,grid,points,strips,type Lod,type Row,type Skin,type Strip} from './parts/blocks.ts'
import {compass,hipped,post,slope} from './parts/roofs.ts'

const YELLOW=0xe8d08a,WHITE=0xf5f1e6,ZINC=0xa9afb2
const body:Skin={wall:YELLOW,trim:WHITE,roof:ZINC,floor:6,bay:4.3,wide:1.9,high:3.6,sill:1.4,parapet:1,cornice:.9,band:.45,surround:true,arched:k=>k===1,glass:[1,3,5,7]}
const tower:Skin={...body,floor:5.2,bay:3.1,wide:1.25,high:3,sill:1.2,first:.4,cornice:1,band:.6,arched:()=>true}
const wing:Skin={...body,floor:5.2,bay:3.9,wide:1.8,high:2.9,sill:1.2,parapet:.6,cornice:.6}
// The long south range is a later concrete block with white floor bands.
const range:Skin={wall:0xd9cba6,trim:0xece9e0,roof:0x8d8d88,floor:3.6,bay:3.4,wide:2.9,high:1.9,sill:1,parapet:.5,cornice:.6,band:.8,glass:[2,4,6,8]}

// OpenStreetMap building:part volumes (ODbL), moved -2,-.5 m onto the game footprint.
const rows:readonly Row[]=[
  [0,19,[26184,12865.1,26183.5,12862.6,26177.3,12863.7,26175.5,12853.6,26181.9,12852.3,26180.2,12843.1,26173,12803.4,26171.8,12796.4,26170.1,12784.7,26138.4,12789.7,26140.7,12803.2,26152.7,12870.5,26159.5,12869.3]],
  [0,40,[26177.3,12863.7,26175.5,12853.6,26185.2,12851.7,26187.1,12861.9]],
  [0,40,[26164.7,12797.7,26162.8,12787.7,26172.7,12785.9,26174.5,12795.9]],
  [0,12.5,[26165.3,12785.4,26158.8,12748.6,26136.9,12752.5,26143.2,12788.9]],
  [0,12.5,[26187.6,12883.7,26184,12865.1,26159.5,12869.3,26162.7,12887.5]],
  [0,11,[26187.6,12883.7,26162.7,12887.5,26170,12928.8,26194.8,12924.4]],
  [0,11.3,[26170,12928.8,26194.8,12924.4,26209.4,13010.7,26221.7,13008.5,26227.6,13043.5,26191.1,13049.9]],
  [15,19,[26173,12803.4,26180.6,12845.5,26188.4,12844.1,26180.9,12802]],
  [8,10,[26187.8,12864.6,26184,12865.1,26187.6,12883.7,26191,12883.1]],
  [8,10,[26166,12766.3,26162.3,12766.7,26165.3,12785.4,26168.7,12784.9]],
  [8,10,[26187.1,12861.9,26185.2,12851.7,26190.3,12850.8,26192.1,12861]],
  [8,10,[26174.5,12795.9,26172.7,12785.9,26177.8,12785,26179.6,12795]],
]
const blocks=blocksOf(rows)
let walls:Strip[]|undefined

const columns=points([26180.2,12803,26180.8,12806.2,26181.7,12810.9,26182.6,12815.8,26183.5,12820.7,26184.3,12825.5,26185.2,12830.4,26186,12835.3,26186.8,12840.1,26187.3,12843.3])
const pillars=points([26187.2,12866.7,26187.9,12871.1,26188.6,12874.7,26189.3,12878.5,26190,12882.3,26165.2,12767.3,26165.8,12771,26166.3,12775.2,26166.9,12779.1,26167.5,12783.7,
  26191.5,12860.2,26191.1,12857.9,26190.2,12853.4,26189.8,12851.5,26178.8,12794.2,26178.4,12792,26177.6,12787.4,26177.1,12785.6])

// Four equal segmental arches carry one roof over the central hall.
const hall=points([26148.5,12847.3,26180,12841.8,26173.7,12807.4,26142.5,12812.8])
const RISE=8.5
const arc=(t:number)=>{const r=(1+.47*.47)/(2*.47);return (Math.sqrt(r*r-t*t)-r+.47)/.47*RISE}

function vault(b:Batches,y:number,lod:Lod){
  const [p,q,r,s]=hall,f=compass(b,p),n=lod===2?3:lod?5:8
  const at=(u:number,v:number,h:number):[number,number,number]=>{
    const i=(u+1)/2,j=(v+1)/2,mix=(k:0|1)=>(p[k]*(1-i)+q[k]*i)*(1-j)+(s[k]*(1-i)+r[k]*i)*j
    return [mix(0)-p[0],y+h,mix(1)-p[1]]
  }
  for(const side of [-1,1])for(let i=-n;i<n;i++){
    const u=i/n,w=(i+1)/n,a=Math.abs(u),c=Math.abs(w),shade=.86+.14*(1-Math.abs(u+w)/2)
    slope(f,at(u,side*a,arc(u)),at(w,side*c,arc(w)),at(w,side,arc(w)),at(u,side,arc(u)),ZINC,shade)
    slope(f,at(side*a,u,arc(u)),at(side*c,w,arc(w)),at(side,w,arc(w)),at(side,u,arc(u)),ZINC,shade)
  }
  const lunette=(f:Face,scale:number,d:number,col:number)=>{
    for(let i=-n;i<n;i++){
      const x=(t:number)=>f.length/2+t*f.length/2*scale,a=i/n,c=(i+1)/n
      f.poly([x(a),y-.1,d],[x(c),y-.1,d],[x(c),y-.1+arc(c)*scale,d],[x(a),y-.1+arc(a)*scale,d],col)
    }
  }
  for(const [i,a] of hall.entries()){
    const g=new Face(a,hall[(i+1)%4],b),glazed=i%2===1
    lunette(g,1,.12,WHITE)
    lunette(g,.9,.2,YELLOW)
    if(!glazed){for(const x of [-.38,0,.38])archedPane(g,g.length*(.5+x/2),y+1.2,2.6,x?2.8:4.4,.26,5,WHITE,lod);continue}
    lunette(g,.78,.26,0x323c42)
    if(lod===2)continue
    for(let k=-6;k<=6;k++){const t=k/7;g.box(g.length/2+t*g.length*.39,y,.16,arc(t)*.78-.1,.38,.12,WHITE)}
    g.box(g.length/2,y+2.4,g.length*.66,.14,.38,.12,WHITE)
    for(const [k,c] of [...'ХАРКІВ'].entries())g.text(c,g.length/2+(k-2.5)*2.1,y+.5,2.3,.5,0x2f62c8,true)
  }
}

function crown(b:Batches,plan:readonly number[],y:number,lod:Lod){
  const ring=points(plan),cx=ring.reduce((n,p)=>n+p[0],0)/4,cz=ring.reduce((n,p)=>n+p[1],0)/4
  for(const [i,[x,z]] of ring.entries()){
    const p:Point=[x+(cx-x)*.1,z+(cz-z)*.1]
    post(b,p,y,y+2.6,1.1,YELLOW)
    hipped(b,points([p[0]-.5,p[1]-.5,p[0]+.5,p[1]-.5,p[0]+.5,p[1]+.5,p[0]-.5,p[1]+.5]),y+2.6,1.5,.5,WHITE,WHITE,.08)
    const [qx,qz]=ring[(i+1)%4],q:Point=[qx+(cx-qx)*.1,qz+(cz-qz)*.1]
    if(lod<2)for(const t of [.3,.5,.7])post(b,[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],y,y+(t===.5?1.9:1.2),.8,YELLOW)
  }
}

export const place:Place={name:'kharkiv-station',buildings:[
  [255940475,{shell({b,y,bottom,lod}){
    walls??=strips(blocks)
    drawBlocks(b,y,bottom,blocks,walls,body,lod,(f,s)=>{
      const {length}=f,{top,base}=s.block
      if(base){
        f.panel(length/2,y+s.from,length,s.to-s.from,0,YELLOW)
        if(lod<2){
          f.box(length/2,y+s.to-.5,length,.5,.3,.3,WHITE,true)
          f.box(length/2,y+s.from,length,.5,.12,.12,WHITE)
        }
        return true
      }
      if(top===11.3||top===40){grid(f,y,s.from,s.to,bottom,top===40?tower:range,lod);return true}
      if(top===12.5||top===11){grid(f,y,s.from,s.to,bottom,wing,lod);return true}
      if(top!==19||s.from||length<30)return false
      grid(f,y,s.from,s.to,bottom,body,lod)
      if(lod<2)for(let i=1;i<8;i+=2)f.pane((i+.5)*length/9,y,2.6,4.2,.16,12)
      // Giant pilasters under both ends of the hall.
      for(let i=0;i<=9;i++)f.box(i*length/9,y,.8,15,.35,.35,WHITE)
      return true
    })
    for(const p of columns)column(b,p,bottom,y+15,.95,lod===2?5:lod?8:12,WHITE)
    for(const p of pillars)post(b,p,bottom,y+8,1.1,WHITE)
    vault(b,y+19,lod)
    crown(b,rows[1][2],y+40,lod)
    crown(b,rows[2][2],y+40,lod)
    hipped(b,points([26136.9,12752.5,26143.2,12788.9,26165.3,12785.4,26158.8,12748.6]),y+12.5,3,8,ZINC)
    hipped(b,points([26162.7,12887.5,26159.5,12869.3,26184,12865.1,26187.6,12883.7]),y+12.5,2.5,0,ZINC,YELLOW)
    hipped(b,points([26162.7,12887.5,26170,12928.8,26194.8,12924.4,26187.6,12883.7]),y+11,3.2,3,ZINC)
    return true
  }}],
]}
