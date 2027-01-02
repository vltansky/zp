import type {Face,Vertex} from '../../../../masonry.ts'

// The keel-shaped gable of old Ukrainian and revival churches, for a half width and a height of one.
const line=[[-1,0],[-.98,.2],[-.86,.42],[-.6,.6],[-.3,.73],[-.12,.85],[0,1],[.12,.85],[.3,.73],[.6,.6],[.86,.42],[.98,.2],[1,0]] as const
const coarse=line.filter((_,i)=>i%2===0)

/** A filled gable standing on y whose coloured roof runs `deep` back from it. */
export function keel(f:Face,x:number,y:number,w:number,h:number,d:number,deep:number,col:number,roof:number,far=false){
  const p=(far?coarse:line).map(([s,t])=>[x+s*w/2,y+t*h] as const),lip=.14
  for(let i=0;i+1<p.length;i++){
    const [[a,b],[c,e]]=[p[i],p[i+1]],at=(s:number,t:number,q:number):Vertex=>[s,t,q]
    f.poly(at(a,y,d),at(c,y,d),at(c,e,d),at(a,b,d),col)
    f.poly(at(a,b+lip,d+.18),at(c,e+lip,d+.18),at(c,e+lip,d-deep),at(a,b+lip,d-deep),roof)
    f.poly(at(a,b-.04,d+.18),at(c,e-.04,d+.18),at(c,e+lip,d+.18),at(a,b+lip,d+.18),roof,.85)
  }
}
