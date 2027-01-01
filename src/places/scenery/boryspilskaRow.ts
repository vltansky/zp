import type {Area,Building,City,Point} from '../../types.ts'

export const prostor=346370533,pawn=346370683,counter=346370779
export const end=-counter,middle=-pawn,east=-prostor

// The roof extends from the turn off Dobrobutna to the pawnshop.
// The outlines only record tenants. Keep the counter on its own plot
// in the continuous row and use both edges of the mapped end shops.
export function withBoryspilskaRow(city:City):City{
  const anchor=city.buildings.find(b=>b.id===prostor)
  if(!anchor||anchor.levels||anchor.p[0][0]!==-4590.9||anchor.p.length!==4)return city
  const [a,b,,c]=anchor.p,[x,z]=a,len=Math.hypot(c[0]-x,c[1]-z),u=(c[0]-x)/len,v=(c[1]-z)/len
  const at=(s:number,d:number):Point=>[x+s*u-d*v,z+s*v+d*u]
  const block=(id:number,start:number,finish:number,height:number):Building=>({
    id,type:'retail',levels:1,height,roof:'flat',
    p:[at(start,0),at(start,-7.9),finish===0?b:at(finish,-7.9),finish===0?a:at(finish,0)]
  })
  const buildings=city.buildings.map((h):Building=>{
    if(h.id===counter)return {...h,...block(counter,-37,-33,3.2)}
    if(h.id===prostor||h.id===pawn)return {...h,type:'retail',levels:1,height:h.id===pawn?3.07:3.29,roof:'flat'}
    return h
  })
  buildings.push(block(end,-42,-37,3.35),block(middle,-33,-20,2.96),block(east,-20,0,3.39))
  const apron:Area={id:-1321608027,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[at(-44,-8),at(-42,-8),at(-42,0),at(11.8,0),at(13.2,0),at(13.2,6.8),at(-44,7.2)]}
  return {...city,buildings,areas:[...city.areas,apron]}
}
