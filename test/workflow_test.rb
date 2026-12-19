require 'minitest/autorun'
require 'yaml'

class WorkflowTest < Minitest::Test
  WORKFLOW = File.expand_path('../.github/workflows/badge.yml', __dir__)

  def pages_steps
    steps = YAML.load_file(WORKFLOW).fetch('jobs').values.flat_map { |job| job.fetch('steps', []) }
    steps.select { |step| step['uses'].to_s.match?(%r{\Aactions/(upload-pages-artifact|deploy-pages)@}) }
  end

  def test_pages_steps_share_one_artifact_name
    names = pages_steps.map { |step| step.fetch('with').values_at('name', 'artifact_name').compact.first }
    assert_equal 6, names.size
    assert_equal ['${{ env.ARTIFACT_NAME }}'], names.uniq
  end
end
