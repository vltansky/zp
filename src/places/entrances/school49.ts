import {entry49} from '../scenery/school49.ts'
import type {EntrancePlace} from '../place.ts'
import type {Staircase} from '../../entrances.ts'

// Entry faces the open paved court. Three shallow treads are visible in
// the photograph; the width, grade and landing depth are estimates.
export const entryStair:Staircase={edge:2,center:.5,width:8.6,landing:1.55,count:3,rise:.4}
export const place:EntrancePlace={name:'school49',stairs:[[entry49,entryStair]]}
