import {matchKey,nameKey,parseQuery} from './addressSearch.ts'

// Rows written by data/outside_streets.py: named city streets that no part
// of the playable map reaches, with the gap from the map edge and its side.
export type OutsideRow=[name:string,metres:number,side:string,alternates:string[]]
export interface Outside {name:string;metres:number;side:string;score:number}

// Streets past the map edge that answer a query as well as a street the
// player can reach. The search can then say why it cannot take you there.
export function outsideStreets(rows:readonly OutsideRow[],text:string,limit=2):Outside[]{
  const q=parseQuery(text)
  if(q.parts||!q.tokens.length)return []
  const out:Outside[]=[]
  for(const [name,metres,side,alts] of rows){
    const own=nameKey(name)
    let score=0
    for(const k of [own,...alts.map(nameKey)]){
      let v=matchKey(q.tokens,k.tokens)
      if(v&&q.kind)v+=q.kind===(k.kind??own.kind)?.06:-.1
      score=Math.max(score,v)
    }
    if(score>=.8)out.push({name,metres,side,score})
  }
  return out.sort((a,b)=>b.score-a.score||a.metres-b.metres).slice(0,limit)
}
