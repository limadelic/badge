require 'minitest/autorun'

class ThemesClassicTimeTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  CARD = [11, 7, 16].freeze
  ALPHA = 0.8
  BRIGHTEST = [255, 194, 75].freeze

  def css = File.read(File.join(CLASSIC, 'classic.css'), encoding: 'UTF-8')

  def var(name) = css[/^\s*#{name}: (#\h{6});/, 1]

  def ground = CARD.zip(BRIGHTEST).map { |c, b| (ALPHA * c) + ((1 - ALPHA) * b) }

  def linear(channel) = channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055)**2.4

  def luminance(rgb) = rgb.map { |c| linear(c / 255.0) }.zip([0.2126, 0.7152, 0.0722]).sum { |c, w| c * w }

  def hex_rgb(hex) = hex.delete('#').scan(/\h\h/).map { |c| c.to_i(16) }

  def contrast(hex)
    light, dark = [luminance(hex_rgb(hex)), luminance(ground)].sort.reverse
    (light + 0.05) / (dark + 0.05)
  end

  def test_card_time_is_4_5_to_1_on_the_brightest_pixel
    assert_operator contrast(var('--card-time')), :>=, 4.5
  end
end
