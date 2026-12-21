import type {City,Point} from '../../types.ts'
import type {MapDetail,PlayUnit} from '../../mapDetail.ts'

// Inferred from the street views in #117–119, #123–124. Only synthetic
// infill is thinned. The surveyed avenue canopy remains authoritative.
export function aprilSpacing([x,z]:Point){
  return Math.hypot(x-104,z+464)<56?12:5
}

function ground(id:string,x:number,z:number,w:number,d:number,play:PlayUnit[]):MapDetail{
  return {id,estimated:true,kind:'playground',play,
    p:[[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]}
}

export function rememberedYards(city:City){
  const additions:MapDetail[]=[]
  if(city.buildings.some(b=>b.id===91461846))additions.push({
    id:'krut/173-rail',kind:'fence',estimated:true,height:1.06,fenceType:'railing',
    p:[[27,-358],[37.5,-371.5]]
  })
  if(city.buildings.some(b=>b.id===118587614))additions.push(ground('krut/3-swings',79,-299,3,3,[
    {kind:'swing',x:79,z:-299,angle:-.935,length:3.6,width:2}
  ]))
  if(city.roads.some(r=>r.id===1158144125))additions.push(ground('labour/clearing',566,469,8,6,[
    {kind:'swing',x:562,z:466,angle:.17,length:3.6,width:2},
    {kind:'swing',x:568,z:467,angle:.17,length:3.6,width:2},
    {kind:'roundabout',x:562,z:472,angle:0,length:2.5,width:2.5},
    {kind:'sandpit',x:568,z:472,angle:.17,length:3,width:2.6}
  ]))
  if(city.campuses?.some(c=>c.id==='w1393982432'))additions.push(ground('labour/rocket',514,793,4,3,[
    {kind:'rocket',x:512,z:793,angle:0,length:1.2,width:1.2},
    {kind:'slide',x:514.1,z:793,angle:0,length:3.1,width:.65}
  ]))
  // Defer to a later surveyed replacement in the same clearing.
  const extra=additions.filter(a=>!city.details?.some(b=>a.id===b.id||a.kind===b.kind&&
    b.p.some(([x,z])=>a.kind==='playground'?x>=a.p[0][0]&&x<=a.p[2][0]&&z>=a.p[0][1]&&z<=a.p[2][1]:
      a.p.some(([u,v])=>Math.hypot(x-u,z-v)<2))))
  return extra.length?{...city,details:[...city.details??[],...extra]}:city
}
