require 'minitest/autorun'
require 'open3'

class ThemesErrorTextTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_error_text_holds_its_line
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'error_text_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
