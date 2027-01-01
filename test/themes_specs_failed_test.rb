require 'minitest/autorun'
require 'open3'

class ThemesSpecsFailedTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_failed_spec_stands_out_in_specs
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'specs_failed_test.js'), STAGE, RUN)
    assert status.success?, out
  end
end
