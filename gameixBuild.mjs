import assert from 'node:assert/strict'
import {readdir, stat} from 'node:fs/promises'
import {join, relative} from 'node:path'

const root = 'dist-gameix'
const rootFiles = new Set(['index.html', 'asset-cache.js', 'manifest.webmanifest', 'credits.txt', 'portal.jpg'])
const asset = /^assets\/[\w.-]+\.(?:bin|css|hdr|js|jpg|mp3|png|svg|webp)$/
const files = await readdir(root, {recursive:true, withFileTypes:true})
let bytes = 0
let count = 0
for (const entry of files) {
  const path = join(entry.parentPath, entry.name)
  const name = relative(root, path)
  if (entry.isDirectory() && name === 'assets') continue
  assert.ok(entry.isFile() && (rootFiles.delete(name) || asset.test(name)), 'Unexpected Gameix output: '+name)
  count++
  bytes += (await stat(path)).size
}
assert.equal(rootFiles.size, 0, 'Missing Gameix files: '+[...rootFiles].join(', '))
console.log(`Gameix web build: ${bytes.toLocaleString('en-US')} bytes across ${count} files`)
// Use decimal MB so the upload fits even if the platform counts 50,000,000 bytes.
assert.ok(bytes < 50_000_000, 'Gameix build exceeds the 50 MB budget')
assert.ok(count <= 999, 'Gameix build exceeds the 999-file budget')
