require 'minitest/autorun'
require 'open3'
require 'json'
require_relative 'stage/cukes_data'

class ThemesStageTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  MATRIX = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix')

  def test_host_mounts_and_switches_in_node
    run_script 'host'
  end

  def test_calm_keeps_the_motion_in_node
    run_script 'calm'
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

  def test_cukes_time_line_in_node
    run_script 'cukes_time_line_test'
  end

  def test_vice_bar_top_in_node
    run_script 'vice_bar_top_test'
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

  def test_change_keeps_place_in_node
    run_script 'keep_test', JSON.generate(StageCukes.report)
  end

  def test_change_keeps_the_card_under_the_signs_in_node
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'keep2_test.js'))
    assert status.success?, out
  end

  def test_change_keeps_the_card_of_a_tall_example_in_node
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'keep_example_test.js'))
    assert status.success?, out
  end

  def test_change_keeps_the_next_card_in_node
    %w[390 1288].product(%w[looks rows1 rows2]).each do |width, part|
      out, status = node(File.join(__dir__, 'stage', 'keep_rest_test.js'), width, part)
      assert status.success?, "#{width} #{part}: #{out}"
    end
  end

  def test_change_keeps_the_stand_in_the_verdict_in_node
    [%w[390 matrix], %w[390 classic], %w[390 vice], %w[1288 matrix]].each do |width, theme|
      out, status = node(File.join(__dir__, 'stage', 'keep_stand_test.js'), width, theme)
      assert status.success?, "#{width} #{theme}: #{out}"
    end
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

  def test_doc_lines_in_node
    %w[matrix classic vice].each { |theme| run_script 'doc_lines_test', theme }
  end

  def test_red_band_ends_at_the_card_in_node
    out, status = node(File.join(__dir__, 'stage', 'band_test.js'), File.join(MATRIX, 'cukes.css'))
    assert status.success?, out
  end

  def test_matrix_label_in_node
    run_script 'matrix_label_test'
  end

  def run_script(name, *)
    out, status = node(File.join(__dir__, 'stage', "#{name}.js"), SHARED, *)
    assert status.success?, out
  end

  def node(*)
    Open3.capture2e('node', *)
  rescue SystemCallError
    flunk 'node is not installed'
  end
end
