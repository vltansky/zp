import * as T from 'three'
import type {Species} from './herbaceous.ts'

type XYZ=[number,number,number]

// Dimensions in metres. A shared creased ribbon gives each leaf a lit
// midrib and each cupped petal a shadowed throat, even from overhead.
export function plantGeometry(kind:Species,reduced=false){
  const p:number[]=[],colors:number[]=[],indices:number[]=[]
  const color=new T.Color()
  function point([x,y,z]:XYZ,tint:number,light:number){
    p.push(x,y,z)
    color.setHex(tint)
    colors.push(color.r*light,color.g*light,color.b*light)
    return p.length/3-1
  }
  function ribbon(origin:XYZ,a:number,n:number,tint:number,section:(t:number)=>[reach:number,height:number,width:number,fold:number,gain:number]){
    const c=Math.cos(a),s=Math.sin(a)
    // A seed spike projects to less than one pixel across. Medium-range
    // leaves and petals keep their silhouette with a single fold.
    if(n===1||reduced){
      const vertex=(t:number,side:number)=>{
        const [d,h,w,fold,gain]=section(t)
        return point([origin[0]+c*d-s*side*w,origin[1]+h+(side?0:fold),origin[2]+s*d+c*side*w],tint,gain)
      }
      if(n===1)indices.push(vertex(0,-1),vertex(0,1),vertex(1,0))
      else{
        const a=vertex(0,0),b=vertex(.61,1),d=vertex(.61,-1),tip=vertex(1,0)
        indices.push(a,b,d,d,b,tip)
      }
      return
    }
    for(let j=0;j<=n;j++){
      const [d,h,w,fold,gain]=section(j/n)
      for(let side=-1;side<=1;side++){
        const k=point([origin[0]+c*d-s*side*w,origin[1]+h+(side?0:fold),origin[2]+s*d+c*side*w],
          tint,gain*(side?1+.12*side:1.19))
        if(j&&side>-1)indices.push(k-4,k-3,k,k-4,k,k-1)
      }
    }
  }
  function stalk(from:XYZ,to:XYZ,r:number,tint:number){
    const base=p.length/3
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2,c=Math.cos(a)*r,s=Math.sin(a)*r
      point([from[0]+c,from[1],from[2]+s],tint,.54)
      point([to[0]+c*.75,to[1],to[2]+s*.75],tint,1)
      const u=base+2*j,v=base+2*((j+1)%4)
      indices.push(u,u+1,v,v,u+1,v+1)
    }
  }
  const plantain=kind==='plantain',grass=kind==='foxtail',wild=plantain||grass
  const gold=kind==='marigold',pink=kind==='cosmos'
  const h=plantain?.16:grass?.28:pink?.57:gold?.39:.447
  const top:XYZ=[h*.119,h,-h*.083]
  for(let i=0;i<(grass?17:9);i++){
    const a=i*2.4,t=wild?0:.067+i*.084,r=.71+.28*Math.cos(i*5.94+.8)
    const length=(grass?.17:plantain?.19:.136)*(1-t*.58)*r
    const width=(grass?.007:plantain?.033:.019)*(.66+.34*r)*(1-t*.44)
    const lift=grass?.302*r:plantain?.106*r:.094
    const tint=grass?(i%4?0x95a24a:0xbc9644):plantain?0x789338:i%3?0x779336:0x508333
    ribbon([top[0]*t,h*t,top[2]*t],a,grass?2:3,tint,f=>[
      length*f**1.66, lift*f*(1-.66*r*f*f),
      width*(grass?1.01-f:.03+Math.sin(f*Math.PI)**.72),width*(1.01-f)*.36,.21+.87*f
    ])
  }
  stalk([0,0,0],top,wild?.0022:.004,0x75913b)
  if(wild){
    const tip:XYZ=[top[0]+.016,h+.071,top[2]-.007]
    stalk(top,tip,.003,0x998044)
    for(let i=0;i<14;i++){
      const t=i/14
      const origin:XYZ=[top[0]+.016*t,h+.071*t,top[2]-.007*t]
      ribbon(origin,2.4*i,1,i%3?0xa69b55:0xd6b873,f=>[
        (grass?.013:.005)*f,.013*f,.0031*(1.04-f),.001,.53+.55*f
      ])
    }
  }else{
    const tint=pink?0xf76d8c:gold?0xf99513:0xfff9ed
    const radius=pink?.061:gold?.052:.047
    const count=pink?8:gold?10:13
    // Tilt the entire head around the stem tip. Offset the second row
    // by half a petal so compact double blooms keep a scalloped outline.
    const start=p.length
    for(let row=0;row<(gold&&!reduced?2:1);row++)for(let i=0;i<count;i++){
      const angle=(i+row*.5)*Math.PI*2/count
      const span=radius*(1+.09*Math.cos(i*4.1)-row*.28)
      const slope=.23+.18*Math.sin(i*5.2)+row*.42
      ribbon(top,angle,pink?3:2,row?0xff8420:tint,t=>{
        const reach=span*(.087+.91*t)
        return [reach,reach*(slope-(gold?.17:.36)*t*t),
          reach*(3.88/count)*(1-.55*t**5),-.0035*Math.sin(t*2.9),.34+1.07*Math.sqrt(t)]
      })
    }
    const center=point([top[0],h+.014,top[2]],0xffce3c,1.23)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      const k=point([top[0]+.014*Math.cos(a),h+.002,top[2]+.014*Math.sin(a)],gold?0x953d14:0xe38710,j%2?.78:1.04)
      indices.push(center,j===15?center+1:k+1,k)
    }
    const tilt=pink?.51:gold?-.25:.38
    for(let k=start;k<p.length;k+=3){
      const x=p[k]-top[0],y=p[k+1]-h
      p[k]=top[0]+x*Math.cos(tilt)-y*Math.sin(tilt)
      p[k+1]=h+x*Math.sin(tilt)+y*Math.cos(tilt)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
