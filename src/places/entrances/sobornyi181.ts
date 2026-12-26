import type {EntrancePlace,Solid} from '../place.ts'

// The five-storey corner in the 181 photo belongs to the short return of
// Fanatska 17 on the map. Use its avenue face extended past the corner.
// Set the front behind the footway and the inferred tree line.
export const fanatskaReturn=163557401
export const front=-4.55,rear=-11.75,axis=5.4
export const rails:Solid[]=[
  [axis-2.75,front,3.4,.24],[axis+2.75,front,3.4,.24],
  [axis+4.45,(front+rear)/2,.24,front-rear]
]
export const piers:Solid[]=[front,(front+rear)/2,rear].map(d=>[axis+4.45,d,.42,.42])
export const posts:Solid[]=[]
for(const dx of [-4.45,-1.8,1.8,4.45]){
  for(const d of [front,(front+rear)/2,rear])posts.push([axis+dx,d,.11,.11])
}

export const place:EntrancePlace={
  name:'sobornyi-pavilions',
  approaches:[[fanatskaReturn,({p},push)=>{
    const half=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1])/2
    push(1,undefined,[...rails,...piers,...posts].map(([x,d,w,t]):Solid=>[half+x,d,w,t]))
    return false
  }]]
}
