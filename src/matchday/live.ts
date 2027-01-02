import type {ScoreInfo} from '../arenaPlan.ts'
import type {MatchState} from './match.ts'

// The match being played on the arena's pitch. The crowd, the players' figures
// and the score screen show it instead of the scripted one.
export const live:{state?:()=>MatchState,board?:ScoreInfo}={}
