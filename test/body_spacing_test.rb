require 'minitest/autorun'
require 'body'
require_relative 'body_helpers'

class BodySpacingTest < Minitest::Test
  include BodyHelpers

  def self.place_rows
    [
      ['treats_whitespace_only_head_line_as_blank',
       "# badge\n   \n<!-- badges-start -->\nold\n<!-- badges-end -->\nSome text\n",
       "# badge\n\n#{MAIN_BLOCK}\n\nSome text\n"],
      ['treats_whitespace_only_tail_line_as_blank',
       "# badge\n\n<!-- badges-start -->\nold\n<!-- badges-end -->\n   \nSome text\n",
       "# badge\n\n#{MAIN_BLOCK}\n\nSome text\n"]
    ]
  end

  place_rows.each do |name, text, expected|
    define_method("test_place_#{name}") { assert_equal expected, Body.place(text, main_markup) }
  end

  def test_pr_whitespace_only_body_gets_markup_only
    assert_equal "#{BLOCK_7}\n", Body.pr_body(pr_event, 7, '   ')
  end

  def test_pr_body_keeps_one_blank_line_before_text
    assert_equal "#{BLOCK_7}\n\nSome text\n", Body.pr_body(pr_event, 7, "\n\nSome text\n")
  end

  def test_pr_orphan_end_keeps_one_blank_line_around_text
    body = "Top\n\n<!-- badges-end -->\n\n\nBottom\n"
    assert_equal "#{BLOCK_7}\n\nTop\n\nBottom\n", Body.pr_body(pr_event, 7, body)
  end
end
