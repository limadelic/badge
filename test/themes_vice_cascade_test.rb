require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesViceCascadeTest < Minitest::Test
  ROOT = Cascade.node('html', %w[under])
  LIST = Cascade.node('aside', %w[list], parent: ROOT)
  CELLS = Cascade.node('div', %w[cells], parent: Cascade.node('div', %w[item], parent: LIST))
  DIM = Cascade.node('aside', %w[list dim])

  def test_the_search_field_is_ink_not_navy
    field = Cascade.node('input', %w[search], attrs: { 'type' => 'search' }, parent: Cascade.node('header', %w[bar]))
    assert_equal 'var(--ink)', Cascade.winner('background', field)
  end

  def test_the_calm_panel_is_ink_not_navy
    panel = Cascade.node('div', %w[panel], parent: Cascade.node('div', %w[calm]))
    assert_equal 'var(--ink)', Cascade.winner('background', panel)
  end

  def test_the_side_list_has_no_frame_of_its_own_under_the_monitors
    assert_equal 'none', Cascade.winner('box-shadow', LIST)
  end

  def test_each_folder_under_the_monitors_has_cyan_sides_and_no_outer_ring
    shadow = Cascade.winner('box-shadow', Cascade.node('section', %w[folder], parent: LIST))
    assert_includes shadow, 'inset 1px 0 0 var(--cyan)'
    assert_includes shadow, 'inset -1px 0 0 var(--cyan)'
    refute_includes shadow, '0 0 14px'
  end

  def test_the_top_and_bottom_lines_stop_at_the_visible_ends
    look = File.read(File.join(Cascade::STAGE, 'vice', 'look.css'), encoding: 'UTF-8')
    assert_includes look, ".under .list > :not([hidden]) ~ * {\n  --top: inset 0 0 transparent;\n}"
    assert_includes look, ".under .list > :has(~ :not([hidden])) {\n  --bottom: inset 0 0 transparent;\n}"
  end

  def test_a_failed_bar_is_fail_edge_at_rest
    assert_equal 'var(--fail-edge)', Cascade.winner('background', Cascade.node('a', %w[cell t4 failed], parent: CELLS))
  end

  def test_a_failed_bar_is_fail_edge_when_lit
    lit = Cascade.node('a', %w[cell t4 failed lit], parent: CELLS)
    assert_equal 'var(--fail-edge)', Cascade.winner('background', lit)
  end

  def test_a_failed_bar_is_fail_edge_when_the_list_dims
    dim = Cascade.node('a', %w[cell t4 failed], parent: Cascade.node('div', %w[cells], parent: DIM))
    assert_equal 'var(--fail-edge)', Cascade.winner('background', dim)
  end

  HEAD = Cascade.node('section', %w[card feature])
  FAILED_HEAD = Cascade.node('section', %w[card feature failed])
  CARD = Cascade.node('section', %w[card])
  TITLE = Cascade.node('div', %w[title], parent: Cascade.node('section', %w[block]))

  def test_the_head_card_of_a_feature_has_the_pink_edge
    assert_equal 'var(--pink-edge)', Cascade.winner('border-color', HEAD)
    assert_equal '0 0 14px var(--pink-glow)', Cascade.winner('box-shadow', HEAD)
  end

  def test_a_failed_head_card_stays_red
    assert_equal 'var(--fail-tube)', Cascade.winner('--edge', FAILED_HEAD)
    assert_equal '0 0 14px var(--fail-glow)', Cascade.winner('box-shadow', FAILED_HEAD)
  end

  def test_other_cards_stay_cyan
    assert_equal '0 0 14px var(--cyan-glow)', Cascade.winner('box-shadow', CARD)
  end

  def test_the_head_title_has_no_ring
    assert_equal 'none', Cascade.winner('box-shadow', TITLE)
  end
end
