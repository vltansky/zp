import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'

test('the July 2016 courtyard playground at Sobornyi 151 retains its equipment', () => {
  const {sites, plans} = JSON.parse(readFileSync(new URL('../data/playgrounds.json', import.meta.url), 'utf8'))
  const site = sites.find(({id}: {id: string}) => id === 'mtm/151')
  assert.ok(site)
  assert.equal(site.estimated, true)
  assert.deepEqual(plans['mtm/151'].map(({kind}: {kind: string}) => kind), ['bridge', 'swing', 'ladder'])
})
