import {wood} from './canopy.ts'
import {device} from './deviceProfile.ts'
import {shapedLimbs} from './foliage.ts'

// Phones never draw the detailed crowns, so the plain bark saves them a program.
export const limbBark=device.mobile?wood:shapedLimbs(wood)
