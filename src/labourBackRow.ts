import * as T from 'three'
import type {Site} from './landmarks.ts'

const pale=0x94c6de,blue=0x3164b0,red=0xd34342
const cap=new T.ConeGeometry(1,1,4)
const disc=new T.SphereGeometry(1,12,8)

// At 1:49 the blue part only covers the tip. The lower rungs are open.
export function pyramid(s:Site){
  for(const side of [-1,1]){
    for(const z of [-1,1])s.bar(side,.02,z,0,3.18,0,.055,pale)
    for(const y of [.42,.87,1.32,1.77]){
      const r=1-y/3.18
      s.bar(-r,y,r*side,r,y,r*side,.043,0xb49b73)
      s.bar(r*side,y,-r,r*side,y,r,.043,0xc3ae85)
    }
  }
  s.put(0,2.56,0,.59,1.32,.59,blue,cap,s.coating,Math.PI/4)
}

export function climber(s:Site){
  for(const side of [-1,1]){
    for(const z of [-.42,.42])s.bar(side*.72,0,z,side*.72,3.24,z,.066,pale)
    for(let i=1;i<=9;i++)s.bar(side*.72,i*.36,-.42,side*.72,i*.36,.42,.05,pale)
    for(const y of [.38,1.44,3.22])s.bar(-.72,y,.42*side,.72,y,.42*side,.056,pale)
  }
  s.put(0,2.15,-.41,1.38,1.28,.045,0x568ccb)
  s.put(0,1.41,0,1.42,.075,.84,blue)
}

export function notice(s:Site){
  s.bar(0,0,0,0,2.42,0,.066,0xc86943)
  s.put(0,1.4,.04,.44,.95,.045,0xe6e3d9)
  s.bar(-.34,2.37,0,.34,2.37,0,.054,red)
  for(const x of [-.29,.29])s.put(x,2.37,0,.24,.24,.04,0xe52e56,disc)
}
