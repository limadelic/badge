require 'minitest/autorun'
require 'themes/page'

class ThemesClassicLineTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  SHARED = File.read(File.join(STAGE, 'shared', 'monitors.css'), encoding: 'UTF-8')
  CLASSIC_CSS = File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8')
  REPORT = { 'passed' => 1, 'failed' => 0 }.freeze
  PAGE = Page.cukes(REPORT, %w[classic])

  def test_the_line_is_shared_from_the_wide_breakpoint_with_the_left_edge
    assert_includes SHARED, "@media (min-width: 900px) {\n  .walled .verdict {\n    left: 32px;\n    padding: 6px 12px;"
  end

  def test_the_classic_page_carries_the_line
    assert PAGE.include?(".walled .verdict {\n    left: 32px;"), 'classic page has no line'
  end

  def test_the_word_is_16_px_and_the_rest_is_normal
    assert_includes SHARED, ".walled .verdict strong {\n    display: inline;\n    font-size: 16px;"
    assert_includes SHARED, ".walled .verdict span {\n    font-size: 16px;\n    font-weight: normal;"
  end

  def test_the_date_and_counts_are_clipped_not_hidden
    assert_includes SHARED, ".walled .verdict .date,\n  .walled .verdict .also {\n    position: absolute;"
    assert_includes SHARED, 'clip-path: inset(50%);'
    refute_match(/\.walled \.verdict \.date[^{]*\{[^}]*display: none/m, SHARED)
  end

  def test_the_line_has_no_glow_and_no_edge
    block = SHARED[/\.walled \.verdict \{\n(.*?)\}/m, 1]
    assert block
    refute_match(/text-shadow|box-shadow|border|outline/, block)
  end

  def test_the_shared_line_sets_no_colour_and_no_height_place
    block = SHARED[/\.walled \.verdict \{\n(.*?)\}/m, 1]
    assert block
    refute_match(/top:|bottom:|background:|color:/, block)
  end

  def test_classic_keeps_its_own_colours_for_the_word
    assert_includes CLASSIC_CSS, ".verdict strong {\n  color: var(--x-verdict);\n}"
    assert_includes CLASSIC_CSS, ".red .verdict strong {\n  color: var(--red);\n}"
    refute_match(/\.walled \.verdict strong \{[^}]*color:/m, SHARED)
  end

  def test_the_line_sits_at_the_foot_of_the_band_as_classic_has_it
    assert_includes PAGE, "  bottom: 40px;\n  padding: 12px;"
  end

  def test_the_separator_keeps_its_space_as_a_flex_item
    assert_includes SHARED, ".walled .verdict .time::before {\n    content: '\\00a0· ';"
    assert_includes SHARED, ".walled .verdict .repo::before {\n    content: '\\00a0· ';"
  end
end
