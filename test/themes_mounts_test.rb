require 'minitest/autorun'
require 'open3'

class ThemesMountsTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_each_theme_mounts_first_and_after_each_other
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'mounts_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
