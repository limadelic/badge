require 'minitest/autorun'
require 'open3'

class ThemesBareTest < Minitest::Test
  MATRIX = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix')
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  WALL_JS = File.read(File.join(MATRIX, 'wall.js'))
  CUKES = File.read(File.join(MATRIX, 'cukes.js'))

  def test_the_wall_switches_the_big_number_off
    assert_includes WALL_JS, 'number: false,'
  end

  def test_the_matrix_frame_corners_sit_on_the_wall_edge
    assert_includes WALL_JS, '[[8.48, 15.91], [28.64, 18.95], [28.42, 40.46], [8.41, 39.77]]'
  end

  def test_the_bare_check_needs_a_run_and_the_window_from_900_px
    expected = 'const bare = () => window.WALLS?.[window.THEME]?.number === false && hasRun && innerWidth >= 900 ' \
               '&& root.classList.contains(\'walled\');'
    assert_includes CUKES, expected
  end

  def test_bare_from_900_px_in_node
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'bare_test.js'), SHARED)
    assert status.success?, out
  end
end
