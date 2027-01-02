require 'minitest/autorun'
require 'open3'

class ThemesLinkLoadTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  SHARED = File.read(File.join(STAGE, 'shared', 'monitors.css'))

  def test_the_card_a_link_lands_on_sits_16_px_under_the_monitors
    assert_includes SHARED, ".under .scenario,\n  .under .exrow {\n    scroll-margin-top: calc(var(--bar-h) + 16px);"
  end

  def test_a_fresh_load_with_a_hash_places_the_card_under_the_monitors
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'link_load_test.js'))
    assert status.success?, out
  end
end
