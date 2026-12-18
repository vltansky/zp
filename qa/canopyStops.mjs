import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {canopyStops} from './walkGaps.ts'

const [sections,file,...views]=process.argv.slice(2)
assert.ok(file&&views.length,'Pass gapCandidates.json, output JSON and one or more camera lists')
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const stops=canopyStops(read(sections),views.flatMap(read))
assert.ok(stops.every(({x,z})=>Number.isFinite(x)&&Number.isFinite(z)))
writeFileSync(file,JSON.stringify(stops))
