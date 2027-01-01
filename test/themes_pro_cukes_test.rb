require 'minitest/autorun'
require 'json'
require 'themes/page'

class ThemesProCukesTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))
  PRO_CSS = File.join(STAGE, 'pro', 'cukes.css')
  REPORT = { 'failed' => 0, 'passed' => 1 }.freeze

  def rows(kind, theme, prefix = nil)
    PARTS['styles'].select do |row|
      row['kind'] == kind && row['themes'].include?(theme) && (prefix.nil? || row['file'].start_with?(prefix))
    end
  end

  def page = @page ||= Page.cukes(REPORT, %w[pro])

  def styles(html) = html.scan(%r{<style[^>]*>(.*?)</style>}m).map(&:first)

  def literals(value)
    value.scan(/#[0-9a-f]{3,8}\b|rgba?\(\s*\d[^)]*\)|\A\d+,\s*\d+,\s*\d+\z/i).map { |s| s.downcase.delete(' ') }
  end

  def effective(css_list)
    css_list.each_with_object({}) do |css, map|
      css.scan(/([^{}]+)\{([^{}]*)\}/m) do |selector, body|
        body.scan(/([\w-]+)\s*:\s*([^;]+);/) { |prop, value| map[[selector.squeeze(' ').strip, prop]] = value.strip }
      end
    end
  end

  def colour_rows = rows('cukes', 'matrix', 'matrix/')

  def colours
    colour_rows.flat_map { |row| literals(File.read(File.join(STAGE, row['file']))) }.uniq
  end

  def final = effective(styles(page))

  def left = final.select { |_, value| literals(value).any? { |lit| colours.include?(lit) } }

  def leftover = left.map { |(sel, prop), value| "#{sel} #{prop}: #{value}" }.join("\n")

  def pro_specs = PARTS['styles'].select { |row| row['kind'] == 'specs' && row['themes'].include?('pro') }

  def pro_files = pro_specs.map { |row| row['file'] }

  def test_pro_is_not_a_cuke_theme
    assert_equal %w[matrix classic], Page::CUKE_THEMES
  end

  def test_layout_css_of_classic_is_on_in_pro
    layout = rows('cukes', 'classic').select { |row| row['themes'].include?('matrix') }
    assert_operator layout.size, :>=, 3
    layout.each { |row| assert_includes page, File.read(File.join(STAGE, row['file'])), row['file'] }
  end

  def test_no_matrix_colour_is_left_for_pro
    assert_equal 3, colour_rows.size
    assert_operator colours.size, :>, 10
    assert File.exist?(PRO_CSS), 'pro/cukes.css is missing'
    assert_includes page, File.read(PRO_CSS)
    assert_empty left, leftover
  end

  def test_specs_page_css_of_pro_is_unchanged
    assert_equal %w[shared/page.css pro/pro.css pro/panel.css], pro_files
  end
end
