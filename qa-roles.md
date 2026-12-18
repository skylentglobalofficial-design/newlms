# Five-role QA accounts

Run from the repository root in a private terminal. Check that `DATABASE_URL` targets the intended database and that `data-analytics` already exists. These commands are manual. Neither build nor startup runs them.

```sh
npx tsx scripts/qa-live-users.ts create --confirm
npx tsx scripts/qa-live-users.ts cleanup --confirm
```

Create prints five tab-separated email and password pairs to stdout once, after commit. Keep the terminal private and avoid output capture, CI logs and files. Running create again rotates all five passwords, invalidates old sessions and reset tokens, and returns the test employer to pending verification.

| Address at skylent.test | Access |
| --- | --- |
| qa-live-admin | Superadmin (database role `ADMIN`) |
| qa-live-teacher | Faculty assigned to Data Analytics |
| qa-live-recruiter | Recruiter for the pending QA employer |
| qa-live-student | Student enrolled in Data Analytics |
| qa-live-org | College admin for the QA college |

Use only test data. The superadmin has real privileges. Run cleanup promptly after testing. Cleanup targets the five exact accounts and the two reserved tenants, including dependent test data. Identity collisions, payments and shared tenant links stop the operation. Review the conflict before retrying.

If the host blocks the `tsx` runner’s IPC socket, use `node --import tsx scripts/qa-live-users.ts create --confirm` or the equivalent cleanup command.

## Local regression test

Use a fresh, disposable seeded PostgreSQL database and a local web build that proxies `/api` to its test API. With Playwright installed, set `NODE_ENV=test`, `DATABASE_URL` and `FRONTEND_URL` (both URLs on `127.0.0.1`). Run `node scripts/test-role-audit.mjs --confirm`. The test uses the CLI internally, keeps credentials in memory and cleans up its fixtures.
