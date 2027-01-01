require 'minitest/autorun'
require_relative 'contrast_helper'

class ThemesClassicErrorTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  CARD = [11, 7, 16].freeze
  ALPHA = 0.8
  BRIGHTEST = [255, 194, 75].freeze

  def css = File.read(File.join(CLASSIC, 'classic.css'), encoding: 'UTF-8')

  def var(name) = css[/^\s*#{name}: (#\h{6});/, 1]

  def ground = CARD.zip(BRIGHTEST).map { |c, b| (ALPHA * c) + ((1 - ALPHA) * b) }

  def test_classic_error_text_is_the_pale_red
    assert_equal '#FFD9CF', var('--error')
  end

  def test_classic_error_text_is_4_5_to_1_on_the_brightest_pixel
    assert_operator Contrast.ratio(Contrast.rgb(var('--error')), ground), :>=, 4.5
  end
end
