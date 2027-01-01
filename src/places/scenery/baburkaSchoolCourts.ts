import type {Building,Point} from '../../types.ts'

export const lyceum99=2664173,school32=10918594

// The two inner ways have not moved since December 2012. Join their
// corners through the narrow strips between courts and the outer wall.
// Two simple solids leave the same holes in roofs and collision geometry.
function splitLyceum99(byId:Map<number,Building>,revised:Map<Building,Building>){
  const school=byId.get(lyceum99)
  if(!school||school.type!=='school'||school.levels!==3||school.height||byId.has(-lyceum99))return
  const p=school.p
  if(p.length!==20||p[1][0]!==-5069.38||p[19][1]!==3265.16)return
  // w198366806 and w198366808, clockwise inner rings.
  const north:Point[]=[[-5062.96,3227.54],[-5047.25,3241.44],[-5031.45,3223.66],[-5047.16,3209.77]]
  const south:Point[]=[[-5063.68,3260.9],[-5059.46,3264.6],[-5053.68,3258.03],
    [-5034.83,3274.56],[-5025.92,3264.47],[-5048.99,3244.23]]
  // The old eaves were 10.8 m above the mean grade plus the parapet.
  // The split shifts mean terrain by +2 cm and -24 cm respectively.
  const party:[Point,Point]=[p[1],north[0]]
  revised.set(school,{...school,height:10.78,roof:'flat',party,
    p:[...p.slice(1),...south,...north.slice(1),north[0]]})
  return {id:-lyceum99,type:'school',levels:3,height:11.04,roof:'flat',party,
    p:[p[19],p[0],p[1],north[0],north[1],south[5],south[0]]} satisfies Building
}

// The court is visible in the August 2016 aerial archive. The later
// w785103743 fixes its corners. Keep the east entrance on the main block.
function splitSchool32(byId:Map<number,Building>,revised:Map<Building,Building>){
  const original=byId.get(school32),school=original&&revised.get(original)
  // Only after the duplicate outer way was merged, carrying its storey count.
  if(!original||!school||school.levels!==3||school.height||byId.has(-school32))return
  const p=school.p
  if(p.length!==22||p[2][0]!==-6210.12||p[21][1]!==2267.39)return
  const nw:Point=[-6197.91,2247.23],sw:Point=[-6197.77,2267.37]
  const se:Point=[-6179.42,2267.25],ne:Point=[-6179.56,2247.1]
  const party:[Point,Point]=[p[2],nw]
  // Compensate for the -4 cm and +80 cm shifts in mean terrain grade.
  revised.set(original,{...school,height:10.835,roof:'flat',party,p:[...p.slice(2),sw,se,ne,nw]})
  return {id:-school32,type:'school',levels:3,height:10,colour:'#ccc2b4',roof:'flat',party,
    p:[p[21],p[0],p[1],p[2],nw,sw]} satisfies Building
}

export function baburkaSchoolWings(byId:Map<number,Building>,revised:Map<Building,Building>){
  const wings:Building[]=[]
  for(const split of [splitLyceum99,splitSchool32]){
    const wing=split(byId,revised)
    if(wing)wings.push(wing)
  }
  return wings
}
