import type {packBuildings} from './buildingBuffers.ts'
import {occupied} from './distantWindows.ts'

// A block joins two by two streamed cells. One ground draw and one building
// draw then cover 256 metres of the overhead map.
export const span=2
export const cellSide=33
export const cellVertices=cellSide*cellSide
// Quantisation shared by the packer and the vertex shader.
export const positionScale=64
export const windowScale:readonly [number,number,number,number]=[128,128,8192,1]
// Quads below this area only shimmer from the lowest map altitude.
const smallest=.09
// Quads below this area disappear first when the camera climbs.
const minor=1.6

export type MapBuildings={
  position:Int16Array;normal:Int8Array;color:Uint8Array;windows:Int16Array
  index:Uint16Array|Uint32Array
  // Indices of the large quads, stored first.
  major:number
  bounds:[number,number,number,number,number,number]
}
type Face=readonly [first:number,corners:number]
type Packed=Pick<ReturnType<typeof packBuildings>,'parts'>

// Mean of each shared wall texture. The map has no room for the atlases,
// and their grain is far below one pixel at these distances.
const tone:Partial<Record<Packed['parts'][number]['material'],number>>={
  plain:1,stucco:1,brick:1,paint:1,basement:1,timber:1,steel:1,glass:1,sign:.6
}
// Finish codes in the colour alpha. Glass keeps its lit rooms at night.
const finish={wall:0,glass:128,lit:255} as const

// Panes address a four by four atlas drawn from the top left.
const glassCell=(u:number,v:number)=>Math.floor(u*4)+4*(3-Math.floor(v*4))
// The same atlas as linear light: the gradient of each cell in masonry.ts,
// thinned by its frame, as one colour above and one below.
type Tone=readonly [number,number,number]
const linear=(hex:number)=>[hex>>16,hex>>8&255,hex&255].map(v=>Math.pow(v/255,2.2)) as unknown as Tone
const blend=(a:Tone,b:Tone,t:number)=>a.map((v,k)=>v+(b[k]-v)*t) as unknown as Tone
const panes:readonly (readonly [Tone,Tone])[]=Array.from({length:16},(_,i)=>{
  if(i>11){const flat=linear([0x415d5b,0x5b4035,0x6d777b,0x2b4767][i-12]);return [flat,flat]}
  const frame=linear([0xeee9db,0xe6e0d8,0xbab4a5,0xb9b1a2,0x918678,0xdbd8cd][i%6])
  const sky=linear([0x86adc4,0x84949c,0x4d7088,0xbac8d4,0x5d7789,0xb8b7ae][i%6])
  const middle=linear([0x668294,0x4e6571,0x3f5868,0x778696][i%4]),floor=linear([0x303b37,0x1d2e31,0x4b4743][i%3])
  // The lintel shades the upper edge of the opening.
  return [blend(blend(sky,middle,.35).map(v=>v*.72) as unknown as Tone,frame,.1),blend(blend(middle,floor,.65),frame,.1)]
})

