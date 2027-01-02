require 'minitest/autorun'
require 'open3'
require 'themes/page'

class ThemesSavedTest < Minitest::Test
  REPORT = { 'passed' => 1, 'failed' => 0 }.freeze
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')

  def test_no_cukes_page_has_the_motion_or_text_size_control
    %w[matrix classic vice].each do |theme|
      page = Page.cukes(REPORT, [theme])
      refute_includes page, 'aria-label="motion"', theme
      refute_includes page, 'type="range"', theme
      refute_includes page, 'class="calm"', theme
    end
  end

  def test_old_saved_values_are_never_read_in_node
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'saved_test.js'), SHARED)
    assert status.success?, out
  end
end
