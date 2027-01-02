import type {Place} from '../../place.ts'

// The map outlines these decks as buildings of type "bridge". The road layer
// already draws the spans, so no house may stand on them.
const decks=[191683197,193985274,194078947]

export const place:Place={name:'mykolaivRiverBridges',buildings:decks.map(id=>[id,{replace:()=>true}] as const)}
