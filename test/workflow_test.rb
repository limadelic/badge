require 'minitest/autorun'
require 'yaml'

class WorkflowTest < Minitest::Test
  WORKFLOW = File.expand_path('../.github/workflows/badge.yml', __dir__)

  def pages_steps
    steps = YAML.load_file(WORKFLOW).fetch('jobs').values.flat_map { |job| job.fetch('steps', []) }
    steps.select { |step| step['uses'].to_s.match?(%r{\Aactions/(upload-pages-artifact|deploy-pages)@}) }
  end

  def jobs
    YAML.load_file(WORKFLOW).fetch('jobs')
  end

  def test_pages_steps_share_one_artifact_name
    names = pages_steps.map { |step| step.fetch('with').values_at('name', 'artifact_name').compact.first }
    assert_equal 6, names.size
    assert_equal ['${{ env.ARTIFACT_NAME }}'], names.uniq
  end

  def test_site_declares_prefixes_output
    assert_equal '${{ steps.copy.outputs.prefixes }}', jobs.fetch('site').fetch('outputs').fetch('prefixes')
  end

  def test_prefixes_are_made_before_drop_stale_dirs
    names = jobs.fetch('site').fetch('steps').map { |step| step['name'] }
    assert_operator names.index('Copy badges from this run'), :<, names.index('Drop stale dirs')
  end

  def test_drop_stale_dirs_failure_fails_site
    step = jobs.fetch('site').fetch('steps').find { |s| s['name'] == 'Drop stale dirs' }
    refute step.key?('continue-on-error')
  end

  def test_pages_jobs_queue_their_runs
    jobs.values_at('site', 'prune').each { |job| assert_equal 'max', job.fetch('concurrency').fetch('queue') }
  end

  def test_check_reads_prefixes_from_site_through_env
    step = jobs.fetch('check').fetch('steps').find { |s| s['name'] == 'Check badges' }
    assert_equal '${{ needs.site.outputs.prefixes }}', step.fetch('env').fetch('PREFIXES')
    refute_includes step.fetch('run'), 'needs.site'
  end

  def test_copy_clears_this_runs_labels_before_the_copy
    step = jobs.fetch('site').fetch('steps').find { |s| s['name'] == 'Copy badges from this run' }
    assert_equal '${{ inputs.labels }}', step.fetch('env').fetch('LABELS')
    assert_operator step.fetch('run').index('ruby badge/lib/site.rb clear _site'), :<, step.fetch('run').index('cp -R')
  end

  def test_check_has_no_pr_number
    step = jobs.fetch('check').fetch('steps').find { |s| s['name'] == 'Check badges' }
    refute step.fetch('env').key?('PR_NUMBER')
  end

  def test_copy_lists_the_run_prefix_with_its_artifacts
    step = jobs.fetch('site').fetch('steps').find { |s| s['name'] == 'Copy badges from this run' }
    assert_includes step.fetch('run'), 'ruby badge/lib/prefix.rb list "$RUNNER_TEMP/badges"'
    %w[EVENT_NAME PR_NUMBER BRANCH REPO GH_TOKEN].each { |key| assert step.fetch('env').key?(key), key }
  end

  def test_copy_runs_with_no_artifact
    step = jobs.fetch('site').fetch('steps').find { |s| s['name'] == 'Copy badges from this run' }
    run = step.fetch('run')
    assert_operator run.index('mkdir -p "$RUNNER_TEMP/badges"'), :<, run.index('prefix.rb list')
  end
end
