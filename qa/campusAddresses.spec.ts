import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('the third ZNU building on Hoholia is labelled consistently in the landmark and sidewalk surveys',()=>{
  const lines=readFileSync('docs/city-review.md','utf8').split('\n')
  const labels=lines.filter(row=>row.split('|')[3]?.includes('335257856')).map(row=>row.split('|')[2])
  const views:{id:string;label:string}[]=JSON.parse(readFileSync('qa/collegeViews.json','utf8'))
  const signs=views.filter(p=>p.id.startsWith('road-796244894-')).map(p=>p.label)
  assert.equal(labels.length,1)
  assert.equal(signs.length,2)
  for(const name of [...labels,...signs])assert.match(name,/Гоголя, 62/)
})
