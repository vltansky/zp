// Prints failures with their cause and one closing line, not thousands of ticks.
// Also tells which files passed: at least one test ran and nothing failed.
export function quietReport(tests,print=console.log,finished=()=>{}){
  const ran=new Set(),failed=new Set(),output=new Map(),printed=new Set(),started=Date.now()
  let passes=0,failures=0
  const keep=({file,message})=>output.set(file,((output.get(file)??'')+message).slice(-3000))
  tests.on('test:stdout',keep)
  tests.on('test:stderr',keep)
  tests.on('test:pass',({file})=>{passes++;ran.add(file)})
  tests.on('test:fail',({file,name,line,details})=>{
    failed.add(file)
    const {failureType,cause}=details.error
    // The parent of a failed subtest only repeats that something below it failed.
    if(failureType==='subtestsFailed')return
    failures++
    print(`\u2716 ${file}${line?':'+line:''} ${name}\n  `+String(cause?.stack??cause??details.error).slice(0,2500).replaceAll('\n','\n  '))
    if(!printed.has(file)&&output.has(file)){printed.add(file);print('  output:\n  '+output.get(file).trimEnd().replaceAll('\n','\n  '))}
  })
  // One summary per process, after all of its tests.
  tests.on('test:summary',({file})=>{if(file&&ran.has(file)&&!failed.has(file))finished(file)})
  return {ran,failed,close(){
    // A crash while loading arrives before its output does.
    for(const file of failed)if(!printed.has(file)&&output.has(file))print(file+' output:\n'+output.get(file).trimEnd())
    print(`${passes} passed, ${failures} failed in ${((Date.now()-started)/1000).toFixed(1)} s`)
  }}
}
