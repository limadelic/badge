# badge

<!-- badges-start -->

[![cukes](https://limadelic.github.io/badge/main/cukes/badge.svg?v=53217793755)](https://limadelic.github.io/badge/main/cukes/cucumber.json)

<!-- badges-end -->

A reusable CI badge unit. A project makes one badge per label in its test job, then calls one reusable workflow, `badge.yml`, once.

## Setup

1. Settings → Pages → Source: GitHub Actions.
2. Settings → Environments → `github-pages` → Deployment branches and tags: choose "Selected branches and tags", then add `main`, `*`, `*/merge` and `refs/pull/*/merge`, so PR merge refs can deploy. With gh, one command per name. `OWNER/REPO` is a placeholder: replace it with your owner and repo.

   ```sh
   gh api -X POST repos/OWNER/REPO/environments/github-pages/deployment-branch-policies -f name='main' -f type=branch
   gh api -X POST repos/OWNER/REPO/environments/github-pages/deployment-branch-policies -f name='*' -f type=branch
   gh api -X POST repos/OWNER/REPO/environments/github-pages/deployment-branch-policies -f name='*/merge' -f type=branch
   gh api -X POST repos/OWNER/REPO/environments/github-pages/deployment-branch-policies -f name='refs/pull/*/merge' -f type=branch
   ```

3. Caller job: see Use. It needs `uses: limadelic/badge/.github/workflows/badge.yml@stable` and `contents`, `pages`, `id-token` and `pull-requests` write permissions and `actions` read.

## Use

```yaml
name: CI

on:
  push:
    branches: ["**"]
  pull_request:
    types: [opened, reopened, synchronize, closed]
  delete:

permissions:
  contents: write
  actions: read
  pages: write
  id-token: write
  pull-requests: write

jobs:
  test:
    if: github.event_name != 'delete' && github.event.action != 'closed'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: ruby/setup-ruby@v1
        with:
          ruby-version: "3.3"
          bundler-cache: true

      - run: bundle exec cucumber --format progress --format json --out cucumber.json

      - id: cukes
        if: ${{ !cancelled() }}
        uses: limadelic/badge/cukes@stable
        with:
          json: cucumber.json

      - if: ${{ !cancelled() }}
        uses: limadelic/badge/make@stable
        with:
          label: cukes
          message: ${{ steps.cukes.outputs.message }}
          color: ${{ steps.cukes.outputs.color }}
          logo: cucumber
          files: cucumber.json

  badges:
    needs: [test]
    if: ${{ !cancelled() }}
    permissions:
      contents: write
      actions: read
      pages: write
      id-token: write
      pull-requests: write
    uses: limadelic/badge/.github/workflows/badge.yml@stable
    with:
      labels: cukes=cucumber.json
```

The repo needs a Gemfile with the tools that it runs (cucumber, rspec, rubocop, simplecov).

One `make` step per badge goes in the test job. `labels` has one line per badge, `label=linkfile`; the linkfile is what the badge links to and defaults to `badge.json`.

`make`'s `files` takes files and dirs, space separated. A dir is copied recursively under its own name, so `files: cover` puts `cover/index.html` at `<prefix><label>/cover/index.html`. `link` names a file in the label dir, a path into a copied dir such as `cover/index.html`, or a full `http(s)://` URL that is kept as given. A file path must exist after the copy. `link` defaults to the first plain file in `files`, else `badge.json`. A simplecov `coverage.json` in `files` is never copied, also not one inside a folder in `files`: make writes its page as `index.html`, or `coverage.html` when another file gives `index.html`, and `link` points to that page, also when it is named `coverage.json`.

The specs page comes in two themes, matrix and classic. The cukes page and the coverage page come in three, matrix, classic and vice. All have the switch at the top right. A cucumber or rspec html report in `files` is written over as its themed page, at the same file name; an rspec json of the same run beside it is read too.

`if: !cancelled()` keeps the badges running after a red test run, so the badge shows red. Closed pull requests and deleted branches skip the test job, and the call still runs to prune.

`specs` and `lint` take the same `json` input. Write the json beside the screen output:

```yaml
- run: bundle exec rspec --format progress --format json --out specs.json
- id: specs
  if: ${{ !cancelled() }}
  uses: limadelic/badge/specs@stable
  with:
    json: specs.json
- if: ${{ !cancelled() }}
  uses: limadelic/badge/make@stable
  with:
    label: specs
    message: ${{ steps.specs.outputs.message }}
    color: ${{ steps.specs.outputs.color }}
    files: specs.json
```

`lint` reads the same way, with `bundle exec rubocop --format json --out lint.json` as the run step and `lint` as the label.

`coverage` takes a simplecov `coverage.json` as its `file` input, with `coverage` as the label. Its message is the line percent cut to one decimal, `100%` only when every line is covered, and its color is green from 90 on. The rspec run of `specs` writes that file too, so the coverage step has no run line. The spec helper starts simplecov with the json formatter:

```ruby
require "simplecov"
require "simplecov_json_formatter"

SimpleCov.formatter = SimpleCov::Formatter::JSONFormatter
SimpleCov.start
```

`simplecov` brings the formatter, so the Gemfile needs no other gem.

```yaml
- id: coverage
  if: ${{ !cancelled() }}
  uses: limadelic/badge/coverage@stable
  with:
    file: coverage/coverage.json
- if: ${{ !cancelled() }}
  uses: limadelic/badge/make@stable
  with:
    label: coverage
    message: ${{ steps.coverage.outputs.message }}
    color: ${{ steps.coverage.outputs.color }}
    files: coverage/coverage.json
```

A report that is missing, is an empty file or comes from another tool fails its step and makes no badge. A lint or coverage report with no files fails too. Pending and undefined tests do not count as passed, so the badge is red; 0 tests is red.

`labels` takes one line per badge for the PR body and the README. A badge that is not in `labels` is made but is not in the PR body or the README. The linkfile is a file name without a slash.

```yaml
with:
  labels: |
    cukes=cucumber.json
    specs=specs.json
    lint=lint.json
    coverage=coverage.json
```

The caller job must grant `contents`, `pages`, `id-token` and `pull-requests` write, and `actions` read.

## Inputs

`badge.yml`:

| Input    | Default  | Does                          |
| -------- | -------- | ----------------------------- |
| `labels` | required | one `label=linkfile` per line |

`make` takes optional `label-color` and `logo-color`. Each is written to `badge.json` as shields `labelColor` and `logoColor`. When not given, the key is left out.

`make` takes optional `theme`: `matrix` (default) or `classic`. The label dir gets `matrix.svg` and `classic.svg` for a badge that `make` draws, and `badge.svg` is the named one. A shields.io badge has only `badge.svg`. A README badge takes either by its file name:

```md
[![cukes](https://limadelic.github.io/badge/main/cukes/classic.svg)](https://limadelic.github.io/badge/main/cukes/cucumber.json)
```

`make` draws the badge itself when `color` is `brightgreen`, `green` or `success` (green) or `red` or `critical` (red), `label-color` is not given, `logo` is empty or the label's own (`cucumber` for cukes, `ruby` for specs), and `logo-color` is empty or the default (`23D96C` for specs). The labels `cukes`, `specs`, `lint` and `coverage` get their icon: cucumber, ruby, the bug and the pie; a drawn badge has it with no `logo`, and a shields.io `cukes` badge needs `logo: cucumber`. Any other badge comes from shields.io, and only `badge.svg` is written. A copied file named `badge.svg`, `matrix.svg` or `classic.svg` wins over the drawn or shields.io badge of the same name.

## What runs

On push and pull request (opened, synchronize):

1. `body`: writes the badge block into the open PR body, only when missing.
2. `site`: restores the last Pages deploy from its artifact, merges every `badge-*` artifact into it, drops stale dirs (no open PR, no live branch, not `main`), uploads it (kept 90 days) and deploys Pages. Pages runs one deploy at a time.
3. `body_after_site`: rewrites the PR body block, now with a cache-busted link.
4. `readme`: on push to `main` only, writes the main badge block into `README.md` and pushes it.
5. `check`: runs only when `site` succeeds. Restores the last Pages deploy into `_site`. Probes the prefixes this run wrote (the `prefixes` output of `site`), skipping a PR dir when that PR is closed and a branch dir when that branch is gone. Probes `main/` only for the labels that the README on `main` links, except on a push to `main`, which probes every label. Tries every 15 seconds, for 3 minutes at most. Each request waits at most 10 seconds to connect and 10 seconds to read. Fails if the store is empty, if a push to `main` finds no `main/` prefix, if a badge json or svg is missing or wrong, or if the PR body of this run or the README has no badge image.

On closed pull request (same repo) and branch delete: `prune` restores the last Pages deploy, drops the prefix from it, redeploys Pages (kept 90 days), and strips the block from the PR body.

The unit's own scripts run from a checkout of this repo at the same commit that `badge.yml` came from.

## Parts

| Part        | Kind              | Does                                                                                 |
| ----------- | ----------------- | ------------------------------------------------------------------------------------ |
| `prefix`    | composite action  | `main/` on main, PR number on a PR or an open PR branch, else branch with `/` as `-` |
| `restore`   | composite action  | restores the last Pages deploy into `_site`                                          |
| `cukes`     | composite action  | `n/total` message and color from a cucumber json                                     |
| `specs`     | composite action  | `passed/total` message and color from an rspec json                                  |
| `lint`      | composite action  | offense count and color from a rubocop json                                          |
| `coverage`  | composite action  | line percent and color from a simplecov json                                         |
| `make`      | composite action  | writes the badge json and files, uploads `badge-<label>`                             |
| `body`      | composite action  | writes the PR body block, or the README block on main                                |
| `badge.yml` | reusable workflow | the whole flow above                                                                 |

## Tests

```sh
bundle exec rubocop && bundle exec ruby -Ilib -e 'Dir["test/*_test.rb"].each { |f| require "./#{f}" }'
```
