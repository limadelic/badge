BLOCK_7 = [
  '<!-- badges-start -->',
  '',
  '[![cukes](https://img.shields.io/endpoint?url=https%3A%2F%2Flimadelic.github.io%2Fbadge%2F7%2Fcukes%2F' \
  'badge.json&cacheSeconds=60&v=42)](https://limadelic.github.io/badge/7/cukes/cucumber.json)',
  '',
  '<!-- badges-end -->'
].join("\n")

MAIN_BLOCK = [
  '<!-- badges-start -->',
  '',
  '[![cukes](https://img.shields.io/endpoint?url=https%3A%2F%2Flimadelic.github.io%2Fbadge%2Fmain%2Fcukes%2F' \
  'badge.json&cacheSeconds=60&v=42)](https://limadelic.github.io/badge/main/cukes/cucumber.json)',
  '',
  '<!-- badges-end -->'
].join("\n")

module BodyHelpers
  def two_blocks
    "Top\n<!-- badges-start -->\nold\n<!-- badges-end -->\n" \
      "Middle\n<!-- badges-start -->\nold2\n<!-- badges-end -->\nBottom"
  end

  def main_markup
    "#{MAIN_BLOCK}\n"
  end

  def env(extra = {})
    { 'REPO' => 'limadelic/badge', 'BRANCH' => 'unit', 'EVENT_NAME' => 'push', 'TARGET' => 'pr',
      'BADGES' => 'cukes=cucumber.json', 'RUN_ID' => '42', 'ONLY_MISSING' => 'false', 'PR_NUMBER' => '' }.merge(extra)
  end

  def pr_event(extra = {})
    env({ 'EVENT_NAME' => 'pull_request', 'PR_NUMBER' => '7' }.merge(extra))
  end

  def patched_pr
    api = gh_api('[]', 'Fixes things')
    file = stub_patch(api)
    Body.run(pr_event, api)
    [api, file]
  end

  def no_pr_api
    gh_api('[]', 'Hi')
  end

  def open_pr_api
    gh_api('[{"number":12}]', 'Hi')
  end

  def patched_open_pr_api
    api = open_pr_api
    stub_patch(api)
    api
  end
end
