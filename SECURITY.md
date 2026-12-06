# Security

Please report vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/Meged-Solutions/screenshot-to-webhook-gateway/security/advisories/new), not in public issues.

Include what is affected, how to reproduce it, and the impact you see. Never include real tokens or credentials: replace them with `<redacted>`.

If a token or credential of yours has leaked:

- **A bearer token:** add its token id to `REVOKED_TOKEN_IDS`, run `npm run sync-vercel-env`, and redeploy.
- **The signing secret:** generate a new `WEBHOOK_SIGNING_SECRET` (this revokes every token), sync, redeploy, and issue new tokens.
- **An Airtable or other service token:** revoke it at the service, create a new one, and update `.env.local` and Vercel.

## If something sensitive was pushed to this repo

A push to a public repository is public at once: clones, forks, pull request refs and GitHub's caches keep it even after the commit is gone. Removing it never makes a secret safe again, so the order matters.

1. **Rotate first.** Revoke the leaked token or secret at its service and create a new one (see the list above). Do this before anything else, even before telling anyone.
2. **Remove it from history.** Rewrite the affected commits with [git filter-repo](https://github.com/newren/git-filter-repo) (for example `git filter-repo --replace-text replacements.txt`, or `--invert-paths --path <file>` for a whole file), then force-push. `main` refuses force pushes, so a repository admin has to lift the rule for the push and turn it back on right after.
3. **Ask GitHub to purge cached views.** Follow [removing sensitive data from a repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository). It covers contacting GitHub Support to drop cached views and pull request refs.
4. **Tell anyone with a clone** to re-clone instead of pulling, so the old commits don't come back.

Personal data that is not a credential (an email, a phone number, a local path) follows steps 2 to 4.

## How leaks are caught

- **Before a push:** a git pre-push hook in `.githooks/` runs `npm run check:hygiene` and, when [gitleaks](https://github.com/gitleaks/gitleaks) is installed, a secret scan of the whole history. A failed check stops the push. Turn it on once per clone with `git config core.hooksPath .githooks`. It is opt-in on purpose: nothing runs during `npm install`, and the hook has no dependencies.
- **On GitHub:** push protection rejects pushes that contain known token formats, and secret scanning (including generic patterns such as private keys and passwords) alerts on anything that got through.
- **In CI:** every pull request and every push to `main` runs the hygiene check and gitleaks over the full history.

The hygiene check blocks real email addresses, real `vercel.app` hosts, real-looking Airtable ids, home folder paths, international phone numbers, and tracked env, `.vercel/` or key files.
