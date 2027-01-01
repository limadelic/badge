require 'minitest/autorun'
require 'body'
require_relative 'body_helpers'

class BodyBlockTest < Minitest::Test
  include BodyHelpers

  def self.place_rows
    [
      ['leaves_one_blank_line', "# badge\n\n<!-- badges-start -->\nold\n<!-- badges-end -->\nSome text\n",
       "# badge\n\n#{MAIN_BLOCK}\n\nSome text\n"],
      ['drops_whitespace_only_tail', "# badge\n\n<!-- badges-start -->\nold\n<!-- badges-end -->\n\n   \n",
       "# badge\n\n#{MAIN_BLOCK}\n"],
      ['at_end_of_file_adds_no_blank_line', "# badge\n\n#{MAIN_BLOCK}\n", "# badge\n\n#{MAIN_BLOCK}\n"]
    ]
  end

  place_rows.each do |name, text, expected|
    define_method("test_place_#{name}") { assert_equal expected, Body.place(text, main_markup) }
  end

  def test_all_blocks_become_one_at_first_place
    assert_equal "Top\n\n#{BLOCK_7}\n\nMiddle\n\nBottom\n", Body.pr_body(pr_event, 7, two_blocks)
  end

  def test_orphan_markers_are_removed
    body = "<!-- badges-end -->\nText\n<!-- badges-start -->"
    assert_equal "#{BLOCK_7}\n\nText\n", Body.pr_body(pr_event, 7, body)
  end

  def test_only_missing_patches_orphan_marker
    body = "<!-- badges-start -->\nold"
    assert_equal "#{BLOCK_7}\n\nold\n", Body.pr_body(pr_event('ONLY_MISSING' => 'true'), 7, body)
  end

  def test_crlf_block_is_replaced
    body = "Top\r\n<!-- badges-start -->\r\nold\r\n<!-- badges-end -->\r\nBottom"
    assert_equal "Top\n\n#{BLOCK_7}\n\nBottom\n", Body.pr_body(pr_event, 7, body)
  end

  def test_only_missing_skips_crlf_block
    body = "<!-- badges-start -->\r\nold\r\n<!-- badges-end -->\r\n"
    assert_nil Body.pr_body(pr_event('ONLY_MISSING' => 'true'), 7, body)
  end

  def test_label_and_link_are_percent_encoded
    markup = Body.block(env('BADGES' => 'cuke s=my file.json'), 'main/')
    assert_includes markup, '(https://limadelic.github.io/badge/main/cuke%20s/my%20file.json)'
  end

  def test_slash_in_linkfile_explains_the_fix
    error = assert_raises(Body::Error) { Body.block(env('BADGES' => 'cukes=cover/index.html'), 'main/') }
    assert_equal 'bad badge: cukes=cover/index.html. Give label=linkfile, the file name without a slash.',
                 error.message
  end

  def test_block_has_blank_line_after_start_and_before_end
    markup = Body.block(env, 'main/')
    assert markup.start_with?("<!-- badges-start -->\n\n[![cukes]")
    assert_includes markup, "\n\n<!-- badges-end -->\n"
  end

  def test_old_block_without_blank_lines_is_replaced
    old = BLOCK_7.gsub("\n\n", "\n")
    assert_equal "Top\n\n#{BLOCK_7}\n\nBottom\n", Body.pr_body(pr_event, 7, "Top\n#{old}\nBottom")
  end

  def test_insert_skips_hash_lines_inside_fence
    text = "```sh\n# install\n```\n\n# Project\n\nText\n"
    expected = "```sh\n# install\n```\n\n# Project\n\n#{MAIN_BLOCK}\n\nText\n"
    assert_equal expected, Body.insert(text, main_markup)
  end

  def test_insert_leaves_one_blank_line_before_text
    expected = "# badge\n\n#{MAIN_BLOCK}\n\nSome text\n"
    assert_equal expected, Body.insert("# badge\nSome text\n", main_markup)
  end

  def test_main_block_links_badge_svg_with_run_id
    markup = Body.block(env, 'main/')
    assert_includes markup, '[![cukes](https://limadelic.github.io/badge/main/cukes/badge.svg?v=42)]'
  end

  def test_block_has_no_shields_link
    markup = Body.block(env, 'main/')
    refute_includes markup, 'shields.io'
    refute_includes markup, 'cacheSeconds'
  end

  def self.run_id_rows
    [['empty', ''], ['unset', nil]]
  end

  run_id_rows.each do |name, run_id|
    define_method("test_#{name}_run_id_omits_v") do
      refute_match(/[?&]v=/, Body.block(env('RUN_ID' => run_id).compact, 'main/'))
    end
  end

  def test_second_run_of_place_and_insert_changes_nothing
    placed = "# badge\n\n#{MAIN_BLOCK}\n\nSome text\n"
    inserted = Body.insert("# badge\nSome text\n", main_markup)
    assert_equal placed, Body.place(placed, main_markup)
    assert_equal placed, Body.place(inserted, main_markup)
  end

  def test_second_run_changes_nothing
    once = "Top\n\n#{BLOCK_7}\n\nBottom\n"
    assert_nil Body.pr_body(pr_event, 7, once)
  end
end
