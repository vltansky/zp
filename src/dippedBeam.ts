import * as T from 'three'

// The player's low beam. Three's spotlight is an even round cone: strong
// enough to show on asphalt at a grazing angle, it burns out the car ahead
// and lights crowns above it. A dipped lamp stops just below the horizon and
// spares the ground near the bumper. The game has one spotlight, so its
// shared chunk carries that shape; no map, pass or light is added.
// Slopes are metres of rise per metre of distance, relative to the axis.
export const dipped={
  power:300,reach:75,angle:.62,penumbra:.7,decay:1,
  // The axis drops 5.5 cm per metre, so the cutoff at +.06 is the horizon.
  drop:.055,full:.02,cut:.065,spill:.05,
  // Softens the first metres, where inverse distance alone would burn out.
  near:7
}

// Suspension pitch follows braking and throttle. Limit the response to
// impact jolts so the cutoff stays below the oncoming driver's eyes.
export function beamPitch(grade:number,dive:number){
  return grade+T.MathUtils.clamp(dive*.6,-.025,.012)
}

const hook='light.color = spotLight.color * spotAttenuation;'
const glsl=(n:number)=>n.toFixed(4)

export function dippedBeam(){
  const chunk=T.ShaderChunk.lights_pars_begin
  if(chunk.includes('beamRise'))return
  // A three.js upgrade that renames the hook must fail loudly.
  if(!chunk.includes(hook))throw Error('Spotlight hook missing')
  T.ShaderChunk.lights_pars_begin=chunk.replace(hook,`${hook}
			float beamRise = dot( spotLight.direction - light.direction, viewMatrix[ 1 ].xyz );
			light.color *= mix( 1.0, ${glsl(dipped.spill)}, smoothstep( ${glsl(dipped.full)}, ${glsl(dipped.cut)}, beamRise ) )
				* lightDistance / ( lightDistance + ${glsl(dipped.near)} );`)
}
