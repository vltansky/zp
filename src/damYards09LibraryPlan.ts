import type {Point} from './types.ts'

export const fanatskaLibrary=1232754014

// The pre-renovation views locate one shallow canopy above a two-step
// entrance. Both the rendered treads and the approach use this wall axis.
export const fanatskaLibraryStair={edge:1,center:.71,width:2.54,landing:.74,count:2,rise:.30}

export const libraryFacade=0xc27664

// The entrance views show a broad patch under the windows narrowing
// into the courtyard. The outer edge fades under the tree in the source.
const approach:Point[]=[[0,.04],[17.1,.04],[17.1,2.72],[15.4,3.95],[14.24,6.75],
  [11.26,7.50],[10.83,3.90],[5,3.50],[0,1.95]]
const length=Math.hypot(13.25,10.87),u=-13.25/length,v=-10.87/length
export const fanatskaLibraryApron=approach.map(([at,depth]):Point=>[
  -502.08+at*u-depth*v,-1127.71+at*v+depth*u
])
