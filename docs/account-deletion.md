# Account deletion

Google Play requires apps with accounts to offer deletion [in the app and through a web link](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en). The game side is built. It stays hidden until the site adapter supports it, and the public page is not built until the contact is filled in. The player-facing promise is in the [privacy policy draft](privacy-policy.md).

## What the player sees

- **In the game:** account window → «Видалити обліковий запис» → a second screen that lists what goes and needs a tick. Afterwards the game signs out and continues as a guest. Each cloud photo also has its own delete button.
- **On the web:** `/zp/account-deletion/` from `accountPage.mjs`. Its button opens `/zp/?account=delete`, which asks a guest to sign in and then shows the same screen.
- **After a failure:** the account stays closed, and the game offers to finish the deletion the next time it opens.

## What is deleted

| Data | How |
| --- | --- |
| Profile, progress, start point, invitation code, cloud photos and their links | every row whose `memberId` is the player, found by one query |
| Photo files | Wix Media, permanently, before the rows that name them |
| Who invited this player | row `<member>-ref`. The inviter's total drops by one |
| Players this person invited | their `-ref` rows, because those name the deleted player |
| Admin or VIP role | the address in `zp-roles` |
| Sign-in and email | Wix member, then the Wix contact |
| This browser | keys `zp-member:<member>:*`. Guest progress and the local album stay |

A new kind of row about a player must carry the player's ID in `memberId`. Otherwise deletion misses it.

`account/deleteAccount.mjs` first replaces the profile with a `deleted` marker. Saves, uploads and sign-ins from other tabs then get 410 instead of bringing the data back. The Wix member goes last, because without it the player cannot ask again. A final sweep removes the marker and anything a request already in flight has left.

Not covered: change requests. They hold no member ID, so someone has to remove them by hand when a player writes in.

An address in `owners` cannot delete its account, so the site does not lose its only role manager.

## Site adapter, `vltansky/vltansky.com`

Change `hosting/wix-accounts/src/pages/api/zp/account/[...route].ts` and add `@wix/crm`. All three functions are needed. Without any of them the game offers nothing.

```ts
// Next to confirmedEmail.
// Wix keeps a contact with the email after its member is gone, and refuses to delete it before.
async removeMember(id: string) {
  const {contactId} = await auth.elevate(members.getMember)(id, {fieldsets: ['FULL']})
  await auth.elevate(members.deleteMember)(id)
  if (!contactId) return
  try {
    await auth.elevate(contacts.deleteContact)(contactId)
  } catch (error) {
    console.error('Delete this Wix contact by hand', contactId, error instanceof Error ? error.name : 'Error')
  }
},
// In store. Rows must keep their `_id`.
async owned(member: string) {
  return queryAll({memberId: member})
},
// In media. Without `permanent` the photos would stay in the Media Manager's trash.
async remove(ids: string[]) {
  for (let i = 0; i < ids.length; i += 1000) {
    await auth.elevate(files.bulkDeleteFiles)(ids.slice(i, i + 1000), {permanent: true})
  }
},
```

## Before players see it

1. Fill `contact` in `accountPage.mjs`: the developer name as on Google Play and a public address for requests.
2. Release the game with this code, then the adapter. The button appears by itself.
3. Test with a throwaway account that has a photo, a public link and an invitation. The Wix documentation leaves these open:
   - whether the site's app may delete members and contacts;
   - whether deleting a photo file that is already gone gives an error, which would block a retry;
   - whether `/api/auth/logout` still works right after the member is deleted.
4. Check in the Wix dashboard that the member, contact, rows and files are gone. Sign in again: the account must be empty.
5. Open the page signed out and enter it in Play Console under Data safety.

Checks: `node --test qa/accountDeletion.spec.ts` for the server and `node qa/accountDeletion.mjs` for the window.
