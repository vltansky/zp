// A link belongs to a member through a code that does not reveal the member ID.
// One row per invited member, `<member>-ref`: memberId is the inviter, date the
// sign-up time, ready becomes true after an hour of play.
const hour = 3600
const referralCode = /^[a-f0-9]{10}$/
const reportGap = 300

const rowOf = member => member + '-ref'

/** The member's own code, reserved on first use. */
export async function codeOf(store, member) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zp-ref:' + member)))
  const code = [...digest.slice(0, 5)].map(byte => byte.toString(16).padStart(2, '0')).join('')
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

/** Whether this member was invited and still has less than an hour of play. */
export async function counting(store, member) {
  const row = await store.get(rowOf(member))
  return !!row && !row.ready
}

/** Adds reported play time. A client can never add more than the time that has really passed. */
export async function play(store, member, seconds, now = Date.now()) {
  const row = await store.get(rowOf(member))
  if (!row || row.ready) return true
  const passed = Math.max(0, (now - row.profile.at) / 1000)
  const total = row.profile.seconds + Math.min(seconds, reportGap, passed)
  const ready = total >= hour
  await store.save(rowOf(member), {kind: 'referral', memberId: row.memberId, date: row.date, ready,
    profile: {seconds: Math.round(total), at: now}})
  return ready
}

const count = rows => ({joined: rows.length, played: rows.filter(row => row.ready).length})

export async function invited(store, member) {
  return count(await store.referrals(member))
}

/** Everyone who brought at least one player, best first. */
export async function inviters(store, limit = 30) {
  const groups = Map.groupBy(await store.referrals(), row => row.memberId)
  const list = [...groups].map(([member, rows]) => ({member, ...count(rows)}))
    .sort((a, b) => b.played - a.played || b.joined - a.joined).slice(0, limit)
  return Promise.all(list.map(async ({member, ...counts}) =>
    ({nickname: (await store.get(member))?.profile?.nickname ?? '', ...counts})))
}
