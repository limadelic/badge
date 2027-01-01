require 'minitest/autorun'
require 'open3'

class ThemesCountTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_count_is_the_number_in_green_and_red
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'count_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
