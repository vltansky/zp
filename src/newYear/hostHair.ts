import * as T from 'three'
import {random} from '../geography.ts'

type Sample=[x:number,y:number,z:number,s:number,v:number,shade:number]

// A continuous bowed surface carries the bulk of the hair. Fine ribbons
// follow the same flow, separating only near the silhouette and the ends.
export function hair(old:boolean,mobile:boolean,plaits?:T.BufferGeometry){
  const xyz:number[]=[],uv:number[]=[],rgb:number[]=[],indices:number[]=[]
  const rnd=random(old?423:224),{sin,cos,PI}=Math
  const patch=(cols:number,rows:number,sample:(u:number,t:number)=>Sample)=>{
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [x,y,z,s,v,value]=sample(j/cols,i/rows),k=xyz.length/3
      xyz.push(x,y,z);uv.push(s,1-v);rgb.push(value,value,value)
      if(i&&j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  // Wrap the sides and nape in the same hair as the front locks. The
  // hairline recedes at the temple and rounds over the occipital bone.
  patch(mobile?40:56,24,(f,t)=>{
    const corner=(old?.98:1.18)+.095*sin(t*PI*2)-.13*t+.026*sin(31*t)
    const a=corner+f*(2*PI-2*corner),c=cos(a)
    const back=1-T.MathUtils.smoothstep(c,-.86,.49)
    const wave=.003*sin(15*a+5*t)+.0016*sin(27*a-8*t)
    const rim=1-T.MathUtils.smoothstep(Math.min(f,1-f),0,.048)
    const crown=.008*sin(PI*t)-.019*t**4-.018*rim
    const w=(old?.091:.082)+wave+crown
    const y=(old?1.734:1.721)-t*(.205+.036*back)+.007*sin(8*a)*t
    const depth=(c>0?.119:.117)+crown+wave
    const sweep=Math.abs(4*f-2)
    const panel=1-Math.abs(sweep-1)
    const u=old?.076+.356*panel:.57+.219*panel
    return [w*sin(a),y,.031+depth*c,u,.172+.536*t,(.99+.09*sin(a*12+3*t)-.21*t)*(.68+.32*T.MathUtils.smoothstep(t,0,.26))]
  })
  if(old){
    // The roots climb from just under the lip to the sideburns. Bow out
    // over the fur collar, then fall back against the chest.
    const beard=(u:number,t:number):Sample=>{
      const a=u*1.81,wave=sin(12*u+8*t)+.52*sin(23*u-12*t)
      const width=.078+.037*sin(t*PI)-.019*t*t
      const x=width*sin(a)+.006*sin(9*t+u*3)*t+.009*t*t
      const root=1-T.MathUtils.smoothstep(t,.08,.29)
      const y=1.604+.045*u*u-t*(.307+.013*wave-.017*u*u)+.012*t*sin(13*u)+.0017*root*sin(34*u)
      const z=.03+.168*sin(t*1.87)+.006*root+(.1-.042*t)*cos(a)+.006*wave-.026*u*u*sin(t*PI)-.011*root
      return [x,y,z,.268+.264*u,.008+.986*t,.75+.26*cos(a)+.075*wave-.18*root]
    }
    // Continue the sideburns beneath the beard. The return surface keeps
    // the scarf from showing through when seen from the side.
    for(const side of [-1,1])patch(14,18,(f,t)=>{
      const [x,y,z]=beard(side*(.64+.18*f),.103+.62*t)
      const tuck=f*f
      const curl=.005*sin(15*t+f*9)*sin(PI*f)
      return [x*(1-.26*tuck)+side*curl,y+.009*tuck,
        z-tuck*(.094+.027*t),.25+side*(.065+.089*f),.2+.48*t,.86-.33*f]
    })
    // A darker underlayer turns back into the collar in profile.
    patch(28,20,(f,t)=>{
      const [x,y,z,s,v,c]=beard(f*2-1,t)
      return [x*.94,y+.004,z-.043*sin(PI*t),s,v,c*.72]
    })
    patch(48,32,(f,t)=>beard(f*2-1,t))
    // Feather the line under the moustache with uneven, fine roots.
    const roots=mobile?56:100
    for(let i=0;i<roots;i++){
      const u=1.4*(i+rnd()*.85)/roots-.7,top=.114-.113*u*u
      const rise=.0005+rnd()*.002,w=.005+rnd()*.018
      patch(1,5,(f,t)=>{
        const v=u+(f-.5)*w*sin(t*PI)+t*.015*sin(26*u)
        const [x,y,z,s,b,c]=beard(v,top+t*.082)
        return [x,y+rise*(1-t),z+.003*(1-t),s,b+.03,c*(.97+.08*t)]
      })
    }
    for(let i=0;i<(mobile?56:104);i++){
      const u=(rnd()-.5)*1.78,phase=rnd()*6.28,end=.64+.349*rnd(),w=.004+.026*rnd()
      patch(1,14,(f,t)=>{
        const v=u*(1-.13*t)+.057*sin(t*10+phase)*t+(f-.5)*w*(1-t)
        const [x,y,z,s,b,c]=beard(v,t*end)
        const lift=.0007+.005*t*(1+sin(phase+t*6))
        return [x+lift*sin(v*1.81),y-.024*t*t,z+lift*cos(v*1.81),s,b,c*.99]
      })
    }
  }else for(const side of [-1,1]){
    // Swept hair passes the temple and rests on the shoulder. The plait
    // continues over the coat, with its weave aligned to the bend.
    const path=new T.CatmullRomCurve3([
      new T.Vector3(.078,1.728,.03),new T.Vector3(.084,1.625,.05),
      new T.Vector3(.09,1.542,.112),new T.Vector3(.111,1.467,.17),
      new T.Vector3(.111,1.411,.211)
    ])
    const sweep=(u:number,t:number):Sample=>{
      const p=path.getPointAt(t),a=u*2.32
      const width=.033-.008*t+.003*sin(8*t+side)
      const x=side*(p.x+.005*sin(12*t+side))+(width-.012*t**6)*sin(a)
      const z=p.z+(.06-.035*t)*cos(a)+.003*sin(7*u+8*t)
      return [x,p.y-.031*cos(a)*t*t,z,.681+.113*u*side,.04+.77*t,.81+.14*cos(a)]
    }
    // Opaque inner locks keep the swept hair continuous as it crosses
    // the jaw and falls in front of the scarf.
    patch(14,16,(f,t)=>{
      const [x,y,z]=sweep(2*f-1,t)
      return [x*.966,y,z-.005,.58+.19*f,.09+.68*t,.64]
    })
    patch(22,25,(f,t)=>sweep(2*f-1,t))
    for(let i=0;i<(mobile?20:38);i++){
      const u=rnd()*1.24-.62,phase=rnd()*6,end=.45+.55*rnd(),w=.02+rnd()*.06
      patch(1,16,(f,t)=>{
        const v=u+.14*sin(t*7+phase)*t+(f-.5)*w*(1-t)
        const [x,y,z,s,b,c]=sweep(v,t*end)
        return [x+.008*sin(phase+t*7)*t,y-.025*t,z+.003+.007*t,s,b,c*1.1]
      })
    }
    // Loose strands cross the weave, catching light along the outside
    // rather than ending in a hard edge at the shoulder.
    for(let i=0;i<(mobile?6:13);i++){
      const phase=rnd()*PI*2,u=rnd()*2-1,w=.00048+rnd()*.00062
      const start=rnd()*.54
      patch(1,10,(f,t)=>{
        const drop=start+t*(.94-start),angle=1.35*u+.28*sin(15*drop+phase)
        const width=.027-.015*drop
        const x=side*(.111-.015*drop+width*sin(angle))-.009*drop+(f-.5)*w*sin(PI*t)
        const z=.185+.035*sin(PI*drop)+width*cos(angle)+.003*sin(phase+25*drop)
        return [x,1.445-.31*drop,z,.676+.12*u+.003*f,.09+.85*drop,1.04]
      })
    }
    // Keep the silhouette while the model loads or if the request fails.
    if(!plaits)patch(20,48,(f,t)=>{
      const a=(f-.5)*PI*1.26,wave=sin(t*27+side*a*2)
      const root=1-T.MathUtils.smoothstep(t,0,.18)
      const x=side*(.112-.028*t+.003*sin(9*t+side))+(.027-.018*root)*sin(a)*(1+.085*wave)
      const z=.214+.018*sin(t*PI)-.012*t+.023*cos(a)+.003*wave-.058*root
      return [x,1.46-.329*t,z,.911+.083*(2*f-1)*side,.017+.976*t,.93+.12*cos(a)]
    })
  }
  // Double MH Braid shares the same atlas, material and draw call.
  if(!old&&plaits){
    const offset=xyz.length/3,{position,uv:map}=plaits.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const drop=T.MathUtils.smoothstep(1.46-y,0,.34)
      xyz.push(x-.009*drop,y+.011*Math.sign(x)*drop,z+.004*Math.sin(y*31)*drop)
      uv.push(map.getX(i),1-map.getY(i))
      const shade=.88+.22*T.MathUtils.smoothstep(z,.194,.243)+.07*Math.sin(147*y+x*52)
      rgb.push(shade,shade*.99,shade*.96)
    }
    const index=plaits.index!
    for(let i=0;i<index.count;i++)indices.push(offset+index.getX(i))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  if(old){
    // Match the cheek lighting at the roots, then let each curl take
    // over. Otherwise a change in surface normal outlines the face.
    const {normal,position}=g.attributes
    const n=new T.Vector3(),cheek=new T.Vector3()
    for(let i=0;i<normal.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const blend=T.MathUtils.smoothstep(y,1.53,1.586)*T.MathUtils.smoothstep(z,.06,.113)
      if(!blend)continue
      cheek.set(x*1.36,(y-1.642)*.62,z-.033).normalize()
      n.fromBufferAttribute(normal,i)
      n.lerp(cheek.multiplyScalar(n.dot(cheek)<0?-1:1),blend).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
    }
  }
  return g
}
