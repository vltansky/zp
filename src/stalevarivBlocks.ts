// Long street walls, indexed by the original start vertex of the
// clockwise wall. The opposite yard keeps its own stairs and finish.
type Block={edge:number; wall:number; base:number; brick:boolean; rim:number; balconies:readonly number[]}
export const blocks=new Map<number,Block>()
function block(id:number,edge:number,wall:number,base:number,brick:boolean,rim:number,balconies:readonly number[]){
  blocks.set(id,{edge,wall,base,brick,rim,balconies})
}
// Approximate balcony axes (fractions of the street frontage). The Domik,
// Espressio and fire photographs constrain only the stretches in view.
block(112577452,1,0xcdbaa2,0x796454,false,0xf1e2c9,[.1,.28,.46,.65,.87])
block(1297695760,5,0xbcae9d,0x986956,true,0xad6956,[.12,.37])
block(1328912591,3,0xe2c69a,0x896851,false,0xffefcd,[.24,.47,.72])
block(164367186,5,0xe3d9c5,0x786357,false,0x877469,[])
block(312042987,7,0xc09777,0x714e40,true,0xf3d9b4,[.18,.5,.82])
block(1434479416,1,0xdab98d,0x856451,false,0xf0ddbb,[.08,.26,.44,.64,.81])
block(842567043,3,0xc6b39d,0x79695a,true,0xeae1cd,[.11,.31,.54,.76,.9])
block(47497171,1,0xd4cab5,0x67574a,true,0xe0d5be,[.13,.34,.56,.79])
block(47497164,3,0xd5bc99,0x88594c,false,0xefe3ce,[.1,.24,.42,.58,.77,.9])
block(47497172,3,0xd7ba9a,0x754239,false,0xe9d3aa,[.1,.29,.51,.73,.89])
block(47497168,1,0xc2b59f,0x674c40,true,0xeee0c9,[.11,.29,.46,.7,.85])
block(47497173,3,0xe4d9bf,0x7a5a43,false,0xede2ce,[.09,.27,.52,.7,.91])
block(47497162,1,0xcfbda3,0x724b3a,true,0xf2e4cf,[.12,.33,.55,.76,.93])

// The market row uses hardscape stalls rather than retail nodes.
// The residential rows at the ends of the street have no signed shops.
const outerRows=new Map<number,Block>([
  [312042978,{edge:1,wall:0xcbb094,base:0x83695a,brick:true,rim:0xe0c9ae,balconies:[.09,.26,.43,.57,.74,.91]}],
  [312042902,{edge:1,wall:0xe3cfab,base:0x776357,brick:false,rim:0xf1e6cf,balconies:[.14,.37,.63,.86]}],
  [112577434,{edge:7,wall:0xd2c3a9,base:0x8c6d5e,brick:true,rim:0xe9ddc4,balconies:[.06,.18,.37,.57,.78,.94]}],
  [164367184,{edge:3,wall:0xc9aa88,base:0x67473b,brick:true,rim:0xe9d4b5,balconies:[.13,.34,.66,.87]}],
  [335271788,{edge:3,wall:0xd0c4b2,base:0x746352,brick:false,rim:0xe7decb,balconies:[.08,.23,.39,.61,.76,.92]}],
  [335271789,{edge:1,wall:0xc6b597,base:0x755749,brick:true,rim:0xece1ca,balconies:[.09,.2,.42,.56,.79,.9]}],
  [354865192,{edge:3,wall:0xc6beb2,base:0x726960,brick:false,rim:0xebe3d0,balconies:[]}]
])
export const streetBlocks=new Map([...blocks,...outerRows])

export function balconyBay(plan:Block,i:number,count:number){
  return plan.balconies.some(at=>Math.floor(at*count)===i)
}

export function balconyFinish(plan:Block,i:number,level:number){
  // Reuse the wall palette as a stable seed so opposite rows do not
  // repeat the same set of glazed panels on every floor.
  const column=i+(plan.wall&15)
  const open=(column+level*3)%6===1
  return {
    enclosed:!open,
    skirt:open?0x52635e:[0xa1aaa5,plan.rim,0x855741,0xd2cbbb,0x748682][(column+level)%5],
    frame:(column+level)%3?0xeae6d7:0x806249
  }
}
