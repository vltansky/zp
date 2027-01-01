import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {test} from 'node:test'

// The ZNU campus fence (institutionPlan.ts) closes one side of the 24-А / 22 gap.
test('review retains both sides of the 867 leads, with local evidence and no automatic openings',()=>{
  const report=execFileSync(process.execPath,['qa/passageCandidates.mjs','--review'],{encoding:'utf8'})
  const [header,...rows]=report.trim().split('\n').map(line=>line.split('\t'))
  // Епіцентр К (199519505, restored with the 2016 ruins, data/ruins.json)
  // adds 13 service-road stubs at its loading walls.
  assert.equal(rows.length,867)
  assert.ok(rows.every(row=>row.length===header.length))
  for(const [kind,total] of [['gap',673],['stub',142],['pair',52]] as const){
    assert.equal(rows.filter(row=>row[0]===kind).length,total)
  }
  const group=(key:string)=>rows.filter(row=>row[1]===key)
  // Both wings of Ladozka 18-Б postdate the survey. Only the two ends
  // facing the older 18-А remain as references to the missing footprint.
  assert.equal(group('909386605/909386606').length,0)
  assert.deepEqual(group('310983652/909386606').map(row=>row[11]),['omitted footprint','omitted footprint'])
  // Both ends of the single-storey pharmacy entrance at Dniprovske Shose 4/15
  // had been counted as joints between residential blocks.
  assert.equal(group('117348332/338852440').length,0)
  // The two ranges on Dniprovski Porohy 29-А are garages, not housing.
  assert.equal(group('475887378/475887381').length,0)
  // Both projections of the joint at Istorychna 43 / 45 require review.
  // An unfinished shell (#796) is not evidence of a passage.
  assert.deepEqual(group('311086243/311086689').map(row=>[row[0],row[11],row[12]]),[
    ['gap','inspect','unconfirmed'],['gap','inspect','unconfirmed']
  ])
  // Both ends of the 53-А / 53 gap are single-storey kiosks (#273).
  assert.equal(group('878954818/1430908333').length,0)
  // 171 also owns a distant three-bay arch. Only the physical connector
  // at the neighbouring wing should account for this candidate.
  const spans=rows.filter(row=>row[11].includes('covered gap'))
  assert.deepEqual(spans.map(row=>row[1]),['91461846/92417267'])
  // Each short link to the central wing at 153 now exposes a gap.
  for(const wing of [164367169,164367174]){
    const link=group(wing+'/164367202')
    assert.equal(link.length,1)
    assert.equal(link[0][11],'portal')
    assert.match(link[0][12],/153 twin drives/)
  }
  assert.deepEqual(group('164367202').map(row=>[row[0],row[11]]),[['pair','portal']])
  // Opening the side passage at 153 exposes one previously blocked midpoint.
  const side=group('164367169/1297695760')
  assert.equal(side.length,2)
  assert.deepEqual(side.filter(row=>row[11].includes('portal')).map(row=>row[7]),['1122.90'])
  const metal=group('163553678/163553722')
  assert.equal(metal.length,3)
  assert.ok(metal.every(row=>row[11].includes('parallel ends')))
  assert.equal(group('5674897')[0][11],'omitted footprint')
  assert.ok(group('680080215')[0][11].includes('portal'))
  assert.ok(!group('162939758')[0][11].includes('portal'))
  assert.ok(!group('312042813')[0][11].includes('portal'))
  assert.ok(group('199519505').every(row=>row[0]==='stub'&&row[5]==='service'&&row[11]==='inspect'))
})
