// Playwright serializes this function without module scope. Sample after the
// game's render callback, using elapsed wall time rather than simulation dt.
export async function sampleDrive(duration){
  const rows=[]
  let hiddenDuring=false,pausedDuring=false
  function sample(){
    rows.push({ms:performance.now(),frame:sim.stats.frames,hidden:document.hidden,paused:sim.ui.paused,hiddenDuring,pausedDuring,...window.driveReplay?.metrics()})
    hiddenDuring=pausedDuring=false
  }
  // A background tab may stop callbacks entirely. Record transitions so a
  // hide and restore between two frames cannot look like a visible stall.
  const visibility=()=>{hiddenDuring=true}
  const dialogs=new MutationObserver(()=>{pausedDuring=true})
  for(const dialog of document.querySelectorAll('dialog'))dialogs.observe(dialog,{attributeFilter:['open']})
  document.addEventListener('visibilitychange',visibility)
  try{
    await new Promise(requestAnimationFrame)
    sample()
    window.driveReplay?.start()
    do{
      await new Promise(requestAnimationFrame)
      sample()
    }while(window.driveReplay?rows.at(-1).metres<window.driveReplay.length:rows.at(-1).ms-rows[0].ms<duration)
    return rows
  }finally{
    window.driveReplay?.stop()
    dialogs.disconnect()
    document.removeEventListener('visibilitychange',visibility)
  }
}

export function driveGaps(rows){
  let previous=rows[0],hiddenMs=0,pausedMs=0,ms=0
  const intervals=[]
  for(const row of rows.slice(1)){
    const gap=row.ms-previous.ms
    // Exclude both edges of an interruption. Hidden takes precedence over
    // paused so the two excluded durations never overlap.
    if(previous.hidden||row.hidden||row.hiddenDuring)hiddenMs+=gap
    else if(previous.paused||row.paused||row.pausedDuring)pausedMs+=gap
    else if(previous.frame===row.frame)continue
    else{intervals.push(gap);ms+=gap}
    previous=row
  }
  intervals.sort((a,b)=>a-b)
  const frames=intervals.length
  const rank=p=>intervals[Math.ceil(p*frames)-1]??null
  return {frames,ms,fps:ms>0?frames*1000/ms:null,p95:rank(.95),p99:rank(.99),peakMs:rank(1),
    medianFps:rank(.5)>0?1000/rank(.5):null,over50:intervals.filter(dt=>dt>50).length,
    over100:intervals.filter(dt=>dt>100).length,over2000:intervals.filter(dt=>dt>2000).length,
    hiddenMs,pausedMs}
}
