import {SphereGeometry} from 'three'
import {Face,hash,type Vertex} from '../masonry.ts'
import {HOME} from '../profiles.ts'
import {roundSection} from '../roundSection.ts'
import type {Place} from './place.ts'

const fur=new SphereGeometry(1,18,12)
const smallForm=new SphereGeometry(1,8,5)
const coat=0x87735b, dark=0x463d33, ruff=0xb9a58a

function oval(f:Face,center:Vertex,size:Vertex,color:number,pattern?:'body'|'head'|'ruff'){
  const geometry=pattern?fur:smallForm
  const {position}=geometry.attributes
  const mesh=f.batches.plain,start=mesh.positions.length/3
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const forehead=y>.29&&Math.abs(x)<.8&&Math.cos(16*x+4*y*y)>.38
    const cheek=Math.abs(x)>.68&&Math.cos(17*y+2*Math.abs(x))>.58
    const stripe=pattern==='head'?forehead||cheek:pattern==='body'&&Math.cos(15*y+3*z+2*x*x)>.52
    const tint=stripe?dark:color
    const tuft=hash(413+Math.round(x*100)*21+Math.round(y*100)*13+Math.round(z*100)*11)
    const texture=pattern==='ruff'?.21:pattern?.12:0
    const contour=1+(tuft-.5)*texture
    const shade=pattern?.88+.21*tuft:1
    f.vertex(mesh,[center[0]+x*size[0]*contour,center[1]+y*size[1]*contour,center[2]+z*size[2]*contour],tint,0,0,shade)
  }
  const index=geometry.index!
  for(let i=0;i<index.count;i++)mesh.indices.push(start+index.getX(i))
}

function sittingCat(f:Face,x:number,y:number){
  // Body behind the front lip, with paws on the rim and the tail curled
  // into the open end of the box.
  roundSection(f,[[x+.15,y-.073,.31],[x+.25,y-.058,.32],[x+.36,y-.036,.36],
    [x+.43,y-.018,.405],[x+.40,y+.005,.45],[x+.31,y+.015,.47]],.064,dark,8,.029)
  oval(f,[x+.065,y+.092,.31],[.198,.193,.142],coat,'body')
  oval(f,[x-.075,y+.182,.378],[.137,.157,.104],ruff,'ruff')
  oval(f,[x-.073,y+.302,.385],[.128,.106,.105],coat,'head')
  for(const side of [-1,1]){
    oval(f,[x-.073+side*.079,y+.243,.403],[.051,.044,.061],0x99876d,'ruff')
    const ear=x-.073+side*.083
    const left:Vertex=[ear-.051,y+.361,.421],right:Vertex=[ear+.051,y+.361,.421]
    const tip:Vertex=[ear+side*.025,y+.474,.347],rear:Vertex=[ear,y+.356,.321]
    f.poly(left,right,tip,left,coat)
    f.poly(right,rear,tip,right,dark)
    f.poly(rear,left,tip,rear,dark)
    f.poly([ear-.033,y+.369,.417],[ear+.033,y+.369,.417],
      [ear+side*.017,y+.445,.37],[ear-.033,y+.369,.417],0x9e7770)
    const eye=x-.073+side*.053
    oval(f,[eye,y+.314,.476],[.031,.019,.014],dark)
    oval(f,[eye,y+.315,.485],[.022,.013,.011],0xbac280)
    oval(f,[eye,y+.315,.495],[.005,.011,.003],0x28241c)
    oval(f,[x-.073+side*.024,y+.26,.48],[.037,.024,.021],0xc1af95)
    oval(f,[x-.076+side*.048,y+.024,.505],[.044,.029,.077],coat)
  }
  oval(f,[x-.073,y+.278,.5],[.021,.011,.009],0x72554d)
}

function windowBox(f:Face,x:number,sill:number,lod:number){
  const rim=sill-.019,base=rim-.244,front=.547,back=.17,iron=0x37332e
  f.box(x,base,1.42,.025,front,front-back,0x514234,true)
  for(const side of [-1,1]){
    f.box(x+side*.695,base+.02,.035,.205,front,front-back,0x735541,true)
    f.box(x+side*.71,rim-.027,.048,.054,front+.018,front-back+.04,0xa7987c,true)
    f.box(x+side*.64,base-.018,.04,.037,front+.025,front+.028,iron)
  }
  f.box(x,base+.02,1.43,.205,front,.026,0x745440,true)
  f.box(x,base+.02,1.43,.205,back+.035,.033,0x67503c,true)
  f.box(x,rim-.026,1.47,.055,front+.019,.047,0xaf9e7b,true)
  f.box(x,rim-.026,1.47,.055,back+.051,.05,0x88755a,true)
  f.box(x,base+.043,1.51,.019,front+.044,.024,iron,true)
  f.box(x,rim-.066,1.56,.022,front+.047,.025,iron,true)
  for(const offset of [-.52,0,.52]){
    f.box(x+offset,base-.019,.024,.366,front+.053,.026,iron,true)
  }
  if(lod<2){
    for(let i=1;i<9;i++){
      const offset=(i-4.5)*.151
      f.panel(x+offset,base+.035,.013,.17,front+.001,0x5a4233)
    }
    for(const side of [-1,1]){
      const curl=Array.from({length:10},(_,i):Vertex=>{
        const angle=-Math.PI*.5+Math.PI*1.75*i/9
        const r=.065-i*.004
        return [x+side*(.769+r*Math.cos(angle)),rim+.011+r*Math.sin(angle),front+.031]
      })
      roundSection(f,curl,.01,iron)
    }
  }
  sittingCat(f,x+.16,rim+.012)
}

export const place:Place={name:'pravdy-6',buildings:[[HOME,{
  facade:({b,building,ring,y,top,lod})=>{
    const start=building.p[5],end=building.p[4]
    if(!start||!end||ring[(ring.indexOf(start)+1)%ring.length]!==end)return false
    const f=new Face(start,end,b)
    // School lane, upper window in the bay with the projecting white balcony.
    // The lane renderer spaces 13 bays symmetrically and sets this sill
    // 1.38 m above the third floor. The eaves sit 0.66 m above the slabs.
    const rise=(top-y-.66)/3
    windowBox(f,f.length/2,y+2*rise+1.38,lod)
    return false
  },
}]]}
