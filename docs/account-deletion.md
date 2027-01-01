# Account deletion

Google Play requires apps with accounts to offer deletion [in the app and through a web link](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en). The button shows only while the site adapter supports it. Until the contact in `accountPage.mjs` is filled in, the public page sends players who cannot sign in to the private form at `/zp/security/`. The player-facing promise is in the [privacy policy draft](privacy-policy.md).

## What the player sees

- **In the game:** account window → «Видалити обліковий запис» → a second screen that lists what goes and needs a tick. Afterwards the game signs out and continues as a guest. Each cloud photo also has its own delete button.
- **On the web:** `/zp/account-deletion/` from `accountPage.mjs`. Its button opens `/zp/?account=delete`, which asks a guest to sign in and then shows the same screen.
- **After a failure:** the account stays closed, and the game offers to finish the deletion the next time it opens.

## What is deleted

| Data | How |
| --- | --- |
| Profile, progress, start point, invitation code, cloud photos and their links | every row whose `memberId` is the player, and the rows below that one of the two stores cannot list |
| Public link tokens, invitation code, VIP balance | by their IDs: from the photos' `-share-` rows, `codeKey` and `rewardKeys` |
| Photo files | Wix Media, permanently, before the rows that name them |
| Who invited this player | row `<member>-ref`. The inviter's total drops by one |
| Players this person invited | their `-ref` rows, because those name the deleted player |
| Admin or VIP role | the address in `zp-roles` |
| Sign-in and email | Wix member, then the Wix contact |
| This browser | keys `zp-member:<member>:*`. Guest progress and the local album stay |

A new kind of row about a player must carry the player's ID in `memberId`. Accounts created since 1 January 2027 live in D1, whose worker lists by member only photos, invited players and link openings. Any other kind also needs its ID in `deleteAccount.mjs`. Otherwise deletion misses it.

Before anything is removed, `canRemove` asks Wix to delete a member and a contact that do not exist. A refused permission stops the deletion with the account untouched.

Play statistics stay. They hold a hash of the member ID, and the ID is gone.

Measured with `zp_account`: way `delete`, step `ok` or `fail` with the HTTP status as the reason.

`account/deleteAccount.mjs` first replaces the profile with a `deleted` marker. Saves, uploads and sign-ins from other tabs then get 410 instead of bringing the data back. The Wix member goes last, because without it the player cannot ask again. A final sweep removes the marker and anything a request already in flight has left.

Not covered: change requests. They hold no member ID, so someone has to remove them by hand when a player writes in.

An address in `owners` cannot delete its account, so the site does not lose its only role manager.

## Site adapter, `vltansky/vltansky.com`

`canRemove`, `removeMember`, `store.owned` and `media.remove` are in `hosting/wix-accounts/src/pages/api/zp/account/[...route].ts`, with D1 in `src/account-store.mjs`. Without the last three the game offers nothing, so removing `removeMember` there hides the button again.

## To confirm with a throwaway account

Use one with a photo, a public link and an invitation. The Wix documentation leaves these open:

- whether the site's app may delete members and contacts;
- whether deleting a photo file that is already gone gives an error, which would block a retry;
- whether `/api/auth/logout` still works right after the member is deleted.

Then check in the Wix dashboard that the member, contact, rows and files are gone, and sign in again: the account must be empty. Enter the public page in Play Console under Data safety.

Checks: `node --test qa/accountDeletion.spec.ts` for the server and `node qa/accountDeletion.mjs` for the window.
