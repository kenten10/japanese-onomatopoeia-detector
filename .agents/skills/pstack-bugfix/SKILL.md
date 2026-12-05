---
name: pstack-bugfix
description: "Run a reproduce-first bug-fix trial in japanese-onomatopoeia-detector when the user explicitly requests $pstack-bugfix. Use ordinary application bugs only; do not invoke for security exploit work, feature work, or releases."
---

# pstack-style bug-fix pilot

This repository-local skill adapts the verification-first idea from [Lauren Tan's pstack bug-fix playbook](https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/poteto-mode/playbooks/bug-fix.md). It is not the full pstack plugin and requires no hooks, extra agents, or external services.

## Scope

- Use only when explicitly requested, and only in the `kenten10/japanese-onomatopoeia-detector` checkout. If the checkout cannot be identified as that project, stop.
- Stay in this checkout. Do not explore neighboring folders, other repositories, accounts, credentials, or shared configuration. Use synthetic or public inputs with no company information.
- Do not install tools or dependencies, or use external services, unless separately authorized. Use the project's existing tools. No commits, pushes, PRs, deployments, or merges unless separately requested.

## Steps

1. Identify the expected result and actual symptom. Find the existing test command in the repository. Reproduce the ordinary bug on the surface where it occurs, using a minimal input. For a UI symptom, exercise the actual UI when available rather than treating a unit test as equivalent.
2. Add the smallest useful regression test when practical. Run it on unchanged application code and confirm it fails for the expected behavioral reason, not for a setup error. Otherwise record the specific before-fix reproduction and its limitation. If you cannot reproduce it, report the missing evidence instead of guessing at a patch.
3. Isolate the cause using observed behavior. Make the smallest application change that the evidence supports; avoid unrelated cleanup.
4. Rerun the same test or reproduction with the same input and conditions. Also run relevant existing checks if available. If a check is unavailable or inconclusive, say so instead of marking it passed.
5. Report the cause, changed files, check commands, before/after results, and anything still unverified. Do not claim a successful pilot without both before and after evidence.
