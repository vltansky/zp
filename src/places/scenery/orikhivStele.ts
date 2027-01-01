import type {BufferGeometry} from 'three'
import type {Site} from '../../landmarks.ts'

// The relief faces the inbound lanes. The shield and medallion are silhouettes,
// not a transcription of the lettering. See docs/places/orikhiv-stele.md.
export function orikhivStele(s:Site,round:BufferGeometry){
  const granite=0x675c56,trim=0xb2a797
  s.put(0,.06,0,3.2,.48,2.8,granite)
  s.put(0,.79,0,2.91,1,2.52,0x73645d)
  for(const y of [.32,1.28])s.put(0,y,0,3.08,.13,2.67,trim)
  for(const y of [.62,.93])s.put(0,y,0,2.95,.034,2.56,granite)
  // A pair of pale fins and a recessed seam down the centre.
  for(const side of [-1,1]){
    s.put(side*.38,5.42,-.23,.73,8.18,1.02,side===1?0xcdc5b8:0xe0dacf)
    s.put(side*.52,5.39,.29,.14,8.14,.12,trim)
  }
  s.put(0,5.4,-.14,.12,8.13,.63,granite)
  s.put(0,2.61,.56,2.32,2.52,.57,0x82796e,round)
  s.put(0,2.61,.67,2.07,2.22,.48,0xb4aa99,round)
  s.put(0,2.61,.79,1.77,1.92,.32,0x756f64,round)
  s.put(0,6.64,.39,1.02,1.11,.22,0x433f44)
  s.put(0,6.86,.52,.89,.54,.07,0x386959)
  s.put(0,6.32,.49,.91,.88,.23,0x793734,round)
}
