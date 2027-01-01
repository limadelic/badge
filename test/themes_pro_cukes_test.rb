require 'minitest/autorun'
require 'json'
require 'themes/page'

class ThemesProCukesTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))
  REPORT = { 'failed' => 0, 'passed' => 1 }.freeze

  def rows(kind, theme, prefix = nil)
    PARTS['styles'].select do |row|
      row['kind'] == kind && row['themes'].include?(theme) && (prefix.nil? || row['file'].start_with?(prefix))
    end
  end

  def page = @page ||= Page.cukes(REPORT, Page::CUKE_THEMES)

  def styles(html) = html.scan(%r{<style[^>]*>(.*?)</style>}m).map(&:first)

  def pro_specs = PARTS['styles'].select { |row| row['kind'] == 'specs' && row['themes'].include?('pro') }

  def pro_files = pro_specs.map { |row| row['file'] }

  def test_pro_is_not_a_cuke_theme
    assert_equal %w[matrix classic], Page::CUKE_THEMES
  end

  def test_layout_css_of_classic_is_on_in_matrix
    layout = rows('cukes', 'classic').select { |row| row['themes'].include?('matrix') }
    assert_operator layout.size, :>=, 3
    layout.each { |row| assert_includes page, File.read(File.join(STAGE, row['file'])), row['file'] }
  end

  def test_specs_page_css_of_pro_is_unchanged
    assert_equal %w[shared/page.css pro/pro.css pro/panel.css], pro_files
  end
end
