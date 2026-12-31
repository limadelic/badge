require 'minitest/autorun'
require 'open3'

class ThemesCalmTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  RUN = File.join(__dir__, 'stage', 'storm', 'run.json')

  def test_search_field_is_44px_with_theme_ground_in_every_theme
    css = File.read(File.join(SHARED, 'calm.css'), encoding: 'UTF-8')
    rule = css[/\.bar input\[type="search"\] \{(.*?)\n\}/m, 1]
    assert_includes rule, 'height: 44px'
    assert_includes rule, 'background: var(--ground)'
    assert_includes rule, 'color-scheme: dark'
    refute_match(/#fff\b|white/i, rule)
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
