require 'minitest/autorun'
require 'rr'
require 'body'
require_relative 'body_helpers'
require_relative 'patch_helpers'

class BodySpacingTest < Minitest::Test
  include BodyHelpers
  include PatchHelpers

  def test_pr_whitespace_only_body_gets_markup_only
    assert_equal "#{BLOCK_7}\n", patched(pr_event, body: '   ')
  end

  def test_pr_body_keeps_one_blank_line_before_text
    assert_equal "#{BLOCK_7}\n\nSome text\n", patched(pr_event, body: "\n\nSome text\n")
  end

  def test_pr_orphan_end_keeps_one_blank_line_around_text
    body = "Top\n\n<!-- badges-end -->\n\n\nBottom\n"
    assert_equal "#{BLOCK_7}\n\nTop\n\nBottom\n", patched(pr_event, body:)
  end

  def test_place_treats_whitespace_only_head_line_as_blank
    markup = Body.block(env, 'main/')
    text = "# badge\n   \n<!-- badges-start -->\nold\n<!-- badges-end -->\nSome text\n"
    assert_equal "# badge\n\n#{markup}\nSome text\n", Body.place(text, markup)
  end

  def test_place_treats_whitespace_only_tail_line_as_blank
    markup = Body.block(env, 'main/')
    text = "# badge\n\n<!-- badges-start -->\nold\n<!-- badges-end -->\n   \nSome text\n"
    assert_equal "# badge\n\n#{markup}\nSome text\n", Body.place(text, markup)
  end
end
