require 'minitest/autorun'
require 'open3'

class ThemesCalmTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  RUN = File.join(__dir__, 'stage', 'storm', 'run.json')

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
