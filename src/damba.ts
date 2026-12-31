import type {Point} from './types.ts'

// Local metres from the upper junction. Heights digitised along the sloping
// carriageways of the M2000 plan, not the bottom of the ravine below them.
const axisX=.804,axisZ=.595
const length2=axisX**2+axisZ**2
export const along=(x:number,z:number)=>((x-2614.73)*axisX+(z-1581.45)*axisZ)/length2
export const across=(x:number,z:number)=>((z-1581.45)*axisX-(x-2614.73)*axisZ)/length2
export const axis=(s:number,d:number):Point=>[2614.73+axisX*s-axisZ*d,1581.45+axisZ*s+axisX*d]
export const damName='Вознесенівський узвіз'
// First and last suspension points belong to the hand-built embankment.
// The streamed network snaps to these same crossbars at either end.
export const damContact={first:13,last:773,step:38,offset:4.114,half:.33,height:6.12}
const profile:Point[]=[[-95,74.9],[-31,69.2],[12,66.6],[97,62.3],[161,59.5],[208,57],[235,55.7],
  [320,51.1],[368,48.6],[412,46.4],[458,44.3],[502,42],[542,40.5],[586,38.6],[630,37.2],
  [691,36.4],[740,36.3],[807,35.8],[879,36.8],[954,39.1],[1040,40.6]]
const smooth=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function roadLevel(s:number){
  for(let i=1;i<profile.length;i++){
    const [u,h]=profile[i]
    if(s<=u){
      const [v,g]=profile[i-1]
      return g+(h-g)*(s-v)/(u-v)
    }
  }
  return 40.6
}
export const midline=(u:number)=>-1.6*Math.min(1,Math.max(0,u/230))-.0015*Math.max(0,u-320)-.009*Math.max(0,u-615)-.165*Math.max(0,u-780)
export function damLevel(x:number,z:number,h:number){
  if(x<2440||x>3510||z<1400||z>2200)return h
  const u=along(x,z),d=across(x,z),side=Math.abs(d-midline(u))
  if(u< -95||u>985||side>100)return h
  const road=roadLevel(u)
  const plateau=1-smooth((side-16)/37)
  const crossing=1-smooth((Math.abs(u-261+.035*d)-16)/10)
  const stream=1-smooth((Math.abs(u-599)-7)/6)
  const bank=1-smooth((side-29)/45)
  const valley=smooth((u-258)/142)*smooth((838-u)/96)
  const floor=h+bank*valley*(Math.max(21,34-(u-388)*.059,21+(u-660)*.054)-h)
  const shoulder=floor+(road-floor)*plateau
  const low=shoulder+(45.5-.011*d-shoulder)*crossing*bank
  const grade=low+(20.1-low)*stream*bank
  return h+(grade-h)*smooth((u+90)/80)*smooth((964-u)/121)
}

// Preserve the layer of an approaching traveller. Without a previous height,
// a map arrival on the avenue should land on the deck.
export function damGround(x:number,z:number,terrain:number,previous?:number){
  const u=along(x,z),side=Math.abs(across(x,z)-midline(u))
  if(side>15||!(u>=225&&u<=299||u>=579&&u<=619))return terrain
  const top=roadLevel(u)
  if(previous!==undefined&&previous<top-2&&terrain<top-2)return terrain
  return top
}
export function vista(x:number,z:number){
  const u=along(x,z)
  return smooth((u+151)/185)*smooth((998-u)/152)*smooth((260-Math.abs(across(x,z)))/184)
}
export const damArrival={x:3307.929,z:2099.18,yaw:-.95,pitch:.061,fov:21}


export function outside(u:number,sign:number){
  const end=Math.max(0,(u-615)/164),a=Math.min(1,u/231)
  const center=sign>0?6.9-2.66*a-1.66*Math.max(0,Math.min(1,(u-292)/323))-.38*end:-6.83-2.94*end
  return center+sign*6.55
}

// The hand-built spans are not part of the ordinary street edge index.
// Project onto the same pair the embankment draws, in either direction.
export function damPickup(x:number,z:number,u:number,v:number,reach:number){
  const s=along(x,z)
  if(s<damContact.first||s>damContact.last)return
  const direction=u*axisX+v*axisZ
  if(Math.abs(direction)<.8)return
  const sign=Math.sign(direction),center=midline(s)+sign*damContact.offset
  const lateral=(center-across(x,z))*direction
  if(Math.abs(lateral)<=reach)return {s,center,sign,lateral}
}