// Merge the distant buildings of the block into one quantised mesh. Walls come
// as quads, polygon roofs as loose triangles. Each face moves as one unit.
export function packMapBuildings(cells:readonly (Packed|undefined)[],originX:number,originY:number,originZ:number):MapBuildings|undefined{
  let vertices=0
  for(const cell of cells)for(const part of cell?.parts??[])if(tone[part.material])vertices+=part.index.length
  if(!vertices)return
  const position=new Int16Array(vertices*4),normal=new Int8Array(vertices*4)
  const color=new Uint8Array(vertices*4),windows=new Int16Array(vertices*4)
  const large:Face[]=[],small:Face[]=[]
  const bounds:MapBuildings['bounds']=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  let used=0
  for(const [cellIndex,cell] of cells.entries())for(const part of cell?.parts??[]){
    const level=tone[part.material]
    if(!level)continue
    const of=new Map(part.attributes.map(([name,array])=>[name,array]))
    const p=of.get('position')!,n=of.get('normal')!,c=of.get('color')!,uv=of.get('uv')!,grid=of.get('windows')
    const glass=part.material==='glass'
    const {index}=part
    for(let q=0,step=3;q<index.length;q+=step){
      const quad=q+5<index.length&&index[q]===index[q+3]&&index[q+2]===index[q+4]
      step=quad?6:3
      const corners=quad?[index[q],index[q+1],index[q+2],index[q+5]]:[index[q],index[q+1],index[q+2]]
      const a=corners[0],b=corners[1],d=corners.at(-1)!
      const ux=p[b*3]-p[a*3],uy=p[b*3+1]-p[a*3+1],uz=p[b*3+2]-p[a*3+2]
      const vx=p[d*3]-p[a*3],vy=p[d*3+1]-p[a*3+1],vz=p[d*3+2]-p[a*3+2]
      const area=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/(quad?1:2)
      if(!(area>=smallest))continue
      let code:number=finish.wall,pane:readonly [Tone,Tone]|undefined,middle=0
      if(glass){
        const cx=(uv[corners[0]*2]+uv[corners[2]*2])/2,cy=(uv[corners[0]*2+1]+uv[corners[2]*2+1])/2
        const atlas=glassCell(cx,cy)
        code=occupied.has(atlas)?finish.lit:finish.glass
        pane=panes[atlas];middle=cy
      }
      const first=used
      for(const v of corners){
        const x=p[v*3],y=p[v*3+1],z=p[v*3+2],o=used*4
        position[o]=Math.round((x-originX)*positionScale)
        position[o+1]=Math.round((y-originY)*positionScale)
        position[o+2]=Math.round((z-originZ)*positionScale)
        position[o+3]=cellIndex
        if(x<bounds[0])bounds[0]=x
        if(y<bounds[1])bounds[1]=y
        if(z<bounds[2])bounds[2]=z
        if(x>bounds[3])bounds[3]=x
        if(y>bounds[4])bounds[4]=y
        if(z>bounds[5])bounds[5]=z
        const shade=pane?.[uv[v*2+1]>middle?0:1]
        for(let k=0;k<3;k++){
          normal[o+k]=Math.round(n[v*3+k]*127)
          // Square root spacing keeps dark roofs smooth in eight bits.
          color[o+k]=Math.round(255*Math.sqrt(Math.min(1,Math.max(0,c[v*3+k]*level*(shade?.[k]??1)))))
          if(grid)windows[o+k]=Math.round(grid[v*4+k]*windowScale[k])
        }
        color[o+3]=code
        if(grid)windows[o+3]=grid[v*4+3]
        used++
      }
      ;(area>=minor||grid?large:small).push([first,corners.length])
    }
  }
  if(!used)return
  const length=(faces:Face[])=>faces.reduce((sum,[,corners])=>sum+(corners-2)*3,0)
  const major=length(large),total=major+length(small)
  const index=used>65535?new Uint32Array(total):new Uint16Array(total)
  let at=0
  for(const faces of [large,small])for(const [v,corners] of faces)for(let k=2;k<corners;k++){
    index[at++]=v;index[at++]=v+k-1;index[at++]=v+k
  }
  return {position:position.slice(0,used*4),normal:normal.slice(0,used*4),color:color.slice(0,used*4),
    windows:windows.slice(0,used*4),index,major,bounds}
}

export type MapGround={height:Float32Array;slope:Int8Array;low:number;high:number}
type Grid={attributes:Record<string,{array:ArrayLike<number>}>}
// Four street grids share one draw. Positions follow from the vertex number,
// so only the height, normal and lamp light are stored.
export function packMapGround(grids:readonly (Grid|undefined)[]):MapGround{
  const height=new Float32Array(cellVertices*grids.length),slope=new Int8Array(cellVertices*grids.length*4)
  let low=Infinity,high=-Infinity
  for(const [cell,grid] of grids.entries()){
    if(!grid)continue
    const p=grid.attributes.position.array,n=grid.attributes.normal.array,pool=grid.attributes.pool.array
    for(let v=0;v<cellVertices;v++){
      const o=cell*cellVertices+v,y=height[o]=p[v*3+1]
      if(y<low)low=y
      if(y>high)high=y
      for(let k=0;k<3;k++)slope[o*4+k]=Math.round(n[v*3+k]*127)
      slope[o*4+3]=Math.round(Math.min(1,pool[v])*127)
    }
  }
  if(low>high)low=high=0
  return {height,slope,low,high}
}
