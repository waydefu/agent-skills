# Security policy

Development baseline; no stable supported release is claimed yet. Report vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/waydefu/agent-skills/security/advisories/new) (enabled as of 2026-12-08). Do not include secrets, private transcripts or exploitable details in public Issues/PRs. Maintainer review determines remediation and disclosure timing; no guaranteed response SLA.

Scope: plugin manifests, hooks, runtime scripts, dependencies and integrations.

Installed hooks run without a prompt on each session start, resume, clear, compaction and fork, and on each subagent start. They run `node hooks/session-start.mjs`, which reads `hooks/bootstrap.txt` or `hooks/worker.txt` and prints it as context. They make no network request and write no file. Review both text files before enabling the plugin. External packages have their own disclosure channels. Review supply-chain pins, least privilege and workspace boundaries; no automatic telemetry, credentials forwarding or global installation. See [governance setup](docs/governance/SETUP.md).