// Preload in the measured process. SQLite's OS lock spans worktrees and
// disappears even on SIGKILL. The owner file is diagnostic only.
import {DatabaseSync} from 'node:sqlite'
import {availableParallelism,loadavg,tmpdir} from 'node:os'
import {join,basename} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'

const path=join(tmpdir(),'zp-timing.sqlite')
const db=new DatabaseSync(path)
const started=Date.now()
let last=''
for(;;){
  try{db.exec('BEGIN IMMEDIATE');break}
  catch(error){
    if(error.errcode!==5)throw error
    let owner='starting'
    try{owner=readFileSync(path+'.owner','utf8')}catch(e){if(e.code!=='ENOENT')throw e}
    if(owner!==last)console.error('qa/timing: waiting for '+owner)
    last=owner
    if(Date.now()-started>900000)throw Error('Timing slot busy for 15 minutes, retry after '+owner)
    await wait(250)
  }
}
const owner='PID '+process.pid+' '+basename(process.argv[1]??'node')
writeFileSync(path+'.owner',owner)
const cores=availableParallelism(),load=loadavg()[0]
if(load>cores*0.6)console.error(`qa/timing: warning: host busy (1m load ${load.toFixed(1)} / ${cores} cores); FPS/timing may be noisy`)
console.error('qa/timing: acquired by '+owner)
process.on('exit',()=>db.close())
