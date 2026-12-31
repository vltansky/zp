import type {Tram} from './trams.ts'

// Lines on which the T6B5 was photographed in 2015–16. Use bits above
// the line selection to keep both types on shared sections of track.
export const hasT6=(ref?:string)=>ref==='3'||ref==='16'
export const isT6=({model,line,seed}:Pick<Tram,'model'|'line'|'seed'>)=>
  hasT6(line?.ref)&&(model?model==='T6B5':(seed&96)===32)
