require 'minitest/autorun'
require 'open3'

class ThemesDotsTest < Minitest::Test
  def test_the_dots_of_the_walled_line_keep_their_spaces
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'dots_test.js'))
    assert status.success?, out
  end
end
