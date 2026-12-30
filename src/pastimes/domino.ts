// A yard hand of dominoes for two. Tiles are 28, seven each, the rest is the
// "bazaar". The lowest double opens, the loser of a hand writes down what is
// left on the table, and whoever reaches the limit first is the goat (козёл).
export type Tile=readonly [number,number]
export type Side='left'|'right'
export type Who=0|1
export const limit=51,all:readonly Tile[]=Array.from({length:7},(_,a)=>Array.from({length:a+1},(_,b)=>[b,a] as Tile)).flat()
export const pips=(hand:readonly Tile[])=>hand.reduce((s,[a,b])=>s+a+b,0)
// An unplayed blank double costs its holder ten, as in most yards.
export const cost=(hand:readonly Tile[])=>hand.length===1&&!pips(hand)?10:pips(hand)
const rank=([a,b]:Tile)=>a===b&&a?a:a===b?7:10+a+b

export class Domino{
  hands:[Tile[],Tile[]]=[[],[]]
  bazaar:Tile[]=[]
  // Laid left to right, already turned the way they lie.
  chain:Tile[]=[]
  score:[number,number]=[0,0]
  turn:Who=0
  // The opening tile, until it is laid.
  opening?:Tile
  over?:{winner?:Who;fish:boolean;points:number}
  private readonly random:()=>number
  constructor(random:()=>number=Math.random){this.random=random;this.deal()}
  get goat():Who|undefined{return this.score[0]>=limit?0:this.score[1]>=limit?1:undefined}
  deal(){
    const pack=[...all]
    for(let i=pack.length;i-->1;){
      const j=Math.floor(this.random()*(i+1));[pack[i],pack[j]]=[pack[j],pack[i]]
    }
    this.hands=[pack.splice(0,7),pack.splice(0,7)]
    this.bazaar=pack;this.chain=[];this.over=undefined
    const first=[...this.hands[0],...this.hands[1]].sort((a,b)=>rank(a)-rank(b))[0]
    this.opening=first
    this.turn=this.hands[0].includes(first)?0:1
  }
  fits(t:Tile):Side[]{
    if(this.over)return []
    if(!this.chain.length)return t===this.opening?['right']:[]
    const left=this.chain[0][0],right=this.chain.at(-1)![1],ways:Side[]=[]
    if(t.includes(left))ways.push('left')
    if(t.includes(right)&&(left!==right||!ways.length))ways.push('right')
    return ways
  }
  moves(who:Who=this.turn){return this.hands[who].flatMap(tile=>this.fits(tile).map(side=>({tile,side})))}
  play(tile:Tile,side:Side){
    const hand=this.hands[this.turn],i=hand.indexOf(tile)
    if(i<0||!this.fits(tile).includes(side))return false
    hand.splice(i,1)
    const [a,b]=tile
    if(!this.chain.length)this.chain.push(tile)
    else if(side==='left')this.chain.unshift(b===this.chain[0][0]?tile:[b,a])
    else this.chain.push(a===this.chain.at(-1)![1]?tile:[b,a])
    this.opening=undefined
    if(!hand.length)this.finish(this.turn,false)
    else this.pass()
    return true
  }
  // Only a player with nothing to lay may draw.
  draw(){
    if(this.over||this.moves().length||!this.bazaar.length)return
    const tile=this.bazaar.pop()!
    this.hands[this.turn].push(tile)
    if(!this.moves().length&&!this.bazaar.length)this.pass()
    return tile
  }
  private pass(){
    this.turn=this.turn?0:1
    if(this.moves().length||this.bazaar.length)return
    this.turn=this.turn?0:1
    if(this.moves().length)return
    // "Fish": nobody can move. The lighter hand wins.
    const [a,b]=this.hands.map(cost)
    this.finish(a===b?undefined:a<b?0:1,true)
  }
  private finish(winner:Who|undefined,fish:boolean){
    const points=winner===undefined?0:cost(this.hands[winner?0:1])
    if(winner!==undefined)this.score[winner?0:1]+=points
    this.over={winner,fish,points}
  }
  // The neighbour gets rid of heavy tiles and doubles, and likes to leave an
  // end that he can answer himself. He never looks at the other hand.
  think(){
    const own=this.hands[this.turn]
    let best:{tile:Tile;side:Side}|undefined,top=-Infinity
    for(const move of this.moves()){
      const [a,b]=move.tile,at=!this.chain.length?a:move.side==='left'?this.chain[0][0]:this.chain.at(-1)![1]
      const end=a===at?b:a,answers=own.filter(t=>t!==move.tile&&t.includes(end)).length
      const value=(a+b)*.5+(a===b?3:0)+answers*1.6+this.random()*2
      if(value>top){top=value;best=move}
    }
    return best
  }
}
