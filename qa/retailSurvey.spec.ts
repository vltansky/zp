import assert from 'node:assert/strict'
import {test} from 'node:test'
import {spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

// Exercise the actual consumer as well as the scheduler. Eagerly spreading
// the iterator checks for waiters before Chrome has even opened a page.
for(const pages of [1,2])test('retail survey yields to a late waiter with '+pages+' page(s)',t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-retail-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const qa=join(dir,'qa')
  mkdirSync(qa)
  mkdirSync(join(dir,'src'))
  copyFileSync(new URL('./retailSurvey.mjs',import.meta.url),join(qa,'retailSurvey.mjs'))
  writeFileSync(join(qa,'schedule.mjs'),`export * from '${new URL('./schedule.mjs',import.meta.url).href}'`)
  writeFileSync(join(dir,'src/retail.ts'),"export const interiors=['optics'],kinds=[]")
  writeFileSync(join(qa,'shopTargets.mjs'),"export const targets=Array.from({length:23},(_,id)=>({cell:0,id:id%17}))")
  writeFileSync(join(qa,'harness.mjs'),`
    import {appendFileSync} from 'node:fs'
    import {acquire} from './schedule.mjs'
    const log=s=>appendFileSync('events',s+'\\n')
    let captured=0
    export async function withBrowser(run){
      log('open')
      try{await run({})}finally{log('close '+captured)}
    }
    export async function openGame(){
      log('page')
      const page={
        evaluate:async()=>({free:true,lost:false,hit:[[1,1]]}),
        screenshot:async({path})=>{
          appendFileSync(path,'captured',{flag:'wx'})
          if(++captured===1)void acquire('exclusive','waiting check').then(release=>{log('waiter');release()})
        },
        close:async()=>{}
      }
      return {page,errors:[]}
    }
    export async function settle(page,options){log('frames '+options.frames)}
  `)
  const env={...process.env,TMPDIR:dir,TEMP:dir,TMP:dir,ZP_WAIT:'5',ZP_SCHEDULE_SQLITE:'1',ZP_QA_TURNS:'retailSurvey'}
  if(pages===1)delete env.ZP_SURVEY_PAGES
  else env.ZP_SURVEY_PAGES=String(pages)
  const result=spawnSync(process.execPath,['qa/retailSurvey.mjs','out'],{cwd:dir,env,timeout:15000,encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  const events=readFileSync(join(dir,'events'),'utf8').trim().split('\n')
  assert.deepEqual(events.filter(e=>e!=='page'&&!e.startsWith('frames')),['open','close 10','waiter','open','close 23'])
  assert.equal(events.filter(e=>e==='page').length,2*pages)
  assert.equal(events.filter(e=>e==='frames 12').length,23)
  const report=JSON.parse(readFileSync(join(dir,'out/report.json'),'utf8'))
  assert.deepEqual(report.map((row:{way:number})=>row.way),Array.from({length:23},(_,i)=>i%17))
  assert.deepEqual(report.map((row:{id:string})=>row.id),Array.from({length:23},(_,i)=>'optics-'+i%17+(i<17?'':'-view2')))
})
