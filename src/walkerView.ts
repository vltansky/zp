import {damArrival} from './damba.ts'
import quarterViews from '../qa/quarterViews.json' with {type:'json'}
import captures from '../qa/cameras.json' with {type:'json'}
import type {Place} from './types.ts'

// Linked arrivals can use a reviewed camera away from the raw map pin.
export function walkerView(place:Place){
  return quarterViews.find(c=>c.id===place.id)
    ??(place.id==='damba'?damArrival:captures.find(c=>c.id===place.id&&c.arrival&&c.x===place.p[0]&&c.z===place.p[1]))
}
