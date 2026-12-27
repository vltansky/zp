// Preload in both revisions so file costs include imports, setup and teardown.
// Only the test file's main thread owns its interval, including nested workers.
if(process.env.ZP_FILE_TIMINGS){
  if(process.env.NODE_TEST_CONTEXT&&/\.(?:spec\.ts|suite\.mjs|bench\.ts)$/.test(process.argv[1])&&require('node:worker_threads').isMainThread){
    // Count actual test starts independently of terminal glyphs or CI reporters.
    const titles=[]
    require('node:diagnostics_channel').subscribe('tracing:node.test:start',event=>{
      if(event.type==='test'&&event.name!=='<root>')titles.push(event.name)
    })
    const start=performance.timeOrigin
    process.on('exit',()=>require('node:fs').appendFileSync(process.env.ZP_FILE_TIMINGS,
      JSON.stringify({file:require('node:path').basename(process.argv[1]),start,ms:performance.now(),titles})+'\n'))
  }
}else if(require.main===module){
  main().catch(error=>{console.error(error);process.exitCode=1})
}

async function main(){
  const {execFileSync,spawnSync}=require('node:child_process')
  const {readFileSync,mkdtempSync,rmSync}=require('node:fs')
  const {cpus,tmpdir}=require('node:os')
  const {join}=require('node:path')
  const {setTimeout:wait}=require('node:timers/promises')
  const assert=require('node:assert/strict')
  const dirs=process.argv.slice(2)
  assert.equal(dirs.length,2,'Pass the before and after checkout directories')
  function ticks(){
    const times=cpus().map(cpu=>cpu.times)
    return {idle:times.reduce((n,t)=>n+t.idle,0),total:times.flatMap(Object.values).reduce((a,b)=>a+b,0)}
  }
  async function idle(){
    for(let tries=0;tries<20;tries++){
      const a=ticks()
      await wait(3000)
      const b=ticks(),ratio=(b.idle-a.idle)/(b.total-a.total)
      if(ratio>=.95)return ratio
    }
    throw Error('Runner busy for one minute. Retry on an idle runner.')
  }
  async function measure(cwd){
    const sha=execFileSync('git',['rev-parse','HEAD'],{cwd,encoding:'utf8'}).trim()
    const dir=mkdtempSync(join(tmpdir(),'zp-wall-'))
    try{
      const profile=join(dir,'timings')
      const env={...process.env,FORCE_COLOR:'0',NODE_OPTIONS:'--require='+JSON.stringify(__filename),
        NODE_COMPILE_CACHE:join(dir,'cache'),ZP_FILE_TIMINGS:profile}
      console.log(sha,cpus().length,'CPUs, idle before run:',(100*await idle()).toFixed(1)+'%')
      const start=performance.now()
      const result=spawnSync('pnpm',['test'],{cwd,env,encoding:'utf8',maxBuffer:32*1024*1024})
      const seconds=(performance.now()-start)/1000
      if(result.error)throw result.error
      if(result.status!==0)throw Error(result.stdout.slice(-4000)+result.stderr.slice(-2000))
      const rows=readFileSync(profile,'utf8').trim().split('\n').map(line=>JSON.parse(line))
      const zero=Math.min(...rows.map(r=>r.start))
      console.table(rows.sort((a,b)=>b.ms-a.ms).slice(0,12).map(r=>({
        file:r.file,start_s:Math.round((r.start-zero)/1000),duration_s:+(r.ms/1000).toFixed(1),
      })))
      const titles=rows.flatMap(r=>r.titles).sort()
      console.log(sha,titles.length,'tests in',seconds.toFixed(2),'seconds')
      console.log(result.stdout.slice(-400))
      return {titles,seconds}
    }finally{rmSync(dir,{recursive:true,force:true})}
  }
  const before=await measure(dirs[0]),after=await measure(dirs[1])
  assert.ok(before.titles.length>0,'No test events collected')
  assert.deepEqual(after.titles,before.titles)
  console.log('Wall time change:',(100*(after.seconds/before.seconds-1)).toFixed(1)+'%')
}
