import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {build} from 'esbuild'
import {browserTarget} from '../browserTarget.mjs'
import {periodName} from '../src/institutionPlan.ts'

// Safari before 16.4 cannot parse lookbehind or class static blocks. Either
// one stops the whole bundle, so the game never starts on those iPhones.
// esbuild fails the build on other syntax it cannot lower for the target.
const lookbehind=/\(\?<[=!]/
const sources=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>/\.[cm]?[jt]s$/.test(f))

test('sources contain no lookbehind', () => {
  const found=sources.filter(f=>lookbehind.test(readFileSync('src/'+f,'utf8')))
  assert.deepEqual(found,[])
})

test('game and worker bundles for Safari 15 keep no lookbehind or static blocks', async () => {
  const empty={'.jpg':'empty','.webp':'empty','.png':'empty','.glb':'empty','.mp3':'empty','.hdr':'empty'} as const
  const worker={name:'worker',setup(b:import('esbuild').PluginBuild){
    b.onResolve({filter:/\?worker(?:&inline)?$/},()=>({path:'worker',namespace:'worker'}))
    b.onLoad({filter:/.*/,namespace:'worker'},()=>({contents:'export default class{}'}))
  }}
  const {outputFiles}=await build({entryPoints:['src/main.ts','src/groundWorker.ts','src/scanWorker.ts'],plugins:[worker],bundle:true,minify:true,
    write:false,outdir:'out',format:'iife',target:browserTarget,loader:empty,logLevel:'silent'})
  assert.equal(outputFiles.length,3)
  for(const {path,text} of outputFiles){
    assert.doesNotMatch(text,lookbehind,path)
    assert.doesNotMatch(text,/\bstatic\{/,path)
  }
})

test('built pages contain no lookbehind or static blocks', () => {
  const built=['dist/Zaporizhzhia.html',...(()=>{try{return readdirSync('dist/assets').filter(f=>f.endsWith('.js')).map(f=>'dist/assets/'+f)}catch{return []}})()]
  for(const file of built){
    let text:string
    try{text=readFileSync(file,'utf8')}catch{continue}
    // A boolean keeps a 64 MB page out of the failure message.
    assert.ok(!lookbehind.test(text),file+' contains lookbehind')
    assert.ok(!/\bstatic\{/.test(text),file+' contains a class static block')
  }
})

test('2017 abbreviations roll back only as whole words, as before', () => {
  // periodName before the rewrite, with lookbehind, as the reference.
  const rule=(word:string)=>new RegExp('(?<!\\p{L})'+word+'(?!\\p{L})','gu')
  const before:[RegExp,string][]=[
    [/заклад дошкільної освіти/gi,'дошкільний навчальний заклад'],[rule('ЗДО'),'ДНЗ'],
    [/заклад загальної середньої освіти/gi,'загальноосвітній навчальний заклад'],[rule('КНП'),'КУ'],
    [/комунальне некомерційне підприємство/gi,'комунальна установа']]
  const reference=(name:string)=>before.reduce((s,[re,to])=>s.replace(re,to),name).replace(/№\s+/g,'№').replace(/\s+/g,' ').trim()
  const parts=['ЗДО','КНП','ЗДОКНП','КНПЗДО','аЗДО','ЗДОа','zЗДО','ЗДОz','ЇЗДО','ЗДОЇ','😀ЗДО','ЗДО😀',' ','-','№','"','«','»','5','\n','(',')','\u0301']
  const cases=['','ЗДО ЗДО','ЗДО-ЗДО','(ЗДО)','"КНП"«ЗДО»','КНП №3 ЗДО №186','ЗДОЗДО','5ЗДО5','КНП,КНП','ЗДО\nКНП',
    'КНП "Заклад загальної середньої освіти №5"','Комунальне некомерційне підприємство ЗДО']
  for(const a of parts)for(const b of parts)for(const c of parts)cases.push(a+b+c)
  for(const name of cases)assert.equal(periodName(name),reference(name),JSON.stringify(name))
  assert.equal(periodName('ЗДО ЗДО'),'ДНЗ ДНЗ')
  assert.equal(periodName('КНП "Міська лікарня №5"'),'КУ "Міська лікарня №5"')
  assert.equal(periodName('ЗДОРОВ’Я'),'ЗДОРОВ’Я')
  assert.equal(periodName('ГКНП'),'ГКНП')
})
