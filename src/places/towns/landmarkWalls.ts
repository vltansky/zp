import type {Batches,Vertex} from '../../masonry.ts'
import type {BuildingHooks,Place} from '../place.ts'

// Landmark renderers draw flat colour. Their wall planes move here, after
// drawing, to the scanned render, brick and stone that every other house wears.
// Trim, columns, curved roofs, glazing and metal keep the flat batch.
type Plain=Batches['plain']
export type Finish='stucco'|'brick'|'basement'
/** Metres of wall per texture repeat. */
const repeat:Record<Finish,number>={stucco:3,brick:2.5,basement:3}
const smallest=.8

/** The masonry of a linear wall colour, or undefined for glass, gilding and ironwork. */
export function finish(r:number,g:number,b:number):Finish|undefined{
  const high=Math.max(r,g,b),low=Math.min(r,g,b),light=.2126*r+.7152*g+.0722*b,chroma=(high-low)/(high||1)
  if(b>r*1.08||light<.045)return
  if(r>g*1.9&&g>=b*.8)return light<.4?'brick':'stucco'
  // Painted iron is green, gilding is a strong yellow in the shade of brass.
  if(g>r*1.04||chroma>.86)return
  return chroma<.3&&light<.2?'basement':'stucco'
}

/** Area and outward direction of a planar quad, or undefined unless it stands upright. A battered wall may lean. */
function upright(p:number[],n:number){
  const at=(k:number)=>[p[(n+k)*3],p[(n+k)*3+1],p[(n+k)*3+2]],[a,b,c,d]=[at(0),at(1),at(2),at(3)]
  const e=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],f=[d[0]-b[0],d[1]-b[1],d[2]-b[2]]
  const x=e[1]*f[2]-e[2]*f[1],y=e[2]*f[0]-e[0]*f[2],z=e[0]*f[1]-e[1]*f[0],size=Math.hypot(x,y,z)
  if(size<2*smallest||Math.abs(y)>.25*size)return
  const flat=Math.hypot(x,z)
  return {u:z/flat,v:-x/flat}
}

/** Move the wall planes drawn since the given marks, then close the gaps they leave. */
function clad(b:Batches,plain:Plain,vertexMark:number,indexMark:number){
  const p=plain.positions.slice(vertexMark*3),c=plain.colors.slice(vertexMark*3),t=plain.uvs.slice(vertexMark*2)
  const index=plain.indices.slice(indexMark).map(i=>i-vertexMark)
  const kept:number[]=[]
  for(let i=0;i<index.length;i+=6){
    const n=index[i],quad=i+6<=index.length&&[1,2,0,2,3].every((k,j)=>index[i+1+j]===n+k)
    const wall=quad?upright(p,n):undefined,to=wall&&finish(c[n*3],c[n*3+1],c[n*3+2])
    if(!wall||!to){kept.push(...index.slice(i,i+6));continue}
    const into=b[to],first=into.positions.length/3
    for(let k=n;k<n+4;k++){
      const [x,y,z]=[p[k*3],p[k*3+1],p[k*3+2]] satisfies Vertex
      into.positions.push(x,y,z)
      into.colors.push(c[k*3],c[k*3+1],c[k*3+2])
      into.uvs.push((x*wall.u+z*wall.v)/repeat[to],y/repeat[to])
    }
    into.indices.push(first,first+1,first+2,first,first+2,first+3)
  }
  plain.positions.length=plain.colors.length=vertexMark*3
  plain.uvs.length=vertexMark*2
  plain.indices.length=indexMark
  const moved=new Map<number,number>()
  for(const i of kept){
    let to=moved.get(i)
    if(to===undefined){
      moved.set(i,to=plain.positions.length/3)
      plain.positions.push(p[i*3],p[i*3+1],p[i*3+2])
      plain.colors.push(c[i*3],c[i*3+1],c[i*3+2])
      plain.uvs.push(t[i*2],t[i*2+1])
    }
    plain.indices.push(to)
  }
}

function dressed<C extends {b:Batches}>(draw:((c:C)=>boolean)|undefined){
  return draw&&((c:C)=>{
    const {plain}=c.b,vertices=plain.positions.length/3,indices=plain.indices.length
    const drawn=draw(c)
    if(drawn)clad(c.b,plain,vertices,indices)
    return drawn
  })
}

export const withMasonry=(place:Place):Place=>({...place,buildings:Array.from(place.buildings,([id,hooks]):readonly [number,BuildingHooks]=>
  [id,{...hooks,replace:dressed(hooks.replace),shell:dressed(hooks.shell),facade:dressed(hooks.facade)}])})
