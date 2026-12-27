require 'minitest/autorun'
require 'rr'
require 'body'
require_relative 'body_helpers'
require_relative 'patch_helpers'

class BodyTest < Minitest::Test
  include BodyHelpers
  include PatchHelpers

  def old_block
    "<!-- badges-start -->\nold\n<!-- badges-end -->"
  end

  def readme_env
    env('TARGET' => 'readme', 'BRANCH' => 'main')
  end

  def test_pr_body_prepends_block_to_body_without_one
    text = Body.pr_body(pr_event, 7, 'Fixes things')
    assert_equal "#{BLOCK_7}\n\nFixes things\n", text
  end

  def test_pr_body_replaces_block_in_place
    text = Body.pr_body(pr_event, 7, "Top\n#{old_block}\nBottom")
    assert_equal "Top\n\n#{BLOCK_7}\n\nBottom\n", text
  end

  def test_pr_body_only_missing_keeps_existing_block
    only_missing = pr_event('ONLY_MISSING' => 'true')
    assert_nil Body.pr_body(only_missing, 7, old_block)
  end

  def patch_args(path)
    [path, '-X', 'PATCH', '-F', 'body=@body.md']
  end

  def test_patch_writes_block_to_pr_body
    _api, file = patched_pr
    assert_received(file) { |f| f.write("#{BLOCK_7}\n\nFixes things\n") }
  end

  def test_patch_calls_pr_body_endpoint
    api, = patched_pr
    path = 'repos/limadelic/badge/pulls/7'
    assert_received(api) { |gh| gh.call(*patch_args(path)) }
  end

  def test_no_open_pr_does_nothing
    api = no_pr_api
    assert_nil Body.run(env, api)
    query = 'repos/limadelic/badge/pulls?state=open&' \
            'head=limadelic%3Aunit&per_page=100'
    assert_received(api) { |gh| gh.call(query) }
  end

  def test_branch_named_like_a_number_is_not_a_pr
    assert_nil Body.run(env('BRANCH' => '42'), no_pr_api)
  end

  def test_open_pr_of_branch_is_the_one_patched
    api = patched_open_pr_api
    Body.run(env, api)
    path = 'repos/limadelic/badge/pulls/12'
    assert_received(api) { |gh| gh.call(*patch_args(path)) }
  end

  def test_main_push_never_patches_pr
    assert_nil Body.run(env('BRANCH' => 'main'), open_pr_api)
  end

  def test_old_shields_line_is_replaced_by_pages_svg
    text = "# badge\n\n<!-- badges-start -->\n\n" \
           "[![cukes](https://img.shields.io/endpoint?url=old)](https://old.example)\n\n<!-- badges-end -->\n"
    assert_equal "# badge\n\n#{MAIN_BLOCK}\n", Body.readme_text(text, readme_env)
  end

  def test_badge_without_link_links_badge_json
    markup = Body.block(env('BADGES' => 'cukes'), 'main/')
    link = '(https://limadelic.github.io/badge/main/cukes/badge.json)'
    assert_includes markup, link
  end

  def test_readme_text_block_goes_under_first_heading
    text = "# badge\n\nText\n"
    expected = "# badge\n\n#{MAIN_BLOCK}\n\nText\n"
    assert_equal expected, Body.readme_text(text, readme_env)
  end

  def test_readme_text_same_block_is_unchanged
    once = Body.readme_text("# badge\n", readme_env)
    assert_equal once, Body.readme_text(once, readme_env)
  end

  def test_readme_text_without_heading_fails
    error = assert_raises(Body::Error) do
      Body.readme_text("text\n", readme_env)
    end
    assert_match(/no # heading/, error.message)
  end

  def test_readme_reads_and_writes_file
    stub(File).read('README.md') { "# badge\n\nText\n" }
    stub(File).write
    Body.readme(readme_env)
    expected = "# badge\n\n#{MAIN_BLOCK}\n\nText\n"
    assert_received(File) { |file| file.write('README.md', expected) }
  end

  def test_readme_other_branch_writes_nothing
    stub(File).write
    Body.readme(env('TARGET' => 'readme'))
    assert_received(File) { |file| file.write(anything, anything).times(0) }
  end

  def test_gh_failure_fails_loud
    status = Object.new
    stub(status).success? { false }
    stub(Open3).capture3('gh', 'api', 'repos/x') { ['', "denied\n", status] }
    error = assert_raises(Body::Error) { Body.gh('repos/x') }
    assert_equal 'gh api repos/x failed: denied', error.message
  end
end
