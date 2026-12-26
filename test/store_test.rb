require 'minitest/autorun'
require 'rr'
require 'store'

class StoreTest < Minitest::Test
  def setup
    @api = Object.new
  end

  def env
    { 'REPO' => 'limadelic/badge' }
  end

  def artifact(run, day: run, name: 'github-pages', expired: false)
    { 'name' => name, 'created_at' => "2026-10-0#{day}T10:00:00Z", 'expired' => expired,
      'workflow_run' => { 'id' => run } }
  end

  def deploy(*pages)
    (pages + [[]]).each_with_index do |list, index|
      path = "repos/limadelic/badge/actions/artifacts?per_page=100&page=#{index + 1}"
      stub(@api).call(path) { JSON.generate('artifacts' => list) }
    end
    Store.last_deploy(env, @api)
  end

  def run_of(*pages)
    deploy(*pages)&.dig('workflow_run', 'id')
  end

  def name_of(*pages)
    deploy(*pages)&.fetch('name')
  end

  def test_no_artifact_is_nil
    assert_nil run_of([])
  end

  def test_old_name_is_found
    assert_equal 1, run_of([artifact(1)])
  end

  def test_new_name_is_found
    assert_equal 'github-pages-2', name_of([artifact(2, name: 'github-pages-2')])
  end

  def test_newest_wins_over_both_names
    assert_equal 1, run_of([artifact(2, name: 'github-pages-2'), artifact(1, day: 3)])
  end

  def test_newest_name_wins_over_both_names
    assert_equal 'github-pages', name_of([artifact(2, name: 'github-pages-2'), artifact(1, day: 3)])
  end

  def test_newest_attempt_of_one_run_wins
    list = [artifact(7, day: 2, name: 'github-pages-1'), artifact(7, day: 3, name: 'github-pages-2')]
    assert_equal 'github-pages-2', name_of(list)
  end

  def test_other_names_are_ignored
    assert_nil run_of([artifact(2, name: 'github-pages-foo'), artifact(3, name: 'badge-x')])
  end

  def test_match_on_page_two
    assert_equal 1, run_of([artifact(3, name: 'badge-cukes'), artifact(4, name: 'badge-x')], [artifact(1)])
  end

  def test_newer_match_on_a_later_page_wins
    assert_equal 2, run_of([artifact(1)], [artifact(2, day: 5, name: 'github-pages-2')])
  end

  def test_pages_end_without_match_is_nil
    assert_nil run_of([artifact(3, name: 'badge-cukes')])
  end

  def test_newest_wins_regardless_of_order
    assert_equal 2, run_of([artifact(2), artifact(1)])
  end

  def test_expired_artifact_is_skipped
    assert_equal 1, run_of([artifact(2, expired: true), artifact(1)])
  end

  def test_only_expired_artifacts_is_nil
    assert_nil run_of([artifact(2, expired: true)])
  end

  def test_output_names_a_found_deploy
    assert_equal ['run_id=4', 'name=github-pages-2'], Store.output(artifact(4, name: 'github-pages-2'))
  end

  def test_output_is_empty_when_no_deploy
    assert_equal ['run_id=', 'name='], Store.output(nil)
  end

  def test_lists_first_page_of_all_artifacts
    deploy([])
    assert_received(@api) { |api| api.call('repos/limadelic/badge/actions/artifacts?per_page=100&page=1') }
  end
end
