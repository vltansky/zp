import * as T from 'three'

// A closed grey cloud layer for every forecast but the clear one. The sky
// panorama and the image lighting were both taken on a clear day, so overcast
// streets had a blue sky, blue reflections and blue shade. One texture now
// stands in for both. It has the size of sky-light.hdr: the PMREM layout, and
// with it every compiled material, stays the same when the weather changes.
const DECK_WIDTH=1024
const DECK_HEIGHT=512
// The panorama is dim and the image lighting dimmer still. The deck is stored
// near white to spend its eight bits well; this brings it to the level of
// sky-light.hdr, so the intensities in lightingProfile.ts keep their meaning.
export const deckEnvironment=.42

const hash=(x:number,y:number)=>{
  let h=Math.imul(x,374761393)+Math.imul(y,668265263)
  h=Math.imul(h^h>>>13,1274126177)
  return ((h^h>>>16)>>>0)/4294967295
}
function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const s=u*u*(3-2*u),t=v*v*(3-2*v)
  const a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1)
  return a+(b-a)*s+(c-a+(a-b-c+d)*s)*t
}
const smooth=(min:number,max:number,value:number)=>{
  const t=Math.max(0,Math.min(1,(value-min)/(max-min)))
  return t*t*(3-2*t)
}

// Linear brightness of the deck in one direction, neutral by design.
function deckTone(x:number,y:number,z:number){
  // Wet ground and roofs return about a third of the light from above.
  if(y<0)return .58-.36*smooth(0,.35,-y)
  // Project onto a flat layer: cells crowd and flatten towards the horizon.
  const reach=1/(y+.16),px=x*reach*1.5,pz=z*reach*1.5
  const bend=noise(px*.6+7,pz*.6+3)*1.75
  const broad=noise(px*.8+bend,pz*.8-bend)
  const cells=noise(px*2.2+bend*1.4+31,pz*2.2+17)
  const wisps=noise(px*5.1-bend*2+5,pz*5.1+bend+59)
  const fine=noise(px*11.3+bend*1.7+13,pz*11.3-bend*1.1+41)
  const cloud=broad*.48+cells*.30+wisps*.15+fine*.07
  // Shading fades where the layer is seen edge on, through kilometres of air.
  const relief=smooth(.02,.38,y)
  return .57+.10*smooth(0,.9,y)+(smooth(.14,.86,cloud)-.5)*.46*relief
}

function paintDeck(data:Uint8Array){
  for(let row=0;row<DECK_HEIGHT;row++){
    const elevation=((row+.5)/DECK_HEIGHT-.5)*Math.PI,y=Math.sin(elevation),flat=Math.cos(elevation)
    for(let column=0;column<DECK_WIDTH;column++){
      const around=((column+.5)/DECK_WIDTH-.5)*2*Math.PI
      const tone=deckTone(Math.cos(around)*flat,y,Math.sin(around)*flat)
      const at=(row*DECK_WIDTH+column)*4
      // Thin cloud is a little cooler than the thick shaded folds.
      data[at]=encode(tone*.985);data[at+1]=encode(tone);data[at+2]=encode(tone*1.03);data[at+3]=255
    }
  }
  return data
}
const encode=(linear:number)=>Math.round(255*(1.055*Math.max(.0031308,linear)**(1/2.4)-.055))

let deck:T.DataTexture|undefined
// Painted once, when the first cloud arrives. A clear day never pays for it.
export function cloudDeck(){
  if(deck)return deck
  deck=new T.DataTexture(paintDeck(new Uint8Array(DECK_WIDTH*DECK_HEIGHT*4)),DECK_WIDTH,DECK_HEIGHT)
  deck.mapping=T.EquirectangularReflectionMapping
  deck.colorSpace=T.SRGBColorSpace
  deck.minFilter=deck.magFilter=T.LinearFilter
  deck.wrapS=T.RepeatWrapping
  deck.needsUpdate=true
  return deck
}
