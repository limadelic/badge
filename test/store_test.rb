require 'minitest/autorun'
require 'store'

class StoreTest < Minitest::Test
  def env
    { 'REPO' => 'limadelic/badge' }
  end

  def api_returning(artifacts)
    api_paged([artifacts])
  end

  def api_paged(pages)
    lambda do |path|
      page = path[/[?&]page=(\d+)/, 1].to_i
      JSON.generate('artifacts' => pages.fetch(page - 1, []))
    end
  end

  def artifact(run, created, name: 'github-pages', expired: false)
    { 'name' => name, 'created_at' => created, 'expired' => expired, 'workflow_run' => { 'id' => run } }
  end

  def run_id(api)
    Store.last_deploy(env, api)&.dig('workflow_run', 'id')&.to_s
  end

  def deployed_name(api)
    Store.last_deploy(env, api)&.fetch('name')
  end

  def test_no_artifact_is_nil
    assert_nil run_id(api_returning([]))
  end

  def test_old_name_is_found
    assert_equal '1', run_id(api_returning([artifact(1, '2026-10-01T10:00:00Z')]))
  end

  def test_new_name_is_found
    list = [artifact(2, '2026-10-02T10:00:00Z', name: 'github-pages-2')]
    assert_equal 'github-pages-2', deployed_name(api_returning(list))
  end

  def test_newest_wins_over_both_names
    list = [artifact(2, '2026-10-02T10:00:00Z', name: 'github-pages-2'), artifact(1, '2026-10-03T10:00:00Z')]
    assert_equal '1', run_id(api_returning(list))
    assert_equal 'github-pages', deployed_name(api_returning(list))
  end

  def test_newest_attempt_of_one_run_wins
    list = [
      artifact(7, '2026-10-02T10:00:00Z', name: 'github-pages-1'),
      artifact(7, '2026-10-02T11:00:00Z', name: 'github-pages-2')
    ]
    assert_equal 'github-pages-2', deployed_name(api_returning(list))
  end

  def test_other_names_are_ignored
    list = [
      artifact(2, '2026-10-02T10:00:00Z', name: 'github-pages-foo'),
      artifact(3, '2026-10-03T10:00:00Z', name: 'badge-x')
    ]
    assert_nil run_id(api_returning(list))
  end

  def test_match_on_page_two
    pages = [
      [artifact(3, '2026-10-03T10:00:00Z', name: 'badge-cukes'), artifact(4, '2026-10-04T10:00:00Z', name: 'badge-x')],
      [artifact(1, '2026-10-01T10:00:00Z')]
    ]
    assert_equal '1', run_id(api_paged(pages))
  end

  def test_newer_match_on_a_later_page_wins
    pages = [
      [artifact(1, '2026-10-01T10:00:00Z')],
      [artifact(2, '2026-10-05T10:00:00Z', name: 'github-pages-2')]
    ]
    assert_equal '2', run_id(api_paged(pages))
  end

  def test_pages_end_without_match_is_nil
    pages = [[artifact(3, '2026-10-03T10:00:00Z', name: 'badge-cukes')]]
    assert_nil run_id(api_paged(pages))
  end

  def test_newest_wins_regardless_of_order
    list = [artifact(2, '2026-10-02T10:00:00Z'), artifact(1, '2026-10-01T10:00:00Z')]
    assert_equal '2', run_id(api_returning(list))
  end

  def test_expired_artifact_is_skipped
    list = [artifact(2, '2026-10-02T10:00:00Z', expired: true), artifact(1, '2026-10-01T10:00:00Z')]
    assert_equal '1', run_id(api_returning(list))
  end

  def test_only_expired_artifacts_is_nil
    list = [artifact(2, '2026-10-02T10:00:00Z', expired: true)]
    assert_nil run_id(api_returning(list))
  end

  def test_output_names_a_found_deploy
    deploy = artifact(4, '2026-10-04T10:00:00Z', name: 'github-pages-2')
    assert_equal ['run_id=4', 'name=github-pages-2'], Store.output(deploy)
  end

  def test_output_is_empty_when_no_deploy
    assert_equal ['run_id=', 'name='], Store.output(nil)
  end

  def test_lists_first_page_of_all_artifacts
    path = nil
    api = lambda do |p|
      path = p
      JSON.generate('artifacts' => [])
    end
    Store.last_deploy(env, api)
    assert_equal 'repos/limadelic/badge/actions/artifacts?per_page=100&page=1', path
  end
end
