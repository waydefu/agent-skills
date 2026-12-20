# Public or private

Decide the audience before the profile. The owner decides; never change visibility or pick a licence silently.

| Audience | Who may use the code | Licence file |
| --- | --- | --- |
| open-source | anyone, under the licence | full text of an owner-chosen licence |
| source-visible (public, rights kept) | GitHub users may view and fork; no other right is granted | none; README says "All rights reserved" so the gap reads as a decision |
| private | people with access | none by default; README names the owner and who may use it |

A public repository without a licence is not open source: default copyright applies.

## Choosing a licence
MIT: short and permissive. Apache-2.0: permissive with a patent grant. GPL-3.0: distributed derivatives stay open; AGPL-3.0 extends that to network use. For prose and media, ask about a Creative Commons licence instead. Check first what the dependencies and copied assets allow: a copyleft component can decide the answer. Recommend one with the reason, then let the owner confirm. Fetch the exact text (`gh api licenses/mit --jq .body`), fill in year and holder, and do not write it from memory. This is not legal advice.

## What changes with the audience
| Topic | Public | Private |
| --- | --- | --- |
| Vulnerability reports | private vulnerability reporting: the owner enables it in settings, then SECURITY.md and the issue chooser link `/security/advisories/new`; `.github/VULNERABILITY_REPORT.yml` customises the form | feature not available; SECURITY.md names a private contact and the leaked-credential steps |
| Required fields in issue forms | block submission | not enforced; check the content during triage |
| Blank issues | off; people with write access still see the option | on is fine for a small team |
| Rulesets and protected branches | available on Free | need Pro, Team or Enterprise; on Free record "policy, not enforced" |
| Code scanning, secret scanning, push protection, dependency review | free | need a paid licence on an organization plan; otherwise run a local or CI scanner and say which |
| Dependabot alerts | available | available |
| Actions on standard runners | free | metered; keep one short job and cancel superseded runs |
| Collaborators on a personal account | write access; anyone can read | always write access, never read-only |
| Fork pull requests | untrusted: read-only token, no secrets | still review who can push and read secrets |
| CONTRIBUTING, code of conduct | CONTRIBUTING for open-source; code of conduct once outsiders take part | usually none; access and offboarding rules instead |

Plans change. Check the account's plan and the live setting before saying something is enforced.

## Private to public
Owner's explicit act, after every line has an answer:
1. Scan the whole history, not only the current files, for credentials, personal data and customer names. Revoke anything found; deleting the commit is not enough.
2. Read old issues, pull requests, comments and attachments, and Actions logs: they become visible too.
3. Check the commit author names and addresses (`git log --format='%an <%ae>' | sort -u`); they are published with the code. Confirm the right to publish every third-party file, then choose open-source or source-visible.
4. Switch templates from `private/` to `public/`. Right after the change, enable private reporting, secret scanning and the ruleset, and read them back.
5. Stars and watchers are erased, private forks are detached, push rulesets are disabled.

If the history cannot be cleaned, publish a new repository from a reviewed snapshot instead.

## Public to private
This does not take the code back: public forks and copies stay public, and a licence already granted stays granted. On Free, Pages is unpublished and rulesets stop; code scanning stops without a paid licence. Stars and watchers are erased. Repoint a custom domain first. Switch templates from `public/` to `private/`: the private report link stops working, so SECURITY.md needs a private contact.

Sources, read 2026-12-20: [licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository), [plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans), [rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets), [security features](https://docs.github.com/en/code-security/getting-started/github-security-features), [private reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository), [form schema](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-githubs-form-schema), [personal account access](https://docs.github.com/en/account-and-profile/reference/permission-levels-for-a-personal-account-repository), [visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility).
