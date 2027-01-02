require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesBarSizeTest < Minitest::Test
  THEMES = %w[matrix classic vice].freeze

  def side_padding(theme, width)
    bar = Cascade.node('header', %w[bar])
    nav = Cascade.node('nav', %w[switch], parent: bar)
    {
      'theme' => Cascade.node('button', [], attrs: { 'data-theme' => 'matrix' }, parent: nav),
      'features' => Cascade.node('button', %w[features], parent: bar),
      'next' => Cascade.node('button', %w[next], parent: bar)
    }.transform_values { |element| Cascade.winner('padding', element, theme: theme, width: width) }
  end

  def test_side_padding_is_7px_below_1200_and_10px_above
    [1100, 900, 640, 390, 360].each do |width|
      THEMES.each do |theme|
        assert_equal({ 'theme' => '4px 7px', 'features' => '4px 7px', 'next' => '4px 7px' },
                     side_padding(theme, width), "#{theme} at #{width}px")
      end
    end
    THEMES.each do |theme|
      padding = side_padding(theme, 1288)
      assert_equal ['4px 10px', '4px 10px'], padding.values_at('theme', 'features'), theme
    end
  end

  def test_the_bar_height_is_set_for_wide_screens
    css = File.read(File.join(Cascade::STAGE, 'shared', 'bar.css'), encoding: 'UTF-8')
    assert_includes css, "@media (min-width: 1200px) {\n  :root {\n    --bar-h: 56px;\n  }\n}"
  end

  def bar_parts
    bar = Cascade.node('header', %w[bar])
    lead = Cascade.node('div', %w[lead], parent: bar)
    [Cascade.node('button', [], attrs: { 'data-theme' => 'matrix' }, parent: bar),
     Cascade.node('input', [], attrs: { 'type' => 'search' }, parent: lead)]
  end

  def test_the_parts_are_44px_high_at_every_width
    [1288, 900, 390].each do |width|
      THEMES.each do |theme|
        button, search = bar_parts
        assert_equal '44px', Cascade.winner('min-height', button, theme: theme, width: width), "#{theme} #{width}"
        assert_equal '44px', Cascade.winner('height', search, theme: theme, width: width), "#{theme} #{width}"
      end
    end
  end

  def test_the_focus_line_is_whole_and_not_covered
    css = File.read(File.join(Cascade::STAGE, 'shared', 'bar.css'), encoding: 'UTF-8')
    assert_includes css, "  outline: 2px solid var(--bar-ink);\n  outline-offset: 0;\n"
  end
end
