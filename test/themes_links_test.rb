require 'minitest/autorun'
require 'open3'

class ThemesLinksTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  SHARED = File.join(STAGE, 'shared')
  RUN = File.join(__dir__, 'stage', 'storm', 'run.json')

  def test_cukes_links_and_fixtures
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'links_test.js'), SHARED, RUN)
    assert status.success?, out
  end
end
