// Ids of the roofs added by data/home_survey.py. Their finish, height and age
// are unknown, so the look comes from the id and is an estimate.
export const surveyBase=93_000_000_000
export const surveyedHome=(id:number)=>id>=surveyBase&&id<surveyBase+1e9

// Walls seen in the private districts (docs/places/home-survey.md): old
// orange brick, pale silicate and later yellow brick, whitewash, tinted lime
// render and bare slag block. The shares are an estimate.
const finishes:readonly [tint:number,brick:boolean][]=[
  [0xb5714f,true],[0xa9654a,true],[0xdedacb,true],[0xd6d2c4,true],[0xd9bd85,true],[0xb08a68,true],
  [0xe6e3d8,false],[0xded9cc,false],[0xd9cba9,false],[0xb9c6ae,false],[0xb3c2c6,false],[0xa39d92,false]
]
export function surveyedFinish(id:number){
  return finishes[(Math.imul(id-surveyBase,0x9e3779b1)>>>8)%finishes.length]
}
