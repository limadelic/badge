require 'minitest/autorun'
require 'json'
require 'draw'
require 'themes/page'

class ThemesCukesTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))
  REPORT = { 'failed' => 0, 'passed' => 1 }.freeze

  def rows(kind, theme)
    PARTS['styles'].select { |row| row['kind'] == kind && row['themes'].include?(theme) }
  end

  def page = @page ||= Page.cukes(REPORT, Page::CUKE_THEMES)

  def test_cuke_themes_are_matrix_classic_and_vice
    assert_equal %w[matrix classic vice], Page::CUKE_THEMES
  end

  def test_layout_css_of_classic_is_on_in_matrix
    layout = rows('cukes', 'classic').select { |row| row['themes'].include?('matrix') }
    assert_operator layout.size, :>=, 3
    layout.each { |row| assert_includes page, File.read(File.join(STAGE, row['file'])), row['file'] }
  end

  def test_neither_page_offers_pro
    refute_includes page, 'data-theme="pro"'
    refute_includes Page.build(REPORT, 'specs'), 'data-theme="pro"'
  end

  def test_draw_refuses_pro_like_an_unknown_theme
    err = assert_raises(Draw::Error) { Draw.check('THEME' => 'pro') }
    assert_equal 'THEME must be matrix or classic, not pro', err.message
  end
end
