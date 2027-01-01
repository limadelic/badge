require 'minitest/autorun'
require 'themes/badge'

class ThemesBadgeTest < Minitest::Test
  THEMES = %w[matrix classic].freeze

  def svg(label: 'cukes', message: '3/3', color: 'brightgreen', theme: 'matrix')
    Badge.svg(label, message, color, theme)
  end

  def width(svg)
    svg[/ width="([\d.]+)"/, 1].to_f
  end

  def balanced?(svg)
    stack = []
    svg.scan(%r{<(/?)([a-z]+)[^>]*?(/?)>}) do |close, name, empty|
      if close.empty?
        stack.push(name) if empty.empty?
      else
        return false unless stack.pop == name
      end
    end
    stack.empty?
  end

  def test_each_theme_is_well_formed_xml
    THEMES.each { |theme| assert balanced?(svg(theme: theme)), theme }
  end

  def test_label_and_message_are_in_it
    THEMES.each do |theme|
      out = svg(label: 'specs', message: '2421/2421', theme: theme)
      assert_includes out, '>specs<', theme
      assert_includes out, '>2421/2421<', theme
    end
  end

  def test_cukes_icon_is_the_cucumber
    THEMES.each do |theme|
      assert_includes svg(theme: theme), 'M12.16 0C7.523-.03 3.223 3.007 1.886 7.715', theme
    end
  end

  def test_lint_icon_is_the_bug
    THEMES.each do |theme|
      assert_includes svg(label: 'lint', message: '3/3', theme: theme), 'M9 7.13V6a3 3 0 1 1 6 0v1.13', theme
    end
  end

  def test_coverage_icon_is_the_pie
    THEMES.each do |theme|
      assert_includes svg(label: 'coverage', message: '94%', theme: theme), 'M21.21 15.89A10 10 0 1 1 8 2.83', theme
    end
  end

  def test_role_aria_label_and_title
    THEMES.each do |theme|
      out = svg(theme: theme)
      assert_includes out, 'role="img"', theme
      assert_includes out, 'aria-label="cukes: 3/3"', theme
      assert_includes out, '<title>cukes: 3/3</title>', theme
    end
  end

  def test_label_and_message_are_escaped
    THEMES.each do |theme|
      out = svg(label: 'a<b&c', message: '5% & <6', theme: theme)
      assert balanced?(out), theme
      assert_includes out, 'a&lt;b&amp;c', theme
      assert_includes out, '5% &amp; &lt;6', theme
    end
  end

  def test_red_differs_from_green
    THEMES.each do |theme|
      refute_equal svg(color: 'brightgreen', theme: theme), svg(color: 'red', theme: theme), theme
    end
  end

  def test_success_and_critical_draw_the_green_and_red_states
    assert_equal svg(color: 'brightgreen'), svg(color: 'success')
    assert_equal svg(color: 'red'), svg(color: 'critical')
  end

  def test_unknown_color_raises
    assert_raises(ArgumentError) { svg(color: 'blue') }
  end

  def icons(label, theme)
    svg(label: label, theme: theme).scan('<svg').length - 1
  end

  def test_only_known_labels_get_an_icon
    THEMES.each do |theme|
      assert_equal 0, icons('docs', theme), theme
      %w[cukes specs lint].each { |label| assert_equal 1, icons(label, theme), "#{label} #{theme}" }
    end
  end

  def test_longer_message_is_wider
    THEMES.each do |theme|
      long = width(svg(message: '2421/2421', theme: theme))
      short = width(svg(message: '3/3', theme: theme))
      assert_operator long, :>, short, theme
    end
  end

  def test_unknown_theme_raises
    assert_raises(ArgumentError) { svg(theme: 'neon') }
  end
end
