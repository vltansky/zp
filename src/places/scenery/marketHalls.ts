import type {City} from '../../types.ts'

// Heights in metres are estimates to the eaves. Where the street only
// establishes retail use, leave the existing height estimate alone.
export const marketHalls=new Map<number,readonly [levels?:number,height?:number]>([
  [353742112,[3]],[353742189,[3,10.4]],[353744468,[1,6.6]],
  [353744482,[1,6.4]],[353744524,[1,4.3]],[418518345,[1,4.3]],
  [431096610,[2,7.4]],[431096716,[2,6.8]],[431096690,[]],
  [311086441,[]],[113812701,[2,7.8]],
  [513552273,[]],[513552274,[]],[513552275,[1,3.8]],
  [513552276,[]],[513552277,[]],[513552278,[]],[513552279,[]],
  [513552280,[1,3.6]],[513552281,[1,3.6]],[513552282,[]],[513552283,[]],
  [513552284,[]],[513552285,[]],[513552286,[]],[513552287,[]],
  [513552288,[]],[513552289,[]]
])

export function withMarketHalls(city:City):City{
  return {...city,buildings:city.buildings.map(b=>{
    const plan=marketHalls.get(b.id)
    if(!plan)return b
    const [levels=b.levels,height=b.height]=plan
    return {...b,type:b.id===353744524?'office':'retail',levels,height,roof:b.id===353744524?'gabled':'flat'}
  })}
}
