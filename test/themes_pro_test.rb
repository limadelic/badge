require 'minitest/autorun'
require 'open3'
require 'themes/page'

class ThemesProTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PRO = File.join(__dir__, 'stage', 'pro')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')

  def test_pro_gets_calm_and_knobs
    page = Page.cukes({}, %w[pro])
    %w[calm.js knobs.js calm.css].each { |name| assert_includes page, File.read(File.join(STAGE, 'shared', name)) }
    assert_includes page, Knobs::HTML
  end

  def test_pro_mount_in_node
    run_pro 'mount_test', STAGE, RUN
  end

  def test_pro_calm_in_node
    run_pro 'calm_test', STAGE, RUN
  end

  def test_pro_page_in_node
    run_pro 'page_test', STAGE, RUN
  end

  def test_pro_still_in_node
    run_pro 'still_test', STAGE, RUN
  end

  def test_pro_calm_motion_in_node
    run_pro 'calm_motion_test', STAGE, RUN
  end

  def test_pro_number_rate_in_node
    run_pro 'number_rate_test', STAGE, RUN
  end

  def test_pro_green_in_node
    run_pro 'green_test', STAGE
  end

  def test_pro_red_in_node
    run_pro 'red_test', STAGE
  end

  def test_pro_finish_in_node
    run_pro 'finish_test', STAGE
  end

  def run_pro(name, *)
    out, status = Open3.capture2e('node', File.join(PRO, "#{name}.js"), *)
    assert status.success?, out
  end
end
