import * as T from 'three'

// AgX with a mild "punchy" look in place of ACES (compared 20 Dec 2026 on
// the qa/light.mjs views). ACES pushed the pink plaster towards red, lit
// foliage towards neon yellow-green and crushed shaded facades. The look
// runs in AgX's log domain before the outset, like Blender's looks: power
// adds contrast, saturation restores some colour AgX's rolloff removes.
// Exposure brings the mean frame brightness back to the ACES calibration.
const filmLook={power:1.2,saturation:1.15,exposure:1.42}

const stub='vec3 CustomToneMapping( vec3 color ) { return color; }'

function customAgX(){
  const chunk=T.ShaderChunk.tonemapping_pars_fragment
  const source=chunk.slice(chunk.indexOf('vec3 AgXToneMapping'))
  const body=source.slice(0,source.indexOf('\n}\n')+3)
  const look=`
  float lookLuma=dot(color,vec3(.2126,.7152,.0722));
  color=pow(max(color,vec3(0.)),vec3(${filmLook.power.toFixed(3)}));
  lookLuma=pow(max(lookLuma,0.),${filmLook.power.toFixed(3)});
  color=lookLuma+${filmLook.saturation.toFixed(3)}*(color-lookLuma);`
  // three's builds strip GLSL comments, so anchor on the sigmoid call. A
  // three.js upgrade that renames either hook must fail loudly, not drop the look.
  const sigmoid='color = agxDefaultContrastApprox( color );'
  if(!chunk.includes(stub)||!body.includes(sigmoid))throw Error('AgX look hook missing')
  const graded=body.replace('vec3 AgXToneMapping','vec3 CustomToneMapping').replace(sigmoid,sigmoid+look)
  T.ShaderChunk.tonemapping_pars_fragment=chunk.replace(stub,graded)
}

export function filmCurve(renderer:T.WebGLRenderer){
  if(!T.ShaderChunk.tonemapping_pars_fragment.includes('lookLuma'))customAgX()
  renderer.toneMapping=T.CustomToneMapping
  renderer.toneMappingExposure=filmLook.exposure
}
