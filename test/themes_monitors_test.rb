require 'minitest/autorun'
require 'open3'
require_relative 'contrast_helper'

class ThemesMonitorsTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')
  TOKENS = %w[--monitor-pass --monitor-fail --monitor-zero --monitor-text].freeze
  THEME_GLASS = {
    File.join(STAGE, 'matrix', 'wall.css') => '#182523',
    File.join(STAGE, 'classic', 'classic.css') => '#2A222A'
  }.freeze

  def test_the_monitors_follow_the_wall_and_the_run
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'monitors_test.js'), STAGE, RUN)
    assert status.success?, out
  end

  def test_the_cukes_signs_are_passed_failed_slowest_and_duration
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_signs_test.js'))
    assert status.success?, out
  end

  def test_the_waiting_count_shows_in_every_look
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_waiting_test.js'))
    assert status.success?, out
  end

  def test_a_sign_that_links_keeps_its_block_in_reach_of_a_screen_reader
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_links_test.js'))
    assert status.success?, out
  end

  def test_the_rain_leaves_the_frames_clear
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'rain_frames_test.js'), STAGE, RUN)
    assert status.success?, out
  end

  def test_the_verdict_line_has_one_separator_between_parts_in_every_look
    %w[classic matrix vice].each do |theme|
      out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_line_test.js'), theme)
      assert status.success?, "#{theme}: #{out}"
    end
  end

  def test_the_monitors_title_is_on_the_text_and_the_mouse_reaches_it
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'monitors_title_test.js'))
    assert status.success?, out
  end

  def test_the_vice_sign_hidden_means_its_text_is_in_the_line
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'vice_line_signs_test.js'))
    assert status.success?, out
  end

  def test_the_cukes_slowest_sign_opens_its_scenario_in_every_look
    %w[classic matrix vice].each do |theme|
      out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'cukes_slowest_test.js'), STAGE, RUN, theme)
      assert status.success?, "#{theme}: #{out}"
    end
  end

  def test_the_vice_verdict_line_says_the_passed_count_at_900_px
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'vice_passed_line_test.js'), STAGE, RUN)
    assert status.success?, out
  end

  def test_the_monitor_colours_read_on_the_glass_of_each_theme
    THEME_GLASS.each do |file, glass|
      css = File.read(file)
      TOKENS.each do |token|
        colour = css[/#{token}:\s*(#\h{6}|var\(--\w+\))/, 1]
        colour = css[/#{colour[4..-2]}:\s*(#\h{6})/, 1] if colour.start_with?('var(')
        assert colour, "#{token} is not a colour in #{File.basename(file)}"
        ratio = Contrast.ratio(Contrast.rgb(colour), Contrast.rgb(glass))
        assert_operator ratio, :>=, 4.5, "#{token} in #{File.basename(file)}"
      end
    end
  end

  def test_the_layer_is_hidden_under_900_px_and_not_read_out
    css = File.read(File.join(STAGE, 'shared', 'monitors.css'))
    assert_match(/\.monitors \{\n  display: none;/, css)
    assert_match(/@media \(min-width: 900px\) \{\n  \.monitors \{\n    display: block;/, css)
    assert_includes File.read(File.join(STAGE, 'shared', 'monitors.js')), "setAttribute('aria-hidden', 'true')"
  end

  def test_the_layer_has_no_motion
    css = File.read(File.join(STAGE, 'shared', 'monitors.css'))
    refute_match(/transition|animation/, css)
  end

  def test_the_taller_verdict_and_band_stand_only_in_classic_red
    found = Dir.glob(File.join(STAGE, '**', '*.css')).select { |f| File.read(f).include?('292px') }
    assert_equal [File.join(STAGE, 'classic', 'red.css')], found
  end

  def test_the_matrix_picture_is_only_from_900_px
    css = File.read(File.join(STAGE, 'matrix', 'wall.css'))
    media = css[/@media \(min-width: 900px\) \{.*\}/m]
    assert media, 'no 900 px block'
    assert_includes media, 'url(wall.webp) top center / 100% auto no-repeat fixed'
    assert_includes media, '#26332F'
    refute_includes css.sub(media, ''), 'url('
  end

  def test_the_wall_file_has_no_metadata
    assert_empty webp_chunks(File.join(STAGE, 'matrix', 'wall.webp')) & ['EXIF', 'XMP ', 'ICCP']
  end

  def webp_chunks(file)
    data = File.binread(file)
    assert_equal 'WEBP', data[8, 4]
    chunks = []
    at = 12
    while at + 8 <= data.bytesize
      size = data[at + 4, 4].unpack1('V')
      chunks << data[at, 4]
      at += 8 + size + (size % 2)
    end
    chunks
  end
end
