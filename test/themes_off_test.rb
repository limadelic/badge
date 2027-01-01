require 'minitest/autorun'
require 'open3'

class ThemesOffTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_off_stops_all_movement_in_every_theme
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'off_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
