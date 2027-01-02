import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {addChange,readChanges} from '../changelog.mjs'
import {checkRange,gameplay} from './changelogPolicy.mjs'

test('each gameplay commit needs its own surviving entry or a reason', t => {
  const cwd = mkdtempSync(join(tmpdir(),'zp-policy-'))
  // Each invocation owns its temporary repo, including on assertion failures.
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const git = (...args:string[]) => execFileSync('git', ['-c','user.name=Test','-c','user.email=test@example.invalid',
    '-c','commit.gpgsign=false',...args], {cwd,encoding:'utf8'}).trim()
  git('init','-q','-b','main')
  // A disposable fixture must not start a long-lived watcher on the user's Mac.
  git('config','--local','core.fsmonitor','false')
  const commit = (message:string) => {
    git('add','.')
    git('commit','-qm',message)
    return git('rev-parse','HEAD')
  }
  const entry = () => addChange('Зміна',join(cwd,'changes'))
  const old = entry()
  const base = commit('initial notes')
  mkdirSync(join(cwd,'src'))
  writeFileSync(join(cwd,'src','play.ts'),'a')
  writeFileSync(old,'- edit an existing note')
  const missing = commit('feat: play\n\nChangelog-exempt:  ')
  writeFileSync(join(cwd,'index.html'),'html')
  const added = entry()
  const covered = commit('feat: new menu')
  assert.throws(() => checkRange(base,covered,cwd),new RegExp(missing.slice(0,7)))
  checkRange(missing,covered,cwd)
  git('mv',added,'note.md')
  const removed = commit('docs: move note')
  assert.throws(() => checkRange(missing,removed,cwd),/changelog/i)
  writeFileSync(join(cwd,'src','play.ts'),'b')
  const internal = commit('refactor: rename\n\nChangelog-exempt: internal rename only')
  checkRange(removed,internal,cwd)
  writeFileSync(join(cwd,'src','play.ts'),'b2')
  const coauthored = commit('fix: helper\n\nChangelog-exempt: internal helper\n\nCo-Authored-By: Claude <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_test')
  checkRange(internal,coauthored,cwd)
  writeFileSync(join(cwd,'README.md'),'docs')
  const docs = commit('docs: explain')
  checkRange(coauthored,docs,cwd)
  git('switch','-qc','feature')
  writeFileSync(join(cwd,'src','play.ts'),'c')
  entry()
  commit('feat: play again')
  git('switch','-q','main')
  writeFileSync(join(cwd,'src','play.ts'),'main-conflict')
  const mainEdit = commit('fix: main edit\n\nChangelog-exempt: conflict fixture')
  // Conflict-resolving merge commits must not trigger a bogus changelog error when
  // both branches already satisfied the policy on their own commits.
  try{git('merge','--no-ff','feature')}catch{/* expected conflict */}
  writeFileSync(join(cwd,'src','play.ts'),'resolved')
  git('add','src/play.ts')
  git('commit','-qm','Merge branch feature into main')
  checkRange(mainEdit,'HEAD',cwd)
})

test('runtime inputs include the map, relay, assets and build entry points', () => {
  for (const path of ['src/game.css','data/city.json','assets/car.glb','relay/city.js','build.mjs','vite.config.mjs','cityPayload.mjs'])
    assert.ok(gameplay(path),path)
  for (const path of ['qa/game.spec.ts','docs/map.md','assets/CREDITS.txt','relay/README.md','changes/note.md'])
    assert.ok(!gameplay(path),path)
})

test('automation rejects unsafe or uncertain public text and recognizes existing entries', async () => {
  const {validate} = await import('./changelogGenerate.mjs')
  const notes = [{id:'abc',text:'На площі з’явилися ліхтарі.'}]
  assert.equal(validate('COVERED abc',notes),null)
  assert.equal(validate(notes[0].text,notes),null)
  for (const text of ['REVIEW','COVERED xyz','Go to the map.','Відкрити https://example.org.','Нове <b>меню</b>.','Перший рядок.\nДругий рядок.'])
    assert.throws(() => validate(text,notes))
})

test('a repeated write for the same source commit cannot add a second note', async () => {
  const {save} = await import('./changelogGenerate.mjs')
  const dir = mkdtempSync(join(tmpdir(),'zp-generated-'))
  const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
  save([{sha,text:'У дворах додано ліхтарі.'}],dir)
  save([{sha,text:'У дворах з’явилося освітлення.'}],dir)
  assert.deepEqual(readChanges(dir).map(n=>n.text),['У дворах додано ліхтарі.'])
})

test('parking spaces and the department store stay distinct from geographic names', async () => {
  const {playerSubject} = await import('./changelogGenerate.mjs')
  assert.equal(playerSubject("fix(zp): restore Ukraina's rear wing, parking entrance and bay markings"),
    'restore the rear wing of the «Україна» department store, parking entrance and painted lines for parking spaces')
  assert.equal(playerSubject('feat(zp): add bay markings near the river'),'add bay markings near the river')
})
