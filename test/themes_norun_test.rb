require 'minitest/autorun'
require 'open3'

class ThemesNorunTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_no_run_marks_the_cukes_page
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'norun_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
