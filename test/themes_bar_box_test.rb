require 'minitest/autorun'
require_relative '../lib/themes/page'

class ThemesBarBoxTest < Minitest::Test
  REPORT = { 'name' => 'bar' }.freeze
  SETS = { 'one' => %w[matrix], 'both' => %w[matrix classic] }.freeze
  WIDTHS = [360, 390, 600, 768, 1024, 1199, 1280].freeze
  RULE = /@media([^{]*)\{|([^{}]+)\{([^{}]*)\}|\}/
  POSITIONED = %w[fixed absolute relative sticky].freeze
  CLIPS = %w[hidden auto clip scroll].freeze
  CUT = %w[transform filter contain perspective will-change].freeze

  def styles(html, theme)
    html.scan(%r{<style([^>]*)>(.*?)</style>}m)
        .select { |attrs, _| attrs[/data-theme="([^"]*)"/, 1].to_s.split.include?(theme) }
        .map(&:last).join("\n")
  end

  def matches?(query, width)
    query.scan(/\((min|max)-width: (\d+)px\)/).all? do |kind, px|
      kind == 'max' ? width <= px.to_i : width >= px.to_i
    end
  end

  def rules(css, width)
    media = []
    list = []
    css.scan(RULE).each do |query, selector, body|
      next media << query if query
      next media.pop unless selector

      list << [selector.strip, body] if media.all? { |q| matches?(q, width) }
    end
    list
  end

  def value(list, selector, property)
    list.select { |names, _| names.split(',').map(&:strip).include?(selector) }
        .flat_map { |_, body| body.scan(/([\w-]+)\s*:\s*([^;]+)(?:;|\z)/) }
        .select { |name, _| name == property }
        .last&.last&.strip
  end

  def assert_bar(list, width)
    assert_includes POSITIONED, value(list, '.bar', 'position'), "#{width}: bar is not positioned"
    refute_includes CLIPS, value(list, '.bar', 'overflow'), "#{width}: bar clips its content"
    CUT.each do |property|
      assert_includes [nil, 'none'], value(list, '.bar', property), "#{width}: bar #{property}"
    end
  end

  SETS.each do |set, themes|
    themes.each do |theme|
      define_method("test_#{set}_#{theme}_bar_is_a_positioned_box_that_does_not_clip") do
        css = styles(Page.cukes(REPORT, SETS.fetch(set)), theme)
        WIDTHS.each { |width| assert_bar(rules(css, width), width) }
      end
    end
  end
end
