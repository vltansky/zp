# Working through a queue

## Set the bounds

- Use the latest user instructions for priority, parallelism, allowed actions, time per investigation and usage ceiling. A ceiling is a limit, not a target. Do not inherit numbers from a previous run.
- Record the starting usage, window and reset time if a limit applies. “Use at most 20% from now” at 13% means a ceiling of 33% in that window. “Stop at 20% used” means 20% total. Check before dispatch, between batches and before expensive checks. Reserve headroom for in-flight work, releasing claims and reporting. If the meter disappears or resets, preserve prior spend and stop dispatching if the remaining allowance cannot be established.

## Refresh and select

1. Save an inventory outside the repository. The [review](../SKILL.md) command paginates open issues and comments and excludes PRs. Keep raw output private. A labels-only shortlist is provisional until text, comments and attachments have been reviewed.

   ```bash
   batch=$(mktemp -d)
   node skills/zp-github-issues/review.mjs > "$batch/review.json"
   gh api --paginate 'repos/vltansky/zp/issues?state=open&per_page=100' \
     --jq '.[] | select(.pull_request == null) | [.number, .updated_at, [.assignees[].login]] | @json' > "$batch/open.jsonl"
   ```

2. Refresh on resume or after a backlog reorganization. Match by current issue number, preserve the initial cohort and count new arrivals separately. Read each consolidated body as a checklist with the source report numbers. Check recent commits for previously addressed parts. Distinguish duplicates from separate problems at the same location. For approved merges, preserve evidence, source numbers and CMS markers in the survivor before closing duplicates. Review the changed survivor again.
3. Among reviewed, unclaimed candidates, prefer issues that can be fully resolved with direct evidence and a small reversible change. Break ties by impact and complexity. Separate those needing historical evidence, reproduction, shared-system changes or an owner decision. Keep security verdicts independent of effort and priority.
4. For a place, match the screenshot to the exact wall, landmark and camera angle. A car heading can differ from the camera direction. Follow [zp-place](../../zp-place/SKILL.md) and the [project's period rules](../../../AGENTS.md). Check the existing doors, tenants, passage and roof before replacing a generated building. When the evidence timebox expires, record the missing proof, release your claim and move on.

## Coordinate and land

- For authorized parallel work, give each independent fix its own worktree. One coordinator tracks the issue number, fingerprint, claim, base SHA, affected files, evidence, checks, commit and remaining work. Two workers on the same GitHub account look like one assignee. Reserve the number locally before [claiming](../SKILL.md#2-claim). A claim ends after four hours without an open pull request that names the issue, so renew it for longer work.
- Serialize changes to shared registries or data and integration into `main`. Run the [project checks](../../zp-verify/SKILL.md) for the actual scope. Use `pnpm qa:status` to distinguish a busy queue from a failure. Apply the low-risk exception in AGENTS.md only when eligible. Keep focused tests, `pnpm check --near` and matched before/after views for visible fixes. Compare failures against the base and report them. Never waive an observed failure as queue contention.
- Land each ready fix independently when authorized. Recheck the fingerprint for every referenced issue, review any intervening changes on `main` and rerun affected checks after overlap. Follow [the closure rules](../SKILL.md). Verify publication separately from push and issue state. Release only assignments acquired in this run when leaving work open.
- Reconcile GitHub against the starting list. Report completed fixes separately from duplicates, rejected issues and partial work. Include landed SHAs, verification gaps, deployment status, usage delta and the reason for stopping. For many visible fixes link a local before/after gallery keyed by issue and commit. Keep unrelated images from a shared commit out of each entry.
