import views from './polyakViews.json' with {type:'json'}
export {polyakWalk} from '../src/polyakWalk.ts'

// Preserve the pre-edit lenses when the walk shifts to the sidewalk.
export function polyakViews(hour=14,weather='Clear'){
  return views.map(v=>({...v,hour,weather}))
}
