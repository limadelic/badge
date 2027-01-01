require 'minitest/autorun'
require 'open3'

class ThemesLettersTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_letters_size_is_kept_across_theme_switches
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'letters_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
