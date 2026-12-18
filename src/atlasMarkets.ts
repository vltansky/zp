import {bazaars} from './bazaarGrounds.ts'
import type {Point} from './types.ts'

// These rows share their parent market's name on Atlas. The scene still
// gives each row its own stalls, approach and signs.
const subdivisions=new Set(['tvarynnyi','second'])
const anchors=new Map<string,Point>([
  ['maly',[4045,2838]],['tsentralnyi',[5880.42,4301.02]]
])

export function atlasMarkets(){
  return bazaars.filter(b=>!subdivisions.has(b.id)).map(({id,osm,name,ground})=>{
    // Keep the label on the grounds, independently of the estimated entrance.
    // The unweighted centre of the concave Small Market falls outside its ring.
    const p=anchors.get(id)??ground.reduce<Point>((sum,[x,z])=>[sum[0]+x/ground.length,sum[1]+z/ground.length],[0,0])
    const label=id==='sotsmisto'?'Ринок Соцміста':id==='rechovyi'?'Речовий ринок «Анголенка»':name
    return [osm,p,label] as const
  })
}
