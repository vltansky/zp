import type {Face} from './masonry.ts'

export function metalurhiv22Entry(f:Face,x:number,y:number,lod:number){
  f.panel(x,y+.03,1.51,3.19,.045,0xc5bfb3)
  f.panel(x,y+.055,1.23,2.68,.065,0x4b3b32)
  f.pane(x,y+2.39,1.12,.68,.073,12,0xa69e8c)
  f.box(x,y-.055,1.42,.12,.31,.32,0x8a8278)
  f.box(x,y+2.20,1.76,.062,.64,.68,0x363033,true)
  if(lod===2)return
  f.box(x-.12,y+.09,.023,2.04,.084,.022,0x30251f)
  f.box(x+.20,y+1.02,.04,.13,.112,.068,0x8f8573)
  f.box(x,y+3.47,.21,.13,.16,.16,0x4b4942)
  f.box(x,y+3.42,.14,.067,.164,.127,0xd6c9a7)
}
