require 'minitest/autorun'

class ThemesHeadTagsTest < Minitest::Test
  CUKES = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix', 'cukes.css')

  def test_feature_head_tags_break_long_labels
    assert_match(/\.tags\.top \{[^}]*overflow-wrap: anywhere;/, File.read(CUKES))
  end
end
