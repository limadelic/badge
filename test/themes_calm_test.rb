require 'minitest/autorun'
require 'open3'
require_relative 'contrast_helper'

class ThemesCalmTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  MATRIX = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix', 'cukes.css')
  RUN = File.join(__dir__, 'stage', 'storm', 'run.json')

  def calm
    File.read(File.join(SHARED, 'calm.css'), encoding: 'UTF-8')
  end

  def test_search_field_is_44px_with_theme_ground_in_every_theme
    rule = calm[/^input\[type="search"\] \{(.*?)\n\}/m, 1]
    assert_includes rule, 'height: 44px'
    assert_includes rule, 'background: var(--ground)'
    assert_includes rule, 'color-scheme: dark'
    refute_match(/#fff\b|white/i, rule)
  end

  def test_search_field_rule_hits_bar_and_menu
    refute_includes calm, '.bar input[type="search"]'
    assert_match(/^input\[type="search"\] \{/, calm)
  end

  def test_search_field_is_16px_on_phone
    assert_includes calm, "  input[type=\"search\"] {\n    font-size: 16px;\n  }"
  end

  def test_menu_list_is_opaque_in_matrix
    rule = File.read(MATRIX, encoding: 'UTF-8')[/^\.list \{(.*?)\n\}/m, 1]
    assert_includes rule, 'background: var(--ground)'
    refute_includes rule, 'color-mix'
  end

  def test_bar_and_knobs_panel_are_opaque_in_every_theme
    panel = calm[/\.calm \.panel \{(.*?)\n\}/m, 1]
    assert_includes panel, 'background: var(--ground)'
    matrix = File.read(MATRIX, encoding: 'UTF-8')
    assert_includes matrix[/^\.bar \{(.*?)\n\}/m, 1], 'background: var(--ground)'
    %w[classic].each do |theme|
      css = File.read(File.join(SHARED, '..', theme, "#{theme}.css"), encoding: 'UTF-8')
      assert_includes css[/^\.bar \{(.*?)\n\}/m, 1], 'background: var(--bar-ground)'
    end
  end

  def test_none_line_has_its_own_ground
    rule = File.read(MATRIX, encoding: 'UTF-8')[/^\.none \{(.*?)\n\}/m, 1]
    assert_includes rule, 'background: var(--ground)'
    assert_includes rule, 'padding: 8px 16px'
    assert_includes rule, 'width: fit-content'
  end

  def test_none_line_text_has_contrast_on_its_ground
    vars = File.read(MATRIX, encoding: 'UTF-8').scan(/^\s*(--[\w-]+): (.+?);$/).to_h
    assert_operator Contrast.ratio(Contrast.rgb(vars['--soft']), Contrast.rgb(vars['--ground'])), :>=, 4.5
  end

  def test_gutter_line_number_has_contrast_on_its_ground
    vars = File.read(MATRIX, encoding: 'UTF-8').scan(/^\s*(--[\w-]+): (.+?);$/).to_h
    assert_operator Contrast.ratio(Contrast.rgb(vars['--gutter-ink']), Contrast.rgb(vars['--ground'])), :>=, 4.6
  end

  def test_skipped_state_text_has_contrast_on_its_ground
    css = File.read(MATRIX, encoding: 'UTF-8')
    vars = css.scan(/^\s*(--[\w-]+): (.+?);$/).to_h
    opacity = css[/^\.step\.skipped \{[^}]*opacity: ([\d.]+)/, 1]
    assert opacity, 'skipped needs its own opacity rule'
    blended = Contrast.blend(vars['--soft'], opacity.to_f, vars['--ground'])
    assert_operator Contrast.ratio(blended, Contrast.rgb(vars['--ground'])), :>=, 4.6
  end

  def test_knobs_drive_the_rain_in_node
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'calm_test.js'), SHARED, RUN)
    assert status.success?, out
  end

  def test_idle_rests_when_nothing_moves_in_node
    cuke = File.join(SHARED, '..', 'matrix', 'cuke.js')
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'idle_test.js'), cuke, SHARED, RUN)
    assert status.success?, out
  end
end
