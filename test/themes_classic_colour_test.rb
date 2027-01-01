require 'minitest/autorun'

class ThemesClassicColourTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  GROUND = '#26222A'.freeze
  VIOLET = %w[#8A4DFF #3A2A66 #6A45B8].freeze
  TEXT_FILES = %w[classic.css cards.css red.css light.css sign.css].freeze
  SET = {
    'classic.css' => [
      '--x-tag-line: #D6A84A;', '--x-bar: #93A2E0;', '--x-fence: #93A2E0;', '--x-derr: #FF6B5E;',
      '--bright: #FF5FA8;', '--hot: #FF5FA8;', '--ground: #0B0710;',
      '--edge: rgba(138, 77, 255, .55);', '--glow: 138, 77, 255;', '--rule-line: rgba(138, 77, 255, .45);',
      '--line: #3A2A66;', '--scroll: #8A4DFF;', '--t1: #3A2A66;', '--t2: #6A45B8;',
      '--fail-tube: #FF6B5E;', '--cuke-fail: #FF6B5E;', '--glow-fail: rgba(255, 107, 94, .45);'
    ],
    'red.css' => ['color: #93A2E0;'],
    'cards.css' => [
      'scrollbar-color: #8A4DFF transparent;',
      'box-shadow: inset -16px 0 12px -12px rgba(138, 77, 255, .45);'
    ]
  }.freeze

  def css(name) = File.read(File.join(CLASSIC, name), encoding: 'UTF-8')

  def vars = css('classic.css').scan(/^\s*(--[\w-]+): (.+?);$/).to_h

  def resolve(value) = value.gsub(/var\((--[\w-]+)\)/) { vars.fetch(Regexp.last_match(1)) }

  def text_colours
    TEXT_FILES.flat_map { |file| css(file).scan(/^\s*color: (.+?);$/).flatten.map { |value| resolve(value) } }
  end

  def linear(channel) = channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055)**2.4

  def rgb(hex) = hex.delete('#').scan(/\h\h/).map { |c| linear(c.to_i(16) / 255.0) }

  def luminance(hex) = rgb(hex).zip([0.2126, 0.7152, 0.0722]).sum { |c, w| c * w }

  def contrast(hex)
    light, dark = [luminance(hex), luminance(GROUND)].sort.reverse
    (light + 0.05) / (dark + 0.05)
  end

  def test_classic_takes_the_violet_and_pink_values
    SET.each do |file, lines|
      lines.each { |line| assert_includes css(file), line }
    end
  end

  def test_no_classic_text_is_violet
    assert_empty text_colours & VIOLET
  end

  def test_each_classic_text_colour_is_4_5_to_1_on_the_ground
    text_colours.each { |hex| assert_operator contrast(hex), :>=, 4.5, hex }
  end
end
