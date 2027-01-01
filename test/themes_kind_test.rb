require 'minitest/autorun'
require 'open3'

class ThemesKindTest < Minitest::Test
  def test_a_page_brings_its_own_kind
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'kind_test.js'))
    assert status.success?, out
  end
end
