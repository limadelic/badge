require 'minitest/autorun'
require 'themes/page'

class ThemesClassicSmallTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  CLASSIC_CSS = File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8')
  CUKES_CSS = File.read(File.join(STAGE, 'matrix', 'cukes.css'), encoding: 'UTF-8')
  REPORT = { 'passed' => 1, 'failed' => 0 }.freeze
  PAGE = Page.cukes(REPORT, %w[classic])
  RULE = [
    "@media (max-width: 899px) {\n  .title .folder,\n  .block > .rulehead .count,\n",
    "  .src.quiet,\n  .hrow .time,\n  .exrow .time {\n    font-size: 15px;\n  }\n}"
  ].join.freeze

  def test_classic_sets_the_grey_text_to_the_small_size_up_to_the_tablet_width
    assert_includes CLASSIC_CSS, RULE
  end

  def test_the_rule_is_the_same_selectors_as_the_cukes_rules_it_beats
    assert_includes CUKES_CSS, ".title .folder {\n  flex: 0 0 100%;\n  font-size: 12px;"
    assert_includes CUKES_CSS, ".exrow .time {\n  font-size: 12px;"
    assert_includes CUKES_CSS, ".hrow .time {\n  flex: none;"
  end

  def test_classic_rule_comes_after_the_cukes_rules_in_the_page
    assert PAGE.index(RULE) > PAGE.index(".exrow .time {\n  font-size: 12px;"), 'classic rule is not after cukes'
  end

  def test_matrix_page_has_no_such_rule
    refute Page.cukes(REPORT, %w[matrix]).include?(RULE), 'matrix got the 15 px rule'
  end
end
