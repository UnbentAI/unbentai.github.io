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

## Run component checks in CI

To also run a component's checks:

```bash
node tools/unbent.js verify intent-router .   # exits 1 if any check fails
```

The checks run the `run:` commands from the contract, so the CI job needs the same tools those commands use (for example Python and `uv`).
