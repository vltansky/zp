import type {Point} from './types.ts'

// Align the two photographed strips with the existing forecourt, between
// footway 677624828 and the inner kerb. Leave the portico axis unobstructed.
const angle=.675,c=Math.cos(angle),s=Math.sin(angle)
export function collegePoint(u:number,v:number):Point{
  return [956+c*u-s*v,205+s*u+c*v]
}

// Front edges 7, 9 and 11 of OSM 5674898 sit 20–23 m behind
// the origin. Keep the street edge at +12 m when extending to the walls.
export const collegeForecourt=[...collegePoint(0,-5.75),85,35.5,angle]

const strips=[[-36,-4.6,6.1,9.6],[4.6,36,5.6,9.8]]
export function collegeVerge(x:number,z:number){
  if(Math.abs(x-956)>42||Math.abs(z-205)>36)return false
  const u=(x-956)*c+(z-205)*s,v=(z-205)*c-(x-956)*s
  return strips.some(([a,b,l,r])=>u>a&&u<b&&v>l&&v<r)
}

export const collegeTrees:[number,number,number,number,number][]=
  [-32,-24,-15,-7,6.5,14.5,23,31].map((u,i)=>[...collegePoint(u,u<0?7.88:7.55),[11,10,13,12,12,10,11,10][i],i%3,3.4])

export function paintCollegeVerge(g:CanvasRenderingContext2D){
  g.save()
  g.translate(956,205)
  g.rotate(angle)
  for(const [a,b,l,r] of strips){
    g.fillStyle='#b50000'
    g.fillRect(a,l,b-a,r-l)
    g.strokeStyle='#0000b1'
    g.lineWidth=.17
    g.strokeRect(a,l,b-a,r-l)
  }
  g.restore()
}
