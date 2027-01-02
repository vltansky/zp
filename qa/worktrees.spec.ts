import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,realpathSync,rmSync,statSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {keep,parse} from './worktrees.mjs'

test('only a worktree with nothing of its own may be removed',t=>{
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'zp-trees-')))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const repo=join(dir,'repo'),work=join(dir,'work')
  const git=(cwd:string,...args:string[])=>execFileSync('git',['-c','user.name=t','-c','user.email=t@example.com','-c','core.hooksPath=/dev/null',...args],{cwd,encoding:'utf8',stdio:'pipe'})
  mkdirSync(repo)
  git(repo,'init','-qb','main')
  writeFileSync(join(repo,'.gitignore'),'node_modules\nreferences\n.env.local\n')
  git(repo,'add','.');git(repo,'commit','-qm','one')
  git(repo,'worktree','add','-qb','task',work)
  const trees=()=>parse(git(repo,'worktree','list','--porcelain','-z'))
  const reason=(more={})=>keep(trees()[1],{busy:[],here:repo,days:0,upstream:'main',...more})

  assert.equal(keep(trees()[0],{busy:[],here:dir,days:0,upstream:'main'}),'main checkout')
  assert.equal(reason(),undefined)
  // Measure age against the fixture's filesystem clock, including in shared test workers.
  const now=statSync(work).mtimeMs+60_000
  assert.match(reason({days:3,now})??'',/used 0\.0 days ago/)
  assert.equal(reason({days:3,now:now+4*86400_000}),undefined)
  assert.equal(reason({here:join(work,'src')}),'current')
  assert.equal(reason({busy:[join(work,'src')]}),'a process works in it')
  assert.equal(reason({busy:[work+'-other']}),undefined)

  mkdirSync(join(work,'node_modules'));writeFileSync(join(work,'node_modules/a.js'),'')
  symlinkSync(dir,join(work,'references'))
  assert.equal(reason(),undefined,'dependencies and links are not data')
  rmSync(join(work,'references'));mkdirSync(join(work,'references'));writeFileSync(join(work,'references/photo.jpg'),'')
  assert.match(reason()??'',/local files: references/)
  rmSync(join(work,'references'),{recursive:true})

  writeFileSync(join(work,'new.txt'),'1')
  assert.match(reason()??'',/1 uncommitted: new\.txt/)
  git(work,'add','.');git(work,'commit','-qm','two')
  assert.match(reason()??'',/1 commits not in main/)
  git(repo,'commit','-q','--allow-empty','-m','other');git(repo,'cherry-pick','task')
  assert.equal(reason(),undefined,'the same change landed with another SHA')
  git(repo,'worktree','lock',work)
  assert.equal(reason(),'locked')
  git(repo,'worktree','unlock',work)

  git(work,'checkout','-q','--detach');git(work,'commit','-q','--allow-empty','-m','three')
  writeFileSync(join(work,'new.txt'),'2');git(work,'commit','-qam','four')
  rmSync(work,{recursive:true})
  assert.match(reason()??'',/folder is gone, 1 commits without a branch/)
  git(repo,'branch','-f','task',trees()[1].head);git(repo,'merge','-q','-X','theirs','task','-m','all')
  assert.equal(reason(),undefined,'only the record is left')
  git(repo,'worktree','remove',work)
  assert.equal(trees().length,1)
})
