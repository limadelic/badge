require 'minitest/autorun'
require 'open3'

class ThemesWalledTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')
  WALL = File.read(File.join(STAGE, 'matrix', 'wall.css'))
  SHARED = File.read(File.join(STAGE, 'shared', 'monitors.css'))
  CUKES = File.read(File.join(STAGE, 'matrix', 'cukes.js'))
  PROJECT = File.read(File.join(STAGE, 'shared', 'project.css'))
  LOWEST_VW = 286 * 100 / 1344.0

  GROUND = '#26332F'.freeze
  LOWEST_LUMA = 64.69

  def test_the_one_gradient_ends_in_the_flat_ground
    assert_equal 1, WALL.scan('linear-gradient').size
    assert_includes WALL, "linear-gradient(to bottom, transparent 88%, #{GROUND} 100%)"
    assert_includes WALL, "      #{GROUND};"
    r, g, b = GROUND[1..].scan(/../).map(&:hex)
    luma = (0.299 * r) + (0.587 * g) + (0.114 * b)
    assert_operator luma, :<, LOWEST_LUMA
    assert_operator luma, :>, 40
  end

  def test_the_root_gets_the_walled_class
    assert_includes CUKES, "root.classList.toggle('walled', on);"
  end

  def test_the_walled_class_follows_the_window_in_node
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'walled_test.js'), STAGE, RUN)
    assert status.success?, out
  end

  def test_the_band_is_the_lowest_corner_plus_24_px_to_the_card
    assert_includes WALL, ".walled .band {\n    height: calc(22.2vw + 16px);\n  }"
  end

  def test_the_content_starts_after_the_bar_the_corner_and_the_gap
    { 1280 => 360.2, 1440 => 395.7, 1920 => 502.2, 2560 => 644.3 }.each do |width, top|
      assert_in_delta top, 48 + (22.2 * width / 100) + 16 + 12, 0.05, "#{width}px"
    end
  end

  def test_the_line_sits_at_the_left_edge_below_the_screens
    assert_includes WALL, ".walled .verdict {\n    top: calc(22.2vw - 32px);\n    bottom: auto;"
    assert_includes SHARED, ".walled .verdict {\n    left: 32px;"
  end

  def test_the_line_is_built_in_dom_order_passed_time_then_name
    assert_includes CUKES, 'const time = R.seconds == null ? []'
    assert_includes CUKES, "const name = R.repo ? [el('span', 'repo', R.repo)] : [];"
    assert_includes CUKES, 'const parts = [...big, ...tallies, ...time, ...(stand ? [standIn(stand)] : []), ...name];'
  end

  def test_the_line_has_one_dot_from_css_and_no_css_order
    assert_includes SHARED, ".verdict .sep {\n  white-space: pre;\n}"
    refute_match(/\.walled \.verdict \.(time|repo)[^{]*\{[^}]*order:/m, SHARED)
    refute_includes SHARED, '::before'
  end

  def test_the_slowest_stand_in_is_on_the_line_only_when_its_sign_is_not_seen
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_stand_test.js'))
    assert status.success?, out
  end

  def test_the_name_is_hidden_with_its_dot_from_900_px
    assert_includes PROJECT, ".verdict .repo {\n    display: none;"
  end
end
