import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {test} from 'node:test'

// The ZNU campus fence (institutionPlan.ts) closes one side of the 24-А / 22 gap.
test('review retains both sides of the 558 leads, with local evidence and no automatic openings',()=>{
  const report=execFileSync(process.execPath,['qa/passageCandidates.mjs','--review'],{encoding:'utf8'})
  const [header,...rows]=report.trim().split('\n').map(line=>line.split('\t'))
  // Епіцентр К (199519505, restored with the 2016 ruins, data/ruins.json)
  // adds 13 service-road stubs at its loading walls. The Borodinskyi
  // extension adds 40 gap leads beyond the old north and west seams.
  assert.equal(rows.length,558)
  assert.ok(rows.every(row=>row.length===header.length))
  for(const [kind,total] of [['gap',440],['stub',89],['pair',29]] as const){
    assert.equal(rows.filter(row=>row[0]===kind).length,total)
  }
  const group=(key:string)=>rows.filter(row=>row[1]===key)
  // 171 also owns a distant three-bay arch. Only the physical connector
  // at the neighbouring wing should account for this candidate.
  const spans=rows.filter(row=>row[11].includes('covered gap'))
  assert.deepEqual(spans.map(row=>row[1]),['91461846/92417267'])
  const metal=group('163553678/163553722')
  assert.equal(metal.length,3)
  assert.ok(metal.every(row=>row[11].includes('parallel ends')))
  assert.equal(group('5674897')[0][11],'omitted footprint')
  assert.ok(group('680080215')[0][11].includes('portal'))
  assert.ok(!group('162939758')[0][11].includes('portal'))
  assert.ok(!group('312042813')[0][11].includes('portal'))
  assert.ok(group('199519505').every(row=>row[0]==='stub'&&row[5]==='service'&&row[11]==='inspect'))
})
