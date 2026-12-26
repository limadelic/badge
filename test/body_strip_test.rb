require 'minitest/autorun'
require 'rr'
require 'body'
require_relative 'body_helpers'
require_relative 'patch_helpers'

class BodyStripTest < Minitest::Test
  include BodyHelpers
  include PatchHelpers

  def test_strip_text_removes_block
    assert_equal "a\n\nb\n", Body.strip("a<!-- badges-start -->\nx\n<!-- badges-end -->\nb")
  end

  def test_strip_pr_body_removes_block_and_keeps_text
    body = "Top\n<!-- badges-start -->\nold\n<!-- badges-end -->\nBottom"
    assert_equal "Top\n\nBottom\n", Body.strip_pr_body(body)
  end

  def test_strip_keeps_one_blank_line_around_text
    assert_equal "Top\n\nBottom\n", Body.strip("Top\n\n#{BLOCK_7}\n\nBottom")
  end

  def test_strip_never_keeps_more_than_one_blank_line
    assert_equal "Top\n\nBottom\n", Body.strip("Top\n\n\n#{BLOCK_7}\n\n\nBottom\n")
  end

  def test_strip_crlf_gives_lf_only
    assert_equal "Top\n\nBottom\n", Body.strip("Top\r\n\r\n#{BLOCK_7.gsub("\n", "\r\n")}\r\n\r\nBottom\r\n")
  end

  def test_strip_at_end_of_file_keeps_one_newline
    assert_equal "# badge\n", Body.strip("# badge\n\n#{BLOCK_7}\n")
  end

  def test_round_trip_between_text
    assert_equal "Top\n\nBottom\n", Body.strip("Top\n\n#{MAIN_BLOCK}\n\nBottom")
  end

  def test_strip_pr_body_removes_every_block
    assert_equal "Top\n\nMiddle\n\nBottom\n", Body.strip_pr_body(two_blocks)
  end

  def test_strip_pr_body_removes_orphan_markers
    assert_equal "Text\n", Body.strip_pr_body("<!-- badges-end -->\nText\n<!-- badges-start -->")
  end

  def test_orphan_end_keeps_one_blank_line_around_text
    assert_equal "Top\n\nBottom\n", Body.strip("Top\n\n<!-- badges-end -->\n\nBottom\n")
  end

  def test_orphan_start_keeps_one_blank_line_around_text
    assert_equal "Top\n\nBottom\n", Body.strip("Top\n\n\n<!-- badges-start -->\n\n\nBottom\n")
  end

  def test_orphan_start_at_end_of_text
    assert_equal "Top\n", Body.strip("Top\n\n<!-- badges-start -->")
  end

  def test_text_without_block_ends_with_newline
    assert_equal "Top\n", Body.strip('Top')
  end

  def test_marker_inside_a_line_is_kept
    assert_equal "Text <!-- badges-end --> more\n\nNext\n", Body.strip("Text <!-- badges-end --> more\n\nNext\n")
  end

  def test_body_without_block_is_not_patched
    assert_nil Body.strip_pr_body('Hi')
  end

  def stripped_pr_api
    api = gh_api('[]', "Top\n#{BLOCK_7}\nBottom")
    stub_patch(api)
    Body.run(env('TARGET' => 'strip', 'PR_NUMBER' => '7'), api)
    api
  end

  def test_strip_pr_patches_pr_body_endpoint
    api = stripped_pr_api
    path = 'repos/limadelic/badge/pulls/7'
    assert_received(api) { |gh| gh.call(path, '-X', 'PATCH', '-F', 'body=@body.md') }
  end
end
