require 'minitest/autorun'
require_relative 'vice_look_helper'

class ThemesVicePanelTest < Minitest::Test
  include ViceLook

  def test_grounds_of_bar_title_and_output_are_solid
    assert_equal 'var(--ground)', props('html')['background']
    assert_includes SHARED_BAR, "  background: var(--bar-ground);\n"
    assert_match SOLID, BAR[/--bar-ground: ([^;]+);/, 1]
    assert_equal 'var(--title-ground)', props('.feature > .title')['background']
    assert_equal 'transparent', props('.block > .title')['background']
    assert_equal 'var(--x-out-ground)', props('.output')['background']
  end

  def test_head_edge_is_pink
    assert_equal 'none', props('.block > .title')['box-shadow']
    assert_equal '#FF3EA5', vars['--pink-edge']
  end

  def test_failed_words_are_cream_on_the_red_chip_with_no_padding
    chip = props('.card.failed .hrow::after')
    assert_equal 'var(--red-ground)', chip['background']
    assert_equal '6px 0 0 var(--red-ground), -6px 0 0 var(--red-ground)', chip['box-shadow']
    refute_includes chip.keys, 'padding'
    assert_equal '#D4183C', vars['--red-ground']
    assert_equal '#FFF1E0', vars['--red']
  end
end
