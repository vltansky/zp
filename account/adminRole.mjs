import {badgeClaim,badgeFor} from '../src/adminBadge.ts'

// Rows of the admin-only accounts collection. Members' own rows start with a member ID.
const listRow = 'zp-admins'
const keyRow = 'zp-badge-key'
const curve = {name: 'ECDSA', namedCurve: 'P-256'}
const maxAdmins = 100

const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

export function cleanEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
}

export async function listAdmins(store) {
  const emails = (await store.get(listRow))?.profile?.emails
  return Array.isArray(emails) ? emails.map(cleanEmail).filter(Boolean) : []
}

/** Adds or removes one address. Returns undefined when the list is full. */
export async function setAdmin(store, email, admin) {
  const others = (await listAdmins(store)).filter(other => other !== email)
  if (admin && others.length >= maxAdmins) return undefined
  const emails = admin ? [...others, email].sort() : others
  await store.save(listRow, {kind: 'admins', profile: {emails}})
  return emails
}

// Created on first use, so there is no secret to configure. The private half
// never leaves the collection. Two first calls agree on whichever row was stored.
async function keys(store) {
  let row = await store.get(keyRow)
  if (!row) {
    const pair = await crypto.subtle.generateKey(curve, true, ['sign', 'verify'])
    const profile = {
      secret: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
      open: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)),
    }
    await store.insertIfAbsent(keyRow, {kind: 'badge-key', profile})
    row = await store.get(keyRow)
  }
  return row.profile
}

export const publicKey = async store => JSON.parse((await keys(store)).open)

/** A signed pass that the relay checks before it shows the badge to others. */
export async function badge(store, now = Date.now()) {
  const until = now + badgeFor
  const secret = await crypto.subtle.importKey('jwk', JSON.parse((await keys(store)).secret), curve, false, ['sign'])
  const sign = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, secret, new TextEncoder().encode(badgeClaim(until)))
  return until + '.' + base64url(new Uint8Array(sign))
}
