import * as T from 'three'

// Both portraits share a 1774 × 887 source. Measurements are relative to
// the eye line, so the expression stays registered as the skull turns away.
export function portrait(old:boolean){
  const center=old?466:1342,eye=old?336:374,height=old?1.658:1.645
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[],rgb:number[]=[]
  const {sin,cos,PI,abs}=Math,{smoothstep}=T.MathUtils
  const rows=52,cols=80
  const vertex=(x:number,y:number,z:number,u:number,v:number,shade:number)=>{
    xyz.push(x,y,z)
    uv.push((center+u)/1774,1-v/887)
    rgb.push(shade,shade,shade)
  }
  const quad=(i:number,j:number,n:number)=>{
    const k=xyz.length/3-1
    if(i&&j)indices.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
  for(let i=0;i<=rows;i++){
    const t=i/rows,dy=t*(old?.206:.194)-.077
    const jaw=smoothstep(dy,.029,.114),chin=smoothstep(dy,.094,.119)
    const width=(old?.087:.078)*(1-(old?.22:.35)*jaw-.25*chin
      -.022*Math.cos((dy+.009)*66)-.08*smoothstep(-dy,.04,.08))
    for(let j=0;j<=cols;j++){
      const a=(j/cols-.5)*PI*2,c=cos(a),x=width*sin(a)
      // The underside of the jaw rises towards the ear and meets the neck.
      const y=height-dy+jaw*(1-Math.max(0,c))*.036
      const bump=(dx:number,h:number,w:number,d:number)=>
        Math.exp(-(((abs(x)-dx)/w)**2+((dy-h)/d)**2))
      const nose=.014*bump(0,.019,.012,.033)+.016*bump(0,.037,.015,.014)
        +.008*bump(.012,.04,.007,.008)
      const cheek=.01*bump(.041,.024,.024,.024)
      const brow=.006*bump(.031,-.016,.028,.01)-.007*bump(.032,0,.023,.013)
      const lips=.011*bump(0,.061,.028,.016)+.004*bump(.015,.067,.015,.006)
      const front=.111-.013*jaw-.059*chin-.009*smoothstep(-dy,.026,.076)
      const z=.034+.009*jaw+(c>0?front:.106-.045*jaw)*c
        +Math.max(0,c)*(nose+cheek+brow+lips+.009*bump(0,.091,.026,.016))
      // Keep the portrait on the front. Tuck the UV transition under the
      // hair instead of projecting the ear across the back of the skull.
      const wrap=smoothstep(abs(a),1.16,1.52)
      const u=T.MathUtils.lerp(x*4000,old?216:185,wrap)
      const v=T.MathUtils.lerp(eye+dy*4000,eye+92,wrap)
      const brim=smoothstep(dy,-.063,-.027)
      const side=smoothstep(abs(a),.72,1.34)
      vertex(x,y,z,u,v,(.52+.48*brim)*(1-.26*side)*(1-.38*chin))
      quad(i,j,cols)
    }
  }
  // A recessed neck overlaps the jaw and runs inside the scarf. Sample a
  // small patch of forehead in shadow, away from the lips and beard.
  for(let i=0;i<=6;i++)for(let j=0;j<=32;j++){
    const t=i/6,a=j*PI/16,r=(old?.066:.051)+.012*t
    vertex(r*sin(a),height-.064-.126*t,.026+r*cos(a),
      22*sin(a),eye-169+33*t,(.34+.16*cos(a))*(.6+.4*smoothstep(t,.22,.56)))
    quad(i,j,32)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
