// A link belongs to a member through a code that does not reveal the member ID.
// One row per invited member, `<member>-ref`: memberId is the inviter, date the
// sign-up time, ready becomes true after an hour of play.
// profile holds all play seconds and the time of the last report.
const hour = 3600
const week = 7 * 86400000
const referralCode = /^[a-f0-9]{10}$/
const reportGap = 300

export const rowOf = member => member + '-ref'

async function codeFor(member) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zp-ref:' + member)))
  return [...digest.slice(0, 5)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

export const codeKey = async member => 'zp-ref-' + await codeFor(member)

/** The member's own code, reserved on first use. */
export async function codeOf(store, member) {
  const code = await codeFor(member)
  const key = 'zp-ref-' + code
  if (!await store.get(key)) await store.insertIfAbsent(key, {kind: 'referral-code', memberId: member})
  return code
}

/** Called only when the account row has just been created, so old players never count. */
export async function join(store, member, code, now = Date.now()) {
  if (typeof code !== 'string' || !referralCode.test(code)) return
  const inviter = (await store.get('zp-ref-' + code))?.memberId
  if (!inviter || inviter === member) return
  await store.insertIfAbsent(rowOf(member), {kind: 'referral', memberId: inviter, date: now, ready: false,
    profile: {seconds: 0, at: now}})
}

/** Whether this member came through a link, so the game reports play time. */
export async function counting(store, member) {
  return !!await store.get(rowOf(member))
}

/** Adds reported play time. A client can never add more than the time that has really passed. */
export async function play(store, member, seconds, now = Date.now()) {
  const row = await store.get(rowOf(member))
  if (!row) return true
  const passed = Math.max(0, (now - row.profile.at) / 1000)
  const total = Math.round(row.profile.seconds + Math.min(seconds, reportGap, passed))
  await store.save(rowOf(member), {kind: 'referral', memberId: row.memberId, date: row.date, ready: total >= hour,
    profile: {seconds: total, at: now}})
  return false
}

/** Counts a browser that opened a link. Eight rows share the count, so two simultaneous
 * visitors rarely overwrite each other and the collection does not grow with visits. */
export async function open(store, code, shard = Math.floor(Math.random() * 8)) {
  if (typeof code !== 'string' || !referralCode.test(code)) return
  const inviter = (await store.get('zp-ref-' + code))?.memberId
  if (!inviter) return
  const key = 'zp-ref-opens-' + code + '-' + shard
  const row = await store.get(key)
  await store.save(key, {kind: 'referral-opens', memberId: inviter, date: (row?.date ?? 0) + 1})
}

const count = rows => ({joined: rows.length, played: rows.filter(row => row.ready).length})

export async function invited(store, member) {
  return count(await store.referrals(member))
}

/** The owner's report: everyone whose link was opened or brought a player, best first, and the totals. */
export async function report(store, now = Date.now(), limit = 30) {
  const [joined, opens] = await Promise.all([store.referrals(), store.referralOpens?.() ?? []])
  const summary = (rows, visits) => ({
    opened: visits.reduce((sum, row) => sum + row.date, 0),
    ...count(rows),
    active: rows.filter(row => row.profile.seconds > 0 && now - row.profile.at < week).length,
    seconds: rows.reduce((sum, row) => sum + row.profile.seconds, 0),
  })
  const rows = Map.groupBy(joined, row => row.memberId), visits = Map.groupBy(opens, row => row.memberId)
  const list = [...new Set([...rows.keys(), ...visits.keys()])]
    .map(member => ({member, ...summary(rows.get(member) ?? [], visits.get(member) ?? [])}))
    .sort((a, b) => b.played - a.played || b.joined - a.joined || b.opened - a.opened).slice(0, limit)
  const people = await Promise.all(list.map(async ({member, ...counts}) =>
    ({nickname: (await store.get(member))?.profile?.nickname ?? '', ...counts})))
  return {total: summary(joined, opens), people}
}
