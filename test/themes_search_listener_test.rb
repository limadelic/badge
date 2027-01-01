require 'minitest/autorun'
require 'open3'

class ThemesSearchListenerTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  SHARED = File.join(STAGE, 'shared')
  RUN = File.join(__dir__, 'stage', 'storm', 'run.json')

  def test_search_belongs_to_the_page_shown
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'search_listener_test.js'), SHARED, RUN)
    assert status.success?, out
  end
end
