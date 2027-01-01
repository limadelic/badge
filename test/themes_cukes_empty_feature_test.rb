require 'minitest/autorun'
require 'open3'

class ThemesCukesEmptyFeatureTest < Minitest::Test
  def test_a_feature_without_scenarios_is_hidden_by_search
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_empty_feature_test.js'))
    assert status.success?, out
  end
end
