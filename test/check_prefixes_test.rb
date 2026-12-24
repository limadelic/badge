require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'

class CheckPrefixesTest < Minitest::Test
  include CheckHelpers

  def closed_pr_api
    { "repos/#{REPO}/pulls?state=open" => '', "repos/#{REPO}/branches" => "main\n" }
  end

  def closed_pr_http
    { PR_BADGE => bad_status }
  end

  def test_closed_pr_in_store_is_not_probed
    env = pr_env.merge('PREFIXES' => '7')
    assert_equal [0, []], check(env: env, api: closed_pr_api, http: closed_pr_http, dirs: ['7'])
  end

  def test_closed_pr_not_in_store_is_not_probed
    env = pr_env.merge('PREFIXES' => '7')
    assert_equal [0, []], check(env: env, api: closed_pr_api, http: closed_pr_http, dirs: ['main'])
  end

  def test_open_pr_is_probed
    assert_equal [1, ["#{PR_BADGE}: HTTP 404"]], pr_check(http: pr_served(PR_BADGE => bad_status))
  end

  def test_other_stale_dir_is_still_reported
    env = pr_env.merge('PREFIXES' => '7')
    assert_equal [1, ['stale badges dir: old/']], check(env: env, api: pr_api, http: pr_served, dirs: %w[7 old])
  end

  def test_main_is_probed_once
    seen = []
    http = lambda do |url|
      seen << url
      served[url]
    end
    assert_equal [0, []], run_with(base, routes, http)
    assert_equal 1, seen.count(BADGE)
  end

  def test_empty_prefixes_is_bad
    prefixes_error(base('PREFIXES' => ''))
  end

  def test_missing_prefixes_is_bad
    prefixes_error(base.except('PREFIXES'))
  end

  def prefixes_error(env)
    with_site(['main']) do |site|
      _out, err = capture_io { assert_equal 1, Check.run(env, Api.new(routes), ->(_url) {}, site) }
      assert_equal "check: PREFIXES is missing or blank\n", err
    end
  end
end
