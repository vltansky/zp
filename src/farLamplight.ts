import * as T from 'three'
import {nightPower} from './lampGlow.ts'

const dark=new T.DataTexture(new Uint8Array([0]),1,1,T.RedFormat)
dark.needsUpdate=true
// Filled by cityLamps.ts once a flight begins. Until then the share is zero
// and the distant shaders skip the lookup.
export const farLamps={
  lampMap:{value:dark as T.Texture},
  lampRegion:{value:new T.Vector4(0,0,1,1)},
  lampShare:{value:0},
  nightPower
}
// Light that street lamps lay on a surface of this colour. Weaker than on a
// street page: the satellite colour is paler than asphalt.
export const farLamplight=`
uniform sampler2D lampMap;
uniform vec4 lampRegion;
uniform float lampShare,nightPower;
vec3 farLamplight(vec3 albedo,vec2 p,float d){
  float pool=texture2D(lampMap,(p-lampRegion.xy)/lampRegion.zw).r;
  return albedo*vec3(.95,.44,.16)*(pool*lampShare*nightPower*exp(-.00006*d));
}
`
