import * as T from 'three'
import type {Cell,World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {concreteMaps} from './tramStreet.ts'
import {landingID,landingApron,apronHeight,deckAngle,pierY,type Pier} from './quayPlan.ts'
import {landing} from './landing.ts'

const concrete=new T.MeshStandardMaterial({...concreteMaps,side:T.DoubleSide,roughness:.89,vertexColors:true,
  normalScale:new T.Vector2(.43,.43)})
// Keep paving joints in real metres. The same scan covers both the fascia
// and the slabs, but the grid belongs only on horizontal walking surfaces.
concrete.customProgramCacheKey=()=>'dock-concrete'
concrete.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 slab;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    slab=uv*3.65;`)
  s.fragmentShader='varying vec2 slab;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 uvTile=slab/.57;
    float luma=dot(diffuseColor.rgb,vec3(.27,.6,.13));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(luma)*vec3(.97,.99,1.),.79);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.177,.168,.151),.33);
    vec2 dist=abs(fract(uvTile+.5)-.5)/max(fwidth(uvTile),vec2(.017));
    float groove=1.-smoothstep(.0,1.16,min(dist.x,dist.y));
    float variation=fract(sin(dot(floor(uvTile),vec2(1.3,5.71)))*127.61);
    float nearby=1.-smoothstep(.23,1.23,length(fwidth(uvTile)));
    diffuseColor.rgb*=mix(1.,(.86+variation*.28)*(1.-.68*groove),nearby);`)
}

const mid=(a:Point,b:Point):Point=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5]
const span=(a:Point,b:Point)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const along=(a:Point,b:Point,t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]

export function docks(w:World,c:Cell,batch:Batch,lod:number,lamps:T.Vector3[]){
  if(!c.decks)return
  const points:number[]=[],colors:number[]=[],uv:number[]=[]
  for(const pier of c.decks)draw(pier)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,concrete)
  mesh.name='pier-decks'
  mesh.receiveShadow=lod<2
  mesh.castShadow=lod===0
  batch.group.add(mesh)

  function draw(d:Pier){
    const hero=d.id===landingID,p=d.p
    const y=(a:Point)=>pierY(d,w.height(...a))
    const angle=hero?deckAngle:Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0])
    const u=Math.cos(angle),v=Math.sin(angle)
    const tint=d.line?new T.Color(1.06,.85,.65):new T.Color(1.03,1.09,1.13)
    function vertex(a:Point,h:number,side?:number){
      const x=a[0]-p[0][0],z=a[1]-p[0][1]
      points.push(a[0],h,a[1])
      uv.push((side??(x*u+z*v))/3.65,(side===undefined?(z*u-x*v):h)/3.65)
      const f=side===undefined?1:.64
      colors.push(tint.r*f,tint.g*f,tint.b*f)
    }
    // Subdivide long triangles so the deck follows the same grade as the
    // walkable surface, including narrow, curved pontoons on steep banks.
    function triangle(a:Point,b:Point,c:Point):void{
      const ab=span(a,b),bc=span(b,c),ca=span(c,a)
      if(!hero&&Math.max(ab,bc,ca)>5){
        if(bc>ab&&bc>=ca)return triangle(b,c,a)
        if(ca>ab)return triangle(c,a,b)
        const m=mid(a,b)
        triangle(a,m,c);triangle(m,b,c)
      }else{vertex(a,y(a));vertex(c,y(c));vertex(b,y(b))}
    }
    const faces=T.ShapeUtils.triangulateShape(p.map(([x,z])=>new T.Vector2(x,z)),[])
    for(const [i,j,k] of faces)triangle(p[i],p[j],p[k])
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],length=span(a,b)
      const n=Math.ceil(length/4.8)
      for(let k=0;k<n;k++){
        const l=along(a,b,k/n),r=along(a,b,(k+1)/n)
        const s=length*k/n,t=length*(k+1)/n,h=y(l),j=y(r)
        const drop=hero?.34:d.line?.24:.57
        vertex(l,h,s);vertex(r,j,t);vertex(l,h-drop,s)
        vertex(r,j,t);vertex(r,j-drop,t);vertex(l,h-drop,s)
        if(hero||lod===2||length<2.5)continue
        const kx=mid(l,r),rot=-Math.atan2(b[1]-a[1],b[0]-a[0])
        batch.block(kx[0],(h+j)*.5-.07,kx[1],span(l,r),.15,.088,0x554d43,rot)
        if(lod===0){
          batch.block(l[0],h-.43,l[1],.16,1.24,.16,0x534b41,rot)
          batch.block(l[0],h+.16,l[1],.19,.052,.19,0x343736,rot)
        }
      }
    }
    if(hero){
      const [a,b,c,e]=landingApron
      for(const v of [a,b,c,c,e,a])vertex(v,apronHeight(...v))
      for(const [l,r] of [[b,c],[c,e],[e,a]]){
        const t=span(l,r),h=apronHeight(...l),j=apronHeight(...r)
        vertex(l,h,0);vertex(r,j,t);vertex(l,h-2.4,0)
        vertex(r,j,t);vertex(r,j-2.4,t);vertex(l,h-2.4,0)
      }
      landing(batch,d,lod,lamps)
    }
  }
}
