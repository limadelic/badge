require 'minitest/autorun'
require 'open3'
require 'json'
require_relative 'stage/cukes_data'

class ThemesStageTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  MATRIX = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix')

  def test_host_mounts_and_switches_in_node
    run_script 'host'
  end

  def test_calm_keeps_the_knobs_in_node
    run_script 'calm'
  end

  def test_knobs_drive_calm_in_node
    run_script 'knobs'
  end

  def test_nest_groups_specs_in_node
    run_script 'nest'
  end

  def test_page_renders_report_in_node
    run_script 'page'
  end

  def test_cukes_mounts_in_node
    run_script 'cukes', JSON.generate(StageCukes.report)
  end

  def test_switch_moves_between_themes_in_node
    run_script 'switch', JSON.generate(StageCukes.report)
  end

  def test_saved_theme_starts_after_reload_in_node
    run_script 'reload'
  end

  def test_show_counts_in_node
    run_script 'show'
  end

  def test_search_in_node
    run_script 'search', JSON.generate(StageCukes.report)
  end

  def test_unmount_in_node
    run_script 'unmount', JSON.generate(StageCukes.report)
  end

  def test_storm_in_node
    run_script 'storm_test', File.join(__dir__, 'stage', 'storm', 'run.json')
  end

  def test_wrap_in_node
    run_script 'wrap_test', File.join(__dir__, 'stage', 'wrap', 'run.json')
  end

  def test_names_wrap_in_node
    run_script 'names_test', File.join(__dir__, 'stage', 'wrap', 'run.json')
  end

  def test_tags_stand_above_the_line_number_in_node
    run_script 'tag_test'
  end

  def test_red_band_ends_at_the_card_in_node
    out, status = node(File.join(__dir__, 'stage', 'band_test.js'), File.join(MATRIX, 'cukes.css'))
    assert status.success?, out
  end

  def test_classic_green_in_node
    run_classic 'green'
  end

  def test_classic_mount_in_node
    run_classic 'mount'
  end

  def test_classic_names_in_node
    run_classic 'names'
  end

  def test_classic_nored_in_node
    run_classic 'nored'
  end

  def test_classic_number_in_node
    run_classic 'number'
  end

  def test_classic_passed_in_node
    run_classic 'passed'
  end

  def test_classic_strike_in_node
    run_classic 'strike'
  end

  def test_classic_switch_in_node
    run_classic 'switch'
  end

  def test_classic_touch_in_node
    run_classic 'touch'
  end

  def test_classic_wave_in_node
    run_classic 'wave'
  end

  def test_classic_words_in_node
    run_classic 'words'
  end

  def run_script(name, *)
    out, status = node(File.join(__dir__, 'stage', "#{name}.js"), SHARED, *)
    assert status.success?, out
  end

  def run_classic(name)
    dirs = [CLASSIC, SHARED, MATRIX].map { |dir| "#{dir}/" }
    out, status = node(File.join(__dir__, 'stage', 'classic', "#{name}_test.js"), *dirs)
    assert status.success?, out
  end

  def node(*)
    Open3.capture2e('node', *)
  rescue SystemCallError
    flunk 'node is not installed'
  end
end
