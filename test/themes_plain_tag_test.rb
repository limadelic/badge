require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesPlainTagTest < Minitest::Test
  PLAIN = Cascade.node('span', %w[x-tag])
  NAME = Cascade.node('span', %w[x-tagname], parent: PLAIN)
  VALUE = Cascade.node('span', %w[x-tagvalue], parent: PLAIN)
  BUTTON = Cascade.node('button', %w[x-tag])
  THEMES = %w[classic matrix vice].freeze

  def test_plain_tag_has_no_frame_ground_or_glow_in_every_look
    THEMES.each do |theme|
      assert_equal 'transparent', Cascade.winner('border-color', PLAIN, theme:), theme
      assert_equal 'none', Cascade.winner('background', PLAIN, theme:), theme
      assert_equal 'none', Cascade.winner('box-shadow', PLAIN, theme:), theme
      assert_equal 'none', Cascade.winner('text-shadow', PLAIN, theme:), theme
      assert_equal 'none', Cascade.winner('outline', PLAIN, theme:), theme
    end
  end

  def test_plain_tag_text_has_no_glow_in_every_look
    THEMES.each do |theme|
      assert_equal 'none', Cascade.winner('text-shadow', NAME, theme:), theme
      assert_equal 'none', Cascade.winner('text-shadow', VALUE, theme:), theme
    end
  end

  def test_plain_tag_keeps_the_mouse_arrow_in_every_look
    THEMES.each { |theme| assert_equal 'auto', Cascade.winner('cursor', PLAIN, theme:), theme }
  end

  def test_button_tag_keeps_its_glow_in_classic
    assert_match(/inset 0 0 8px/, Cascade.winner('box-shadow', BUTTON, theme: 'classic'))
  end

  def test_button_tag_keeps_its_peach_border_in_vice
    assert_equal 'var(--peach)', Cascade.winner('border-color', BUTTON)
  end
end
