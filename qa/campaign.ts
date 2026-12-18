import {randomUUID,createHash} from 'node:crypto'
import type {DatabaseSync} from 'node:sqlite'
import type {RecordRow} from './reconstruction.ts'

function positive(n:number){
  if(!Number.isSafeInteger(n)||n<=0)throw Error('Expected a positive whole number')
  return n
}
function required(s:string){
  if(!s?.trim())throw Error('Missing agent, ticket or proof')
  return s.trim()
}
// Compare evidence inside the write statement. Another process can sync
// a replacement between a read and a later unguarded submission.
const currentTask=`EXISTS (SELECT 1 FROM tasks t WHERE t.key=attempts.key
  AND t.revision=attempts.revision AND t.active=1)`

export class Queue{
  db:DatabaseSync
  constructor(db:DatabaseSync){
    this.db=db
    db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS campaign(id INTEGER PRIMARY KEY CHECK(id=1), budget INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS tasks(key TEXT PRIMARY KEY, priority INTEGER, district TEXT, revision TEXT, payload TEXT, active INTEGER);
      CREATE TABLE IF NOT EXISTS attempts(ticket TEXT PRIMARY KEY, key TEXT, revision TEXT, owner TEXT,
        expiry INTEGER, allocation INTEGER, state TEXT, spent INTEGER, proof TEXT, reviewer TEXT, notes TEXT);
      CREATE INDEX IF NOT EXISTS task_history ON attempts(key,revision,state);`)
  }
  private transaction<T>(fn:()=>T,mode:'read'|'write'='write'){
    // Serialize reservations and import with claims across separate worker processes.
    this.db.exec(mode==='read'?'BEGIN':'BEGIN IMMEDIATE')
    try{const result=fn();this.db.exec('COMMIT');return result}
    catch(error){this.db.exec('ROLLBACK');throw error}
  }
  sync(records:RecordRow[]){
    this.transaction(()=>{
      this.db.exec('UPDATE tasks SET active=0')
      const insert=this.db.prepare('INSERT OR REPLACE INTO tasks VALUES(?,?,?,?,?,1)')
      const seen=new Set<string>()
      for(const record of records){
        if(seen.has(record.key))throw Error('Duplicate shell key '+record.key)
        seen.add(record.key)
        const text=JSON.stringify(record)
        const rev=createHash('sha256').update(text).digest('hex')
        insert.run(record.key,record.score,record.district,rev,text)
      }
    })
  }
  private usage(now:number){
    // Record reported costs even above the reservation. Expired tickets free
    // their slots but need explicit settlement before actual usage is known.
    const row=this.db.prepare(`SELECT (SELECT budget FROM campaign WHERE id=1) budget,
      coalesce(sum(spent),0) spent,coalesce(sum(max(spent-allocation,0)),0) overrun,
      coalesce(sum(allocation) FILTER (WHERE state='working' AND expiry>?),0) reserved,
      coalesce(sum(allocation) FILTER (WHERE state='working' AND expiry<=?),0) unreported
      FROM attempts`).get(now,now) as {budget:number|null,spent:number,reserved:number,unreported:number,overrun:number}
    return {...row,overBudget:row.budget===null?0:Math.max(0,row.spent+row.reserved-row.budget)}
  }
  status(now=Date.now()){
    // All counters must describe one snapshot even while a worker submits.
    return this.transaction(()=>this.snapshot(now),'read')
  }
  private snapshot(now:number){
    const db=this.db
    const progress=db.prepare(`SELECT CASE WHEN state='working' AND expiry<=? THEN 'expired' ELSE state END stage,
      count(*) count FROM attempts GROUP BY stage`).all(now)
    // Historical attempts include revisions that no longer appear on the map.
    // Count each active shell once, including an older lease still blocking it.
    const current=db.prepare(`WITH stages AS (
      SELECT coalesce(max(a.state) FILTER(WHERE a.revision=t.revision),
        CASE WHEN count(a.ticket)>0 THEN 'blocked' ELSE 'queued' END) stage
      FROM tasks t LEFT JOIN attempts a ON a.key=t.key AND
        ((a.state='working' AND a.expiry>?) OR (a.revision=t.revision AND a.state IN ('review','accepted')))
      WHERE t.active=1 GROUP BY t.key)
      SELECT count(*) total,count(*) FILTER(WHERE stage='queued') queued,
        count(*) FILTER(WHERE stage='blocked') blocked,count(*) FILTER(WHERE stage='working') working,
        count(*) FILTER(WHERE stage='review') review,count(*) FILTER(WHERE stage='accepted') accepted
      FROM stages`).get(now)!
    const unsettled=db.prepare(`SELECT ticket,key,owner,allocation,expiry FROM attempts
      WHERE state='working' AND (expiry<=? OR NOT ${currentTask}) ORDER BY expiry,ticket`).all(now)
    return {...this.usage(now),current,progress,unsettled}
  }
  pending(){
    return this.db.prepare(`SELECT ticket,a.key,a.revision,owner,spent,proof,t.district
      FROM attempts a JOIN tasks t ON t.key=a.key AND t.revision=a.revision
      WHERE t.active=1 AND a.state='review' ORDER BY t.priority DESC,t.key`).all()
  }
  claim(agent:string,tokens:number,budget:number,now=Date.now(),duration=3600000,district?:string){
    required(agent);positive(duration);positive(tokens);positive(budget)
    return this.transaction(()=>{
      const {spent,reserved,budget:ceiling}=this.usage(now)
      if(ceiling!==null&&budget!==ceiling)throw Error('Campaign budget is fixed at '+ceiling)
      if(spent+reserved+tokens>budget)return
      // Expired tickets lose ownership. A changed evidence record reopens an
      // accepted job, but an active worker still owns that footprint until expiry.
      const row=this.db.prepare(`SELECT key,revision,payload FROM tasks t
        WHERE active=1 AND (?='' OR district=?) AND NOT EXISTS (
          SELECT 1 FROM attempts a WHERE a.key=t.key AND
            ((state='working' AND expiry>?) OR (a.revision=t.revision AND state IN ('review','accepted'))))
        ORDER BY priority DESC,key LIMIT 1`).get(district??'',district??'',now)
      if(!row)return
      // The first successful claim pins the ceiling for all workers.
      if(ceiling===null)this.db.prepare('INSERT INTO campaign VALUES (1,?)').run(budget)
      const ticket=randomUUID(),expiry=positive(now+duration)
      this.db.prepare("INSERT INTO attempts VALUES(?,?,?,?,?,?,'working',0,NULL,NULL,NULL)")
        .run(ticket,row.key,row.revision,agent.trim(),expiry,tokens)
      return {ticket,expiry,tokens,...JSON.parse(String(row.payload)) as RecordRow}
    })
  }
  submit(ticket:string,spent:number,proof:string,now=Date.now()){
    positive(spent)
    const result=this.db.prepare(`UPDATE attempts SET state='review',spent=?,proof=?
      WHERE ticket=? AND state='working' AND expiry>? AND ${currentTask}`).run(spent,required(proof),required(ticket),now)
    if(!result.changes)throw Error('Unknown, submitted, expired or superseded ticket')
  }
  reconcile(ticket:string,spent:number,proof:string,now=Date.now()){
    if(spent!==0)positive(spent)
    const result=this.db.prepare(`UPDATE attempts SET state='settled',spent=?,proof=?
      WHERE ticket=? AND state='working' AND (expiry<=? OR NOT ${currentTask})`)
      .run(spent,required(proof),required(ticket),now)
    if(!result.changes)throw Error('Only expired or superseded work can be settled once')
  }
  review(ticket:string,reviewer:string,accept:boolean,notes:string){
    const result=this.db.prepare(`UPDATE attempts SET state=?,reviewer=?,notes=?
      WHERE ticket=? AND state='review' AND owner<>? AND ${currentTask}`)
      .run(accept?'accepted':'revise',required(reviewer),required(notes),required(ticket),reviewer.trim())
    if(!result.changes)throw Error('Review requires a current submitted ticket and an independent reviewer')
  }
}
