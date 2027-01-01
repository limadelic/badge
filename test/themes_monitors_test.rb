require 'minitest/autorun'
require 'open3'
require_relative 'contrast_helper'

class ThemesMonitorsTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_the_monitors_follow_the_wall_and_the_run
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'monitors_test.js'), STAGE, RUN)
    assert status.success?, out
  end

  def test_the_monitor_colours_read_on_the_band
    css = File.read(File.join(STAGE, 'classic', 'classic.css'))
    ground = Contrast.rgb('#2A222A')
    %w[--cuke-pass --cuke-fail --name --soft].each do |token|
      colour = css[/#{token}:\s*(#\h{6})/, 1]
      assert colour, "#{token} is not a hex colour"
      assert_operator Contrast.ratio(Contrast.rgb(colour), ground), :>=, 4.5, token
    end
  end

  def test_the_layer_is_hidden_under_900_px_and_not_read_out
    css = File.read(File.join(STAGE, 'classic', 'monitors.css'))
    assert_match(/\.monitors \{\n  display: none;/, css)
    assert_match(/@media \(min-width: 900px\) \{\n  \.monitors \{\n    display: block;/, css)
    assert_includes File.read(File.join(STAGE, 'shared', 'monitors.js')), "setAttribute('aria-hidden', 'true')"
  end

  def test_the_layer_has_no_motion
    css = File.read(File.join(STAGE, 'classic', 'monitors.css'))
    refute_match(/transition|animation/, css)
  end

  def test_the_taller_verdict_and_band_stand_only_in_classic_red
    found = Dir.glob(File.join(STAGE, '**', '*.css')).select { |f| File.read(f).include?('292px') }
    assert_equal [File.join(STAGE, 'classic', 'red.css')], found
  end
end
