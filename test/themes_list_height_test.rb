require 'minitest/autorun'
require 'open3'

class ThemesListHeightTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_the_list_height_follows_the_window
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'list_height_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
