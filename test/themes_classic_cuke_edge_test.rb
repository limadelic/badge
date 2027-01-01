require 'minitest/autorun'
require 'json'

class ThemesClassicCukeEdgeTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  SIGN = File.read(File.join(STAGE, 'classic', 'sign.css'), encoding: 'UTF-8')
  CLASSIC = File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8')
  ORDER = %w[matrix/cuke.css classic/sign.css classic/classic.css].freeze

  def styles
    parts = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json'), encoding: 'UTF-8'))
    parts['styles'].map { |part| part['file'] }
  end

  def rule(css, selector) = css[/^#{Regexp.escape(selector)} \{\n([^}]*)\}/, 1]

  def test_live_card_keeps_the_thin_edge_with_its_glow
    assert_match(/box-shadow: 0 0 2px var\(--edge\), 0 0 36px var\(--glow\);/, rule(SIGN, '.cuke.live'))
  end

  def test_ran_card_keeps_the_thin_edge_with_its_glow
    assert_match(/box-shadow: 0 0 2px var\(--edge\), 0 0 18px rgba\(255, 194, 75, \.45\);/, rule(SIGN, '.cuke.ran'))
  end

  def test_waiting_card_has_only_the_thin_edge
    assert_match(/^\.card\.cuke \{\n  box-shadow: 0 0 2px var\(--edge\);\n\}/, SIGN)
  end

  def test_waiting_card_rule_stands_before_live_and_ran
    waiting = SIGN.index('.card.cuke {')
    assert_operator waiting, :<, SIGN.index('.cuke.live {')
    assert_operator waiting, :<, SIGN.index('.cuke.ran {')
  end

  def test_sign_loads_after_cuke_and_before_classic
    assert_equal ORDER, styles & ORDER
  end

  def test_failed_card_keeps_the_fail_tube_edge
    assert_match(/0 0 2px var\(--fail-tube\)/, rule(CLASSIC, '.card.failed'))
  end
end
