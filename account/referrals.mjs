// A link belongs to a member through a code that does not reveal the member ID.
// One row per invited member, `<member>-ref`: memberId is the inviter, date the
// sign-up time, ready becomes true after ten active minutes.
// profile holds all play seconds and the time of the last report.
import {entitlement, qualifyingSeconds} from '../src/referralRewards.ts'
import {reserveBrowser} from './guestReferral.mjs'
import {blockedChat, sharesContact} from '../src/chatFilter.ts'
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
export async function join(store, member, code, now = Date.now(), guest) {
  if (typeof code !== 'string' || !referralCode.test(code)) return 'invalid'
  const inviter = (await store.get('zp-ref-' + code))?.memberId
  if (!inviter) return 'unknown'
  if (inviter === member) return 'self'
  if (!await reserveBrowser(store,guest)) return 'duplicate'
  const inserted = await store.insertIfAbsent(rowOf(member), {kind: 'referral', memberId: inviter, date: now, ready: false,
    profile: {seconds: 0, at: now}})
  return inserted ? 'credited' : 'duplicate'
}

/** Whether this member came through a link, so the game reports play time. */
export async function counting(store, member) {
  return !!await store.get(rowOf(member))
}

/** Adds reported play time. A client can never add more than the time that has really passed. */
export async function play(store, member, seconds, now = Date.now()) {
  const row = await store.get(rowOf(member))
  if (!row) return {done: true}
  const passed = Math.max(0, (now - row.profile.at) / 1000)
  const total = row.profile.seconds + Math.min(seconds, reportGap, passed)
  const qualifiedAt = row.profile.qualifiedAt ?? (row.profile.seconds < qualifyingSeconds && total >= qualifyingSeconds ? now : undefined)
  await store.save(rowOf(member), {kind: 'referral', memberId: row.memberId, date: row.date, ready: total >= qualifyingSeconds,
    profile: {seconds: total, at: now, ...(qualifiedAt && {qualifiedAt})}})
  // Report crossings after persistence, never on every two-minute heartbeat.
  const referral = total >= qualifyingSeconds && row.profile.seconds < qualifyingSeconds ? 'qualified'
    : total > 0 && !row.profile.seconds ? 'active' : undefined
  return {done: false, referral}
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

export async function opened(store, code) {
  const shards = await Promise.all(Array.from({length: 8}, (_,i) => store.get('zp-ref-opens-' + code + '-' + i)))
  return shards.reduce((sum, row) => sum + (row?.date ?? 0), 0)
}

const count = rows => ({joined: rows.length, played: rows.filter(row => row.profile.seconds >= qualifyingSeconds).length})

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

// Preserve earned rewards if a friend later deletes their account. Keep the
// balance outside the editable profile and derive grants instead of adding
// hours on every visit. Only a play report can change the amount spent.
const rewardKey = member => member + '-vip'
/** Both rows of the balance, for account deletion. */
export const rewardKeys = member => [rewardKey(member), rewardKey(member) + '-usage']
// Only the private reward row can carry a one-time bonus. Both reads and
// usage must include it, even before the first referral milestone.
function pass(best, profile) {
  const {seconds, title} = entitlement(best)
  const bonus = profile?.bonusSeconds
  return {seconds: seconds + (Number.isSafeInteger(bonus) && bonus > 0 ? bonus : 0), title}
}

export async function balance(store, member, played, now = Date.now()) {
  const key = rewardKey(member)
  const row = await store.get(key)
  const best = Math.max(played, row?.profile.best ?? 0)
  const {seconds, title} = pass(best, row?.profile)
  if (!seconds) return {remaining: 0}
  const spent = (await store.get(key + '-usage'))?.profile.spent ?? 0
  if (best !== row?.profile.best) {
    await store.save(key, {kind: 'referral-vip', memberId: member, profile: {...row?.profile, best, at: row?.profile.at ?? now}})
  }
  return {remaining: title ? 0 : seconds - spent, title}
}

export async function spend(store, member, seconds, now = Date.now(), manual) {
  const key = rewardKey(member)
  const row = await store.get(key)
  if (!row) return
  const {best} = row.profile
  const {spent, at} = (await store.get(key + '-usage'))?.profile ?? {spent: 0, at: row.profile.at}
  const grant = pass(best, row.profile)
  if (grant.title || await manual?.()) return
  if (spent >= grant.seconds) return 0
  const used = Math.min(seconds, reportGap, Math.max(0, (now - at) / 1000), grant.seconds - spent)
  if (used) await store.save(key + '-usage', {kind: 'referral-usage', memberId: member, profile: {spent: spent + used, at: now}})
  return Math.max(0, grant.seconds - (spent + used))
}

// Only the first crossing counts. Older rows have no reliable crossing date.
export async function leaders(store, member, now = Date.now()) {
  const monday = Math.floor((now + 3 * 86400000) / week) * week - 3 * 86400000
  const totals = new Map()
  for (const {memberId, profile} of await store.referrals()) {
    const row = totals.get(memberId) ?? {memberId, score: 0, played: 0}
    if (profile.seconds >= qualifyingSeconds) row.played++
    if (profile.qualifiedAt >= monday && profile.qualifiedAt <= now) row.score++
    totals.set(memberId, row)
  }
  const ranked = [...totals.values()].filter(row => row.score).sort((a,b) => b.score - a.score || a.memberId.localeCompare(b.memberId))
  const top = await Promise.all(ranked.slice(0,10).map(async ({memberId, score, played}) => {
    const nickname = (await store.get(memberId))?.profile?.nickname || ''
    return {nickname: nickname.includes('@') || blockedChat(nickname) || sharesContact(nickname) ? '' : nickname, score, title: entitlement(played).title}
  }))
  return {top, rank: ranked.findIndex(row => row.memberId === member) + 1, score: totals.get(member)?.score ?? 0}
}
