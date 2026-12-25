# CI gate

MCP and hooks help agents comply. CI makes the contracts mandatory, whatever wrote the code.

## Copy the command line into your repository

The `unbent` command line ships inside the extension as a single file with no dependencies. Copy it into your repository once, for example as `tools/unbent.js`:

```bash
mkdir -p tools
cp "$(ls -d ~/.vscode/extensions/unbentai.unbent-* | sort -V | tail -1)/dist/cli.js" tools/unbent.js
git add tools/unbent.js
```

Update the copy when you update the extension.

## Or let Unbent write it

```bash
unbent ci init github --copy-cli       # also: gitlab, azure, bitbucket, circleci, pre-commit
```

writes the workflow below for your CI system: the gate on every pull request, and on a release tag
the gate against the previous tag and a signed evidence bundle kept with the build. `--copy-cli` copies
the command line to `tools/unbent.js`. Existing files are left alone (`--force` replaces them); GitLab,
Bitbucket and CircleCI get a file to include or merge, as they read a single configuration.

## Before each commit

```bash
unbent hooks install          # a git pre-commit hook
unbent ci init pre-commit     # or: a hook for the pre-commit framework
```

`unbent precommit` checks what is staged, in seconds: Unbent errors in the components the staged files
belong to, contracts loosened since `HEAD` with no owner's approval, and secrets in the lines being
added (the patterns the evidence ledger redacts; mark a false alarm with `unbent: allow-secret` on its
line). `--verify` also runs the touched components' verification. A failed check stops the commit;
`git commit --no-verify` skips it once. The hook does not replace one you already have.

## Add the workflow

For GitHub Actions:

```yaml
# .github/workflows/architecture.yml
name: architecture
on: [pull_request]
jobs:
  unbent:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - name: Unbent contracts
        run: node tools/unbent.js validate .
```

`unbent validate` exits 1 on any error. With `--strict` it also fails on warnings, such as UNBENT-032 drift. `--format json` gives machine-readable output.

## Contract governance

An agent that cannot satisfy a contract could loosen it, through a shell command the hooks do not see.
Add this step so CI catches it:

```yaml
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }          # the base branch must be available
      - name: No contract loosened without an owner's approval
        run: node tools/unbent.js contracts check --base origin/${{ github.base_ref }}
```

It classifies every contract change since the base as loosening, tightening or neutral, and fails on a
loosening that no owner approved. An owner approves the contract as it now is:

```bash
unbent contracts approve payments --by alice --note "LLM summaries, reviewed in ARCH-31"
git add .unbent-approvals.jsonl
```

The approval is bound to the contract's exact content: change it again and it needs a new approval.

**Who may approve comes from the baseline**, not from the change. The owners are read from the contract
as it was at `--base`, so a change that rewrites `owners:` cannot appoint its own approver. A new
component uses the owners it is created with.

**Signed approvals are bound to people.** Each owner creates a key and registers it under their name:

```bash
unbent keygen --as alice          # private key in ~/.config/unbent, public key + owner in .unbent/trusted-keys/
git add .unbent/trusted-keys && git commit -m "Trust alice's key"
```

Keys and owners also count from the baseline: a key added in the same change is not trusted yet. A
signature must verify, and the key must belong to the approver named in the approval. With
`--require-signed`, unsigned approvals and approvers with no registered key do not count.

## The release gate

Hooks guard an agent's session; the gate checks the result. `unbent gate` is the one command a
pull request or release needs:

```yaml
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - name: Unbent gate
        run: node tools/unbent.js gate . --base origin/${{ github.base_ref }}
```

From git it works out every file that changed since the merge base with `--base` (commits, staged and
unstaged changes, new files), and then:

1. runs the **full** verification, itself, now, of every component whose files or contract changed, and
   of every component that depends on one of them (directly or indirectly), since its evidence was
   bound to that dependency's code; no earlier verification or claim counts;
2. fails on component code that belongs to no component;
3. runs `contracts check` against the base (owners and trusted keys as of the base);
4. checks the evidence ledger's chain (with `--require-signed`, every record must be signed by a
   trusted key);
5. checks protected files (CI workflows, hook settings, the policy; see
   [Policy and interventions](governance.md#protected-files)): each one changed needs a policy owner's
   approval of its new content. Without owners at the base this is a warning; with owners, or in
   strict mode, a failure.

Evidence is bound to a component's whole tree: its own code and contract, the lockfiles in the
repository (`package-lock.json`, `uv.lock`, `poetry.lock` and the like) and, recursively, the
components it may depend on. Change any of them and earlier evidence no longer counts.

It exits 1 on any problem and lists them; `--json` prints the full report. It also records
its result in the ledger.

## Keep the evidence with the release

In the release job, after the gate, write a signed evidence bundle and attach it to the release:

```yaml
      - name: Evidence bundle
        env:
          UNBENT_SIGNING_KEY: ${{ runner.temp }}/release-key.pem
        run: |
          echo "${{ secrets.UNBENT_RELEASE_KEY }}" > "$UNBENT_SIGNING_KEY"
          node tools/unbent.js evidence bundle --release ${{ github.ref_name }} --out unbent-evidence.json
      - uses: actions/upload-artifact@v4
        with: { name: unbent-evidence, path: unbent-evidence.json }
```

Anyone can check it later, without the repository, with the release signer's public key:
`unbent evidence verify-bundle unbent-evidence.json --key release-signer.pem --require-signed`.
See [Engineering assurance](assurance.md#release-evidence).

## Run component checks in CI

To also run a component's checks:

```bash
node tools/unbent.js verify intent-router .   # exits 1 if any check fails
```

The checks run the `run:` commands from the contract, so the CI job needs the same tools those commands use (for example Python and `uv`).
