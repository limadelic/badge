require 'minitest/autorun'
require 'themes/page'

class ThemesFontTest < Minitest::Test
  REPORT = { 'name' => 'font' }.freeze
  PAGE = Page.cukes(REPORT, %w[matrix classic pro])
  CHAIN = [
    { tag: 'nav', classes: %w[switch] },
    { tag: 'header', classes: %w[bar] },
    { tag: 'body', classes: [] },
    { tag: 'html', classes: [] }
  ].freeze

  def active_rules(theme)
    PAGE.scan(%r{<style([^>]*)>(.*?)</style>}m)
        .select { |attrs, _| attrs[/data-theme="([^"]*)"/, 1].to_s.split.include?(theme) }
        .flat_map { |_, css| css.scan(/([^{}]+)\{([^{}]*)\}/) }
  end

  def keys(element)
    [element[:tag]] + element[:classes].map { |c| ".#{c}" } + (element[:tag] == 'html' ? [':root'] : [])
  end

  def sets_font?(rules, element)
    rules.any? do |selector, body|
      selector.split(',').map(&:strip).any? { |s| keys(element).include?(s) } &&
        body.scan(/font(?:-family)?\s*:\s*([^;]+)/).any? { |(value)| value.strip != 'inherit' }
    end
  end

  %w[matrix classic pro].each do |theme|
    define_method("test_#{theme}_button_font_comes_from_an_ancestor") do
      rules = active_rules(theme)
      found = CHAIN.find { |element| sets_font?(rules, element) }
      refute_nil found, "#{theme}: no ancestor of the button sets a font-family"
    end
  end
end
