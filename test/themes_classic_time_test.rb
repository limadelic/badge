require 'minitest/autorun'
require_relative 'contrast_helper'

class ThemesClassicTimeTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  CARD = [11, 7, 16].freeze
  ALPHA = 0.8
  BRIGHTEST = [255, 194, 75].freeze

  def css = File.read(File.join(CLASSIC, 'classic.css'), encoding: 'UTF-8')

  def var(name) = css[/^\s*#{name}: (#\h{6});/, 1]

  def ground = CARD.zip(BRIGHTEST).map { |c, b| (ALPHA * c) + ((1 - ALPHA) * b) }

  def contrast(hex) = Contrast.ratio(Contrast.rgb(hex), ground)

  def test_card_time_is_4_5_to_1_on_the_brightest_pixel
    assert_operator contrast(var('--card-time')), :>=, 4.5
  end

  %w[--x-num --x-state --x-dline].each do |name|
    define_method("test_#{name.delete_prefix('--')}_is_4_5_to_1_on_the_brightest_pixel") do
      assert_operator contrast(var(name)), :>=, 4.5
    end
  end
end
