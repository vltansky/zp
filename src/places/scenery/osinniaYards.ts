import type {City,Item,Point} from '../../types.ts'
import type {MapDetail} from '../../mapDetail.ts'

// The street views establish the finish, which the game applies to the whole house.
// July 2015 panorama and map ids in qa/seen/osinnia.json.
// Colours are estimates in daylight. Keep the compact roof and entrance generator.
const finishes=new Map<number,[string,string]>([
  [355121014,['brick','#ad795e']],[355120979,['brick','#b37d63']],
  [355121081,['brick','#b9856c']],[355121057,['brick','#bc8768']],
  [355121100,['render','#b2aea2']],[355120967,['render','#aaa294']],
  [355120994,['brick','#d0b98e']],
])

type Finish='concrete'|'stone'|'chain_link'|'wood'|'teal'|'blue'|'grey'|'wine'|'green'
type Frontage={
  way:number
  spans:[fromX:number,toX:number,offset:number,finish:Finish,height:number][]
  trees:[x:number,offset:number,height:number][]
}
// X along each OSM line, signed Z offset (south positive), metres.
// Only visible runs, leaving gaps at gates and uncertain sections. Stem positions
// and heights are estimates from the crowns, excluding those already in the survey.
const frontages:Frontage[]=[
  {way:131995793, // Осіння
    spans:[
      [3486,3495,-5.7,'wood',1.12],[3487,3493,5.6,'chain_link',1.45],
      [3508,3516,5.6,'green',1.65],[3547,3562,4.7,'concrete',1.55],
      [3562,3572,-4,'concrete',1.45],[3568,3586,4.6,'concrete',1.55],
      [3596,3601,-4,'wood',1.1],[3636,3644,3.8,'stone',1.6],
      [3648,3661,3.55,'grey',1.63],[3675,3686,3.55,'chain_link',1.15],
      [3704,3707,-3.45,'concrete',1.55],[3702,3717,4.4,'chain_link',1.15],
      [3787,3799,4.65,'wine',1.65],[3809,3825,-4.1,'concrete',1.6],
      [3821,3831,4.6,'concrete',1.7]],
    trees:[
      [3491,8.8,5],[3559,8.2,5.7],[3576,7.5,5],[3588,7.4,4.6],
      [3606,6.9,6.2],[3648,7.5,4.9],[3668,-6.6,5.1],[3689,8.2,6],
      [3721,-7.4,4.4],[3799,8.4,6.7],[3811,-8.6,5.5],[3804,9,8.5]]},
  {way:131995788, // Суха
    spans:[
      [3488,3504,5.6,'blue',1.1],[3508,3522,6,'concrete',1.65],
      [3498,3504,-5,'concrete',1.5],[3697,3711,7.8,'teal',1.25],
      [3725,3734,-6,'concrete',1.1],[3825,3839,7.7,'wine',1.8],
      [3840,3848,-7.2,'green',1.35]],
    trees:[
      [3503,8.3,6.2],[3613,7,8.3],[3630,4.2,6.7],[3703,5.6,8.9],
      [3714,-6.1,5.3],[3826,5.7,7.6],[3833,5.4,7.9],
      [3839,5.5,6.8]]},
  {way:131995794, // Симфонічна
    spans:[
      [3451,3458,-6.5,'wood',1.15],[3453,3464,5.8,'wood',1.18],
      [3470,3480,-5.7,'concrete',1.6],[3580,3590,4.8,'concrete',1.48],
      [3599,3615,-6.9,'teal',1.13],[3607,3618,5.8,'stone',1.75],
      [3624,3633,-6.2,'wood',1.26],[3638,3648,-6,'concrete',1.38],
      [3715,3729,6.6,'wine',1.75],[3721,3733,-6,'concrete',1.68],
      [3765,3775,6.5,'chain_link',1.2],[3778,3798,-6.2,'wine',1.8]],
    trees:[
      [3453,9,5],[3472,10,7.9],[3580,8.1,5.2],[3593,5.1,7.3],
      [3608,-4.5,4.6],[3618,4,7],[3621,-7.6,4.9],
      [3716,4.2,7.4],[3734,7,6.4],[3758,6.2,6.4],[3770,-7.4,4.3]]},
  {way:170517336, // Зимова. The concrete spans step down towards Симфонічна.
    spans:[
      [3431,3441,-7.3,'concrete',1.65],[3426,3449,6.6,'concrete',1.8],
      [3454,3462,6.8,'wine',1.55],[3467,3472,-6.8,'wood',1],
      [3464,3472,6.6,'wine',1.55]],
    trees:[[3449,-8,5.3],[3473,-9.6,4.2]]},
]

export function withOsinniaYards(city:City):City{
  const fences:MapDetail[]=[],items:Item[]=[],nodes:[number,number,string,number,number][]=[]
  for(const {way,spans,trees} of frontages){
    const road=city.roads.find(r=>r.id===way)
    if(!road)continue
    const line=road.p
    const at=(x:number,offset:number):Point|undefined=>{
      for(let i=1;i<line.length;i++){
        const [a,b]=line[i-1],[u,v]=line[i]
        if(x>=Math.min(a,u)&&x<=Math.max(a,u)&&u!==a)
          return [x,Math.round((b+(v-b)*(x-a)/(u-a)+offset)*10)/10]
      }
    }
    for(const [a,b,d,material,height] of spans){
      const fenceType=material==='teal'||material==='blue'?'wood':
        material==='grey'||material==='wine'||material==='green'?'corrugated':material
      const start=at(a,d),end=at(b,d)
      if(start&&end)fences.push({id:'osinnia/'+way+'/'+a,kind:'fence',estimated:true,fenceType,material,height,p:[start,end]})
    }
    for(const [x,d,h] of trees){
      const p=at(x,d)
      if(!p)continue
      items.push({type:'tree',p})
      nodes.push([...p,'unknown',Math.round(x*917+p[1]*311),h])
    }
  }
  if(!fences.length)return city
  return {...city,buildings:city.buildings.map(b=>{
    const finish=finishes.get(b.id)
    return finish&&b.type==='detached'?{...b,material:finish[0],colour:finish[1]}:b
  }),details:[...city.details??[],...fences],items:[...city.items,...items],
    trees:city.trees&&{...city.trees,nodes:[...city.trees.nodes,...nodes]}}
}
