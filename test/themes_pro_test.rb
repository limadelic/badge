require 'minitest/autorun'
require 'open3'
require 'themes/page'

class ThemesProTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PRO = File.join(__dir__, 'stage', 'pro')
  RUN = File.join(PRO, 'run.json')

  def test_pro_gets_calm_and_knobs
    page = Page.cukes({}, %w[pro])
    %w[calm.js knobs.js calm.css].each { |name| assert_includes page, File.read(File.join(STAGE, 'shared', name)) }
    assert_includes page, Knobs::HTML
  end

  def test_pro_mount_in_node
    run_pro 'mount_test'
  end

  def test_pro_calm_in_node
    run_pro 'calm_test'
  end

  def run_pro(name)
    out, status = Open3.capture2e('node', File.join(PRO, "#{name}.js"), STAGE, RUN)
    assert status.success?, out
  end
end
