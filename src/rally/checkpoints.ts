import type {Spot} from './checkpointSpots.ts'

// Checkpoints stand all over the city. Each one counts for the player who reaches it
// first, and whoever takes the most wins. The relay decides, and the page uses the
// same test to remove a checkpoint at once.
export const joinTime=30_000,runTime=300_000
export const limit=200
// Joining stays open almost to the end, but not for the last minute: too late to win anything.
export const joinUntil=60_000
// As wide as a main street, so a car takes one without aiming.
export const reach=7
const height=5
// Players send positions every 50 to 100 ms. A longer step is a lag, not a path.
export const longestStep=25

type Body={x:number,y:number,z:number}
/** Whether moving from `a` to `b` goes through the checkpoint. */
export function passes(a:Body,b:Body,[x,z,y]:Spot){
  // Almost every spot is far away, and each position is compared with all of them.
  if(Math.abs(b.x-x)>longestStep+reach||Math.abs(b.z-z)>longestStep+reach||Math.abs(b.y-y)>height)return false
  const dx=b.x-a.x,dz=b.z-a.z,long=dx*dx+dz*dz
  const t=long>longestStep**2?1:long?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/long)):1
  return Math.hypot(a.x+dx*t-x,a.z+dz*t-z)<=reach
}
/** The closest checkpoint nobody has taken. */
export function nearest(list:readonly Spot[],gone:(i:number)=>boolean,x:number,z:number){
  let best:Spot|undefined,least=Infinity
  for(const [i,spot] of list.entries()){
    const d=Math.hypot(spot[0]-x,spot[1]-z)
    if(d<least&&!gone(i)){least=d;best=spot}
  }
  return best
}
