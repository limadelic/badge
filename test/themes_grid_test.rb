require 'minitest/autorun'
require 'open3'
require 'tmpdir'
require 'fileutils'

class ThemesGridTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  GRID = File.join(__dir__, 'stage', 'grid_test.js')

  def grid(theme, run, stage = STAGE, step = '80')
    Open3.capture2e('node', GRID, theme, run, step, stage)
  end

  %w[matrix classic].each do |theme|
    %w[pass fail].each do |run|
      define_method("test_the_grid_holds_#{theme}_#{run}") do
        out, status = grid(theme, run)
        assert status.success?, out
      end
    end
  end

  def break_grid(file, from, to, check)
    Dir.mktmpdir do |dir|
      stage = File.join(dir, 'stage')
      FileUtils.cp_r(STAGE, stage)
      path = File.join(stage, file)
      assert_includes File.read(path), from
      File.write(path, File.read(path).sub(from, to))
      out, status = grid('matrix', 'pass', stage, '200')
      refute status.success?, out
      assert_match(/^#{check}: [1-9]/, out)
    end
  end

  def test_the_grid_fails_when_a_monitor_is_larger_than_the_glass
    break_grid('shared/monitors.js', 'Math.min(88,', 'Math.max(288,', 'a')
  end

  def test_the_grid_fails_when_the_verdict_sits_too_low
    break_grid('matrix/cukes.js', '.bottom >= (w.each ? 160 : 300)', '.bottom >= 100', 'b')
  end

  def test_the_grid_fails_when_the_frame_is_under_the_bar
    break_grid('matrix/wall.js', '[8.48, 15.91]', '[8.48, 1.91]', 'c')
  end
end
