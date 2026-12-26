require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'

class CheckPrefixesTest < Minitest::Test
  include CheckHelpers

  def setup
    @api = Object.new
    @http = Object.new
    stub(File).directory? { true }
  end

  def branch_url
    "#{PAGES}/unit/cukes/badge.json"
  end

  def branch_api
    { "repos/#{REPO}/branches" => "main\nunit\n" }
  end

  def run_check(env, api: {}, http: {}, dirs: ['main'])
    stub(Dir).children('_site') { dirs }
    stub(@api).call { |path, *| routes(api).fetch(path) }
    stub(@http).call { |url| served(http)[url] }
    status = nil
    @out, @err = capture_io { status = Check.run(env, @api, @http) }
    status
  end

  def check_with(env, api: {}, http: {}, dirs: ['main'])
    status = run_check(env, api:, http:, dirs:)
    [status, @out.lines.map(&:chomp)]
  end

  def error_of(env)
    [run_check(env), @err]
  end

  def test_closed_pr_in_store_is_not_probed
    assert_equal [0, []], check_with(base(pr_env), http: { PR_BADGE => bad_status }, dirs: ['7'])
    assert_received(@http) { |http| http.call(PR_BADGE).times(0) }
  end

  def test_closed_pr_not_in_store_is_not_probed
    assert_equal [0, []], check_with(base(pr_env), http: { PR_BADGE => bad_status }, dirs: ['main'])
    assert_received(@http) { |http| http.call(PR_BADGE).times(0) }
  end

  def test_open_pr_is_probed
    assert_equal [1, ["#{PR_BADGE}: HTTP 404"]],
                 check_with(base(pr_env), api: pr_api, http: pr_served(PR_BADGE => bad_status), dirs: ['7'])
  end

  def test_branch_dir_with_closed_pr_is_probed_while_branch_lives
    env = base('BRANCH' => 'unit', 'PREFIXES' => 'unit')
    assert_equal [1, ["#{branch_url}: HTTP 404"]],
                 check_with(env, api: branch_api, http: { branch_url => bad_status }, dirs: ['unit'])
  end

  def test_main_is_probed_on_pr_when_store_holds_main
    assert_equal [1, ["#{BADGE}: HTTP 404"]],
                 check_with(base(pr_env), api: pr_api, http: pr_served(BADGE => bad_status), dirs: %w[7 main])
  end

  def test_main_is_not_probed_on_pr_without_main_in_store
    assert_equal [0, []], check_with(base(pr_env), api: pr_api, http: pr_served, dirs: ['7'])
    assert_received(@http) { |http| http.call(BADGE).times(0) }
  end

  def test_other_stale_dir_is_still_reported
    assert_equal [1, ['stale badges dir: old/']],
                 check_with(base(pr_env), api: pr_api, http: pr_served, dirs: %w[7 old])
  end

  def test_main_is_probed_once
    assert_equal [0, []], check_with(base)
    assert_received(@http) { |http| http.call(BADGE).once }
  end

  def test_empty_prefixes_is_bad
    assert_equal [1, "check: PREFIXES is missing or blank\n"], error_of(base('PREFIXES' => ''))
  end

  def test_missing_prefixes_is_bad
    assert_equal [1, "check: PREFIXES is missing or blank\n"], error_of(base.except('PREFIXES'))
  end
end
