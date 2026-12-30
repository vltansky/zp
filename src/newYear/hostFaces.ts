import * as T from 'three'

// The two portraits are a single original 1774 × 887 frontal sheet, reduced
// for upload. Keep the landmarks in source pixels, geometry in metres.
export function portrait(old:boolean){
  const center=old?466:1342,eye=old?336:374,height=old?1.658:1.645
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[]
  const rows=48,cols=64
  for(let i=0;i<=rows;i++){
    const t=i/rows,y=height+.077-t*(old?.206:.194)
    const v=eye+(height-y)*4000
    const jaw=T.MathUtils.smoothstep(t,.685,1)
    const width=(old?.089:.079)*(1-(old?.17:.49)*jaw)
    for(let j=0;j<=cols;j++){
      const a=(j/cols-.5)*Math.PI*2,c=Math.cos(a),x=width*Math.sin(a)
      const bump=(dx:number,dy:number,w:number,h:number)=>
        Math.exp(-(((Math.abs(x)-dx)/w)**2+((height-y-dy)/h)**2))
      const nose=.014*bump(0,.019,.011,.029)+.021*bump(0,.036,.015,.012)
      const cheek=.01*bump(.041,.024,.026,.021)
      const brow=.006*bump(.031,-.019,.028,.01)-.006*bump(.032,0,.02,.011)
      const mouth=.009*bump(0,.064,.032,.015)+.009*bump(0,.091,.028,.016)
      const chin=T.MathUtils.smoothstep(t,.887,1)
      const z=.034+.012*jaw+(c>0?.111-.017*jaw-(old?0:.049)*chin:.107-.048*jaw)*c
        +Math.max(0,c)*(nose+cheek+brow+mouth)
      xyz.push(x,y,z)
      // Wrap hair around the temples, keeping the far side inside its panel.
      const side=old?338:306
      const u=c>0?x*4000:side+24*c
      const hairV=old?95:66
      uv.push((center+u)/1774,1-(c>0?v:hairV+55*Math.sin(a*5)+t*31)/887)
      const k=i*(cols+1)+j
      if(i&&j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
