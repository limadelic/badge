require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'
require_relative 'check_runner'

class CheckPrefixesTest < Minitest::Test
  include CheckHelpers
  include CheckRunner

  def branch_url
    "#{PAGES}/unit/cukes/badge.json"
  end

  def branch_api
    { "repos/#{REPO}/branches" => "main\nunit\n" }
  end

  def other_pr_api
    { "repos/#{REPO}/pulls?state=open" => "7\n", "repos/#{REPO}/pulls/7" => pull('<p>hi</p>') }
  end

  def error_of(env)
    [run_check(env), @err]
  end

  def self.closed_pr_rows
    [['in_store', ['7']], ['not_in_store', ['main']]]
  end

  closed_pr_rows.each do |name, dirs|
    define_method("test_closed_pr_#{name}_is_not_probed") do
      assert_equal [0, []], check_with(base(pr_env), http: { PR_BADGE => bad_status }, dirs:)
      assert_received(@http) { |http| http.call(PR_BADGE).times(0) }
    end
  end

  def self.blank_prefix_rows
    [['empty', ''], ['missing', nil]]
  end

  blank_prefix_rows.each do |name, value|
    define_method("test_#{name}_prefixes_is_bad") do
      assert_equal [1, "check: PREFIXES is missing or blank\n"], error_of(base('PREFIXES' => value).compact)
    end
  end

  def test_pr_of_other_branch_without_badge_is_good
    assert_equal [0, []], check_with(base, api: other_pr_api)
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

  def test_other_stale_dir_is_good
    assert_equal [0, []], check_with(base(pr_env), api: pr_api, http: pr_served, dirs: %w[7 old])
  end

  def test_main_is_probed_once
    assert_equal [0, []], check_with(base)
    assert_received(@http) { |http| http.call(BADGE).once }
  end
end
