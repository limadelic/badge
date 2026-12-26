require 'minitest/autorun'
require 'rr'
require 'tmpdir'
require 'body'
require_relative 'body_helpers'
require_relative 'patch_helpers'

class BodyTest < Minitest::Test
  include BodyHelpers
  include PatchHelpers

  def with_gh_script(body)
    Dir.mktmpdir do |dir|
      gh = File.join(dir, 'gh')
      File.write(gh, "#!/bin/sh\n#{body}")
      File.chmod(0o755, gh)
      path = ENV.fetch('PATH', nil)
      ENV['PATH'] = "#{dir}:#{path}"
      yield
    ensure
      ENV['PATH'] = path
    end
  end

  def test_prepends_block_to_body_without_one
    assert_equal "#{BLOCK_7}\n\nFixes things\n", patched(pr_event, body: 'Fixes things')
  end

  def test_patch_goes_to_pr_body_endpoint
    patched(pr_event, body: 'Fixes things')
    assert_received(@gh) { |gh| gh.call('repos/limadelic/badge/pulls/7', '-X', 'PATCH', '-F', 'body=@body.md') }
  end

  def test_replaces_block_in_place
    text = patched(pr_event, body: "Top\n<!-- badges-start -->\nold\n<!-- badges-end -->\nBottom")
    assert_equal "Top\n\n#{BLOCK_7}\n\nBottom\n", text
  end

  def test_only_missing_keeps_existing_block
    assert_nil patched(pr_event('ONLY_MISSING' => 'true'), body: "<!-- badges-start -->\nold\n<!-- badges-end -->")
  end

  def test_no_open_pr_does_nothing
    assert_nil patched(env)
    assert_received(@gh) { |gh| gh.call('repos/limadelic/badge/pulls?state=open&head=limadelic%3Aunit&per_page=100') }
  end

  def test_numeric_branch_without_pr_is_not_patched
    assert_nil patched(env('BRANCH' => '42'), body: 'Hi')
  end

  def test_open_pr_of_branch_is_patched
    text = patched(env, body: 'Hi', pulls: '[{"number":12}]')
    assert_includes text, 'https://limadelic.github.io/badge/12/cukes/cucumber.json'
    assert_received(@gh) { |gh| gh.call('repos/limadelic/badge/pulls/12', '-X', 'PATCH', '-F', 'body=@body.md') }
  end

  def test_badge_without_link_links_badge_json
    markup = Body.block(env('BADGES' => 'cukes'), 'main/')
    assert_includes markup, '(https://limadelic.github.io/badge/main/cukes/badge.json)'
  end

  def test_readme_block_goes_under_first_heading
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'README.md')
      File.write(path, "# badge\n\nText\n")
      Body.readme(env('TARGET' => 'readme', 'BRANCH' => 'main'), path)
      assert_equal "# badge\n\n#{MAIN_BLOCK}\n\nText\n", File.read(path)
    end
  end

  def test_readme_same_block_is_unchanged
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'README.md')
      File.write(path, "# badge\n")
      readme = env('TARGET' => 'readme', 'BRANCH' => 'main')
      Body.readme(readme, path)
      first = File.read(path)
      Body.readme(readme, path)
      assert_equal first, File.read(path)
    end
  end

  def test_readme_skips_other_branch
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'README.md')
      File.write(path, "# badge\n")
      Body.readme(env('TARGET' => 'readme'), path)
      assert_equal "# badge\n", File.read(path)
    end
  end

  def test_readme_without_heading_fails
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'README.md')
      File.write(path, "text\n")
      error = assert_raises(Body::Error) { Body.readme(env('TARGET' => 'readme', 'BRANCH' => 'main'), path) }
      assert_match(/no # heading/, error.message)
    end
  end

  def test_gh_failure_fails_loud
    with_gh_script("echo denied >&2\nexit 1\n") do
      error = assert_raises(Body::Error) { Body.run(env) }
      assert_match(/failed: denied/, error.message)
    end
  end
end
