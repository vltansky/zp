import type {DeckProfile,FootFlight} from '../../roadOverpasses.ts'
import type {Point,Road,Elevation} from '../../types.ts'

// Both mapped spans cross trolley wires. The longer way includes the
// approaches up to the residential streets, the shorter stops at the banks.
// Distances from the mapped ends to the two landings, in metres.
export function kosmichnaDeck(br:Road,ends:[number,number],total:number,height:Elevation):DeckProfile|undefined{
  if(br.p.length!==2)return
  const inset:[number,number]|undefined=br.id===214173266?[0,0]:br.id===214173262?[19,13]:undefined
  if(!inset)return
  const [a,b]=br.p,dx=(b[0]-a[0])/total,dz=(b[1]-a[1])/total
  const at=(s:number):Point=>[a[0]+dx*s,a[1]+dz*s]
  const top=Math.max(height(...at(inset[0])),height(...at(total-inset[1])),height(...at(total/2)))+7.6
  const flights:FootFlight[]=inset.map((offset,end)=>{
    const length=offset||14,run=length-1.75,sign=end?-1:1
    const toe=at((end?total:0)+sign*(offset-length))
    const base=height(...toe),rise=top+.17-base
    return {toe,u:sign*dx,v:sign*dz,run,width:2.6,base,rise,count:Math.ceil(rise/.18)}
  })
  ends[0]=ends[1]=top
  return {ends:[...ends],total,crests:[],stairs:{end:0,inline:true,inset,flights}}
}
