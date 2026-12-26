require 'minitest/autorun'
require 'rr'
require 'body'
require_relative 'body_helpers'
require_relative 'patch_helpers'

class BodyStripTest < Minitest::Test
  include BodyHelpers
  include PatchHelpers

  def strip_event(extra = {})
    env({ 'TARGET' => 'strip', 'EVENT_NAME' => 'pull_request', 'PR_NUMBER' => '7' }.merge(extra))
  end

  def two_blocks
    "Top\n<!-- badges-start -->\nold\n<!-- badges-end -->\n" \
      "Middle\n<!-- badges-start -->\nold2\n<!-- badges-end -->\nBottom"
  end

  def test_strip_text_removes_block
    assert_equal "a\n\nb\n", Body.strip("a<!-- badges-start -->\nx\n<!-- badges-end -->\nb")
  end

  def test_removes_block_and_keeps_text
    body = "Top\n<!-- badges-start -->\nold\n<!-- badges-end -->\nBottom"
    assert_equal "Top\n\nBottom\n", patched(strip_event, body:)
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
    markup = Body.block(env, 'main/')
    assert_equal "Top\n\nBottom\n", Body.strip(Spacing.join('Top', markup, 'Bottom'))
  end

  def test_removes_every_block
    assert_equal "Top\n\nMiddle\n\nBottom\n", patched(strip_event, body: two_blocks)
  end

  def test_removes_orphan_markers
    assert_equal "Text\n", patched(strip_event, body: "<!-- badges-end -->\nText\n<!-- badges-start -->")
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
    assert_nil patched(strip_event, body: 'Hi')
  end

  def test_patch_goes_to_pr_body_endpoint
    patched(strip_event, body: "<!-- badges-start -->\nold\n<!-- badges-end -->")
    assert_received(@gh) { |gh| gh.call('repos/limadelic/badge/pulls/7', '-X', 'PATCH', '-F', 'body=@body.md') }
  end
end
