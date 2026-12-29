import type {Wall} from './wallShade.ts'

type Layers={data:Uint8Array;weather:Uint8Array}
type Entry=Layers&{inputs:Float64Array;bytes:number}

// A district can deliver revised geometry after a page was packed. Compare
// every raster input, including ageWall's finish and seed. Vertex indices and
// UVs belong to the fresh mesh and deliberately never enter the cache.
function signature(walls:Wall[]){
  let count=0
  for(const w of walls)count+=15+5*w.ledges.length
  const values=new Float64Array(count)
  let n=0
  for(const w of walls){
    values.set([w.x,w.y,w.w,w.h,w.scale,w.length,w.bottom,w.top,w.base,w.end,
      +w.left,+w.right,w.wear?.seed??0,!w.wear?0:w.wear.finish==='brick'?1:w.wear.finish==='panel'?2:3,
      w.ledges.length],n)
    n+=15
    for(const ledge of w.ledges){values.set(ledge,n);n+=5}
  }
  return values
}

export class WallCache{
  private entries=new Map<string,Entry>()
  private limit:number
  bytes=0
  hits=0
  constructor(limit:number){this.limit=limit}
  layers(walls:Wall[],width:number,height:number,bake:()=>Layers):Layers{
    const pixels=2*width*height
    if(pixels>this.limit)return bake()
    const inputs=signature(walls)
    const bytes=pixels+inputs.byteLength
    if(bytes>this.limit)return bake()
    const key=[width,height,inputs.length,walls[0].length,walls[0].bottom].join(',')
    const old=this.entries.get(key)
    if(old){
      this.entries.delete(key)
      if(inputs.every((v,i)=>v===old.inputs[i])){
        this.entries.set(key,old)
        this.hits++
        return old
      }
      this.bytes-=old.bytes
    }
    // Refresh hits at the tail. Cap both typed buffers and bookkeeping,
    // including small outbuildings whose textures cost very few bytes.
    while(this.entries.size>=128||this.bytes+bytes>this.limit){
      const [first,entry]=this.entries.entries().next().value!
      this.entries.delete(first)
      this.bytes-=entry.bytes
    }
    const result=bake()
    this.entries.set(key,{...result,inputs,bytes})
    this.bytes+=bytes
    return result
  }
}
