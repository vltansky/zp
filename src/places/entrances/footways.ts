import type {EntrancePlace} from '../place.ts'

// Outer wall indices follow the resolved building ring. The mapped path owns
// the centreline. Widths and clear heights are estimates, not survey data.
// See docs/arch-survey.md for the 2015–16 way and building histories.
export const place:EntrancePlace={name:'footways',footways:[
  [200241864,{road:903939256,walls:[19,3],half:1.2,rise:2.8}],
  [6152833,{road:949837657,walls:[6,2],half:1.35,rise:5.8}],
  [300573236,{road:1196164450,walls:[0,2],half:1.8,rise:3.6,clip:true}],
  [200241932,{road:759537782,walls:[2,0],half:1.3,rise:2.8}],
  [113220540,{road:763033912,walls:[3,4],half:1.3,rise:2.8,bend:true}]
]}
