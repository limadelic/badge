require 'minitest/autorun'
require 'themes/page'

class ThemesPanelTest < Minitest::Test
  REPORT = { 'name' => 'panel' }.freeze
  SETS = { 'one' => %w[matrix], 'three' => %w[matrix classic pro] }.freeze
  WIDTHS = [360, 390, 600, 768, 1024, 1199, 1280].freeze
  RULE = /@media([^{]*)\{|([^{}]+)\{([^{}]*)\}|\}/
  SIDE = 8
  MONO = 0.6
  CLIPS = %w[hidden auto clip scroll].freeze
  POSITIONED = %w[fixed absolute relative sticky].freeze
  CUT = %w[transform filter contain perspective will-change].freeze

  def page(set) = Page.cukes(REPORT, SETS.fetch(set))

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

  def number(text) = text.to_s[/[\d.]+/].to_f

  def text_width(list, chars)
    chars * MONO * number(value(list, '.calm', 'font-size'))
  end

  def button_box(list)
    2 * (number(value(list, 'button', 'padding').split.last) + number(value(list, 'button', 'border')))
  end

  def control_widths(list, theme)
    widths = %w[off calm full].map { |label| text_width(list, label.size) + button_box(list) }
    widths << (text_width(list, 'letters'.size) + number(value(list, '.calm .panel', 'gap'))) if theme == 'matrix'
    widths
  end

  def assert_bar(list, width)
    assert_includes POSITIONED, value(list, '.bar', 'position'), "#{width}: bar is not positioned"
    assert_includes [nil, 'static'], value(list, '.calm', 'position'), "#{width}: .calm is positioned"
    refute_includes CLIPS, value(list, '.bar', 'overflow'), "#{width}: bar cuts the panel"
    CUT.each do |property|
      assert_includes [nil, 'none'], value(list, '.bar', property), "#{width}: bar #{property}"
      assert_includes [nil, 'none'], value(list, '.calm', property), "#{width}: .calm #{property}"
    end
  end

  def assert_panel(list, width)
    assert_equal 'absolute', value(list, '.calm .panel', 'position'), "#{width}: panel"
    assert_equal '100%', value(list, '.calm .panel', 'top'), "#{width}: top"
    assert_equal '0', value(list, '.calm .panel', 'left'), "#{width}: left"
    assert_equal '0', value(list, '.calm .panel', 'right'), "#{width}: right"
  end

  def assert_fit(list, theme, width)
    assert_operator control_widths(list, theme).max, :<=, width - (2 * SIDE), "#{width}: widest control"
  end

  def assert_slider(list)
    assert_equal '0', value(list, '.calm input[type="range"]', 'min-width')
    refute_nil value(list, '.calm input[type="range"]', 'max-width')
  end

  def assert_row(list, width)
    assert_equal 'relative', value(list, '.calm', 'position'), "#{width}: row"
    assert_nil value(list, '.calm .panel', 'position'), "#{width}: row"
  end

  def assert_markup(set, themes)
    bar = page(set)[%r{<header class="bar">.*?</header>}m]
    assert_match(/<details class="calm".*<div class="panel">/m, bar)
    if set == 'one'
      refute_includes bar, '<nav class="switch"'
    else
      assert_equal themes.size, bar[%r{<nav class="switch".*?</nav>}m].scan('<button').size
    end
  end

  def check_theme(set, theme)
    css = styles(page(set), theme)
    WIDTHS.each do |width|
      list = rules(css, width)
      next assert_row(list, width) if width >= 1200

      assert_bar(list, width)
      assert_panel(list, width)
      assert_fit(list, theme, width)
      assert_slider(list) if theme == 'matrix'
    end
  end

  SETS.each do |set, themes|
    define_method("test_#{set}_bar_markup") { assert_markup(set, themes) }

    themes.each do |theme|
      define_method("test_#{set}_#{theme}_panel_is_a_strip_under_the_bar") { check_theme(set, theme) }
    end
  end
end
