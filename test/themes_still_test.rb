require 'minitest/autorun'
require 'themes/page'

class ThemesStillTest < Minitest::Test
  PAGE = Page.cukes({ 'name' => 'still' }, %w[matrix classic pro])
  MEDIA = /@media[^{]*\{(?:[^{}]*\{[^{}]*\}\s*)*\}/m
  RULE = /([^{}]+)\{([^{}]*)\}/

  def matrix_rules
    PAGE.scan(%r{<style([^>]*)>(.*?)</style>}m)
        .select { |attrs, _| attrs[/data-theme="([^"]*)"/, 1].to_s.split.include?('matrix') }
        .flat_map { |_, css| css.gsub(MEDIA, '').scan(RULE) }
  end

  def result_displays
    matrix_rules.select { |selector, _| selector.split(',').map(&:strip).include?('.result') }
                .flat_map { |_, body| body.scan(/display\s*:\s*([^;]+)/).flatten }
  end

  def test_result_is_not_taken_out_of_layout_in_matrix
    refute_equal 'none', result_displays.last.to_s.strip
  end
end
