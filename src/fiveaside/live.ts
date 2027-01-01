import type {ScoreInfo} from '../arenaPlan.ts'
import type {MatchState} from '../matchday/match.ts'

// The match being played on the arena's pitch. The crowd, the players' figures
// and the score screen of src/matchday show it instead of the scripted one.
export const live:{state?:()=>MatchState,board?:ScoreInfo}={}
