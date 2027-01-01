import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City} from '../../types.ts'

export const hall=109373489,cafe=2394364488,name='Кафе «Фонтан»'

// The café pin and billiard hall share the same footprint. In 2020
// both records acquired a single successor name. Keep one signed shop.
export function withFontan(city:City):City{
  const i=city.buildings.findIndex(b=>b.id===hall)
  if(i<0)return city
  const b=city.buildings[i],p=b.p
  if(b.levels!=null||b.height!=null||p.length!==10||p[2][0]!==-5552.43)return city
  const buildings=city.buildings.slice()
  buildings[i]={...b,name,amenity:'cafe',type:'retail',levels:1,height:3.31,roof:'flat'}
  const items=city.items.map(item=>item.node===cafe?{...item,name}:item)
  // Leave the garden and the fountain in the corner between the approaches.
  // The edges away from the wall meet the footway on Yuvileinyi and its bend.
  const areas:Area[]=[
    {id:-hall,type:'pedestrian',surface:'asphalt',use:'forecourt',
      p:[[-5581.7,3837.8],p[1],p[2],[-5553.9,3824.6],[-5582.8,3829.1]]},
    {type:'pedestrian',surface:'asphalt',use:'forecourt',
      p:[[-5582,3836],[-5572,3835],p[8],[-5568,3864],[-5581,3865]]},
    {id:-cafe,type:'pedestrian',surface:'asphalt',use:'forecourt',
      p:[p[4],p[5],p[6],[-5533,3866],[-5533,3859],[-5525,3858],[-5527,3852],
        [-5533.4,3852],[-5536.5,3844.5]]}
  ]
  const rails:MapDetail[]=[
    {id:'fontan/corner',kind:'fence',fenceType:'metal_bars',height:.9,estimated:true,
      p:[[-5551,3826.6],[-5542,3825.8],[-5538.7,3828.6],[-5534.9,3836.5],[-5530.3,3846.2],[-5529.1,3850.6]]},
    {id:'fontan/east',kind:'fence',fenceType:'metal_bars',height:.9,estimated:true,
      p:[[-5527.4,3860],[-5526.1,3866.7],[-5524.8,3874.4]]}
  ]
  return {...city,buildings,items,areas:[...city.areas,...areas],details:[...city.details??[],...rails]}
}
