require 'minitest/autorun'
require 'open3'

class ThemesWalledTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')
  WALL = File.read(File.join(STAGE, 'matrix', 'wall.css'))
  SHARED = File.read(File.join(STAGE, 'shared', 'monitors.css'))
  CUKES = File.read(File.join(STAGE, 'matrix', 'cukes.js'))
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

  def test_the_meta_order_is_unchanged_in_the_dom
    assert_includes CUKES, "if (R.repo) meta.push(el('span', 'repo', R.repo));\n  if (R.seconds != null)"
  end

  def test_the_line_reads_passed_time_repo_with_one_separator_each
    assert_includes SHARED, ".walled .verdict .time::before {\n    content: '\\00a0· ';"
    assert_includes SHARED, ".walled .verdict .repo::before {\n    content: '\\00a0· ';"
    assert_includes SHARED, ".walled .verdict .sep {\n    display: none;"
  end

  def test_the_date_is_hidden_with_the_line_from_900_px
    assert_includes SHARED, ".walled .verdict .date,\n  .walled .verdict .also {\n    position: absolute;"
  end
end
