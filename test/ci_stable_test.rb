require 'minitest/autorun'
require 'yaml'

class CiStableTest < Minitest::Test
  CI = File.expand_path('../.github/workflows/ci.yml', __dir__)
  SKIP = "${{ !cancelled() && github.ref != 'refs/heads/stable' }}".freeze

  def jobs
    YAML.load_file(CI).fetch('jobs')
  end

  def test_badges_skip_the_stable_branch
    assert_equal SKIP, jobs.fetch('badges').fetch('if')
  end

  def test_tests_run_on_the_stable_branch
    %w[test readme prefix badge].each do |job|
      refute_includes jobs.fetch(job).fetch('if', ''), 'stable'
    end
  end
end
