require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'
require_relative 'check_runner'

class CheckPrefixesTest < Minitest::Test
  include CheckHelpers
  include CheckRunner

  def other_pr_api
    { "repos/#{REPO}/pulls?state=open" => "7\n", "repos/#{REPO}/pulls/7" => pull('<p>hi</p>') }
  end

  def error_of(env)
    status, = check_with(env)
    [status, @err]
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

  def test_missing_prefixes_is_bad
    assert_equal [1, "check: PREFIXES is missing or blank\n"], error_of(base.compact.except('PREFIXES'))
  end

  def test_empty_prefixes_says_no_badge_was_made
    expected = "check: This run made no badge, the site still shows the old one\n"
    assert_equal [1, expected], error_of(base('PREFIXES' => ''))
  end

  def test_pr_of_other_branch_without_badge_is_good
    assert_equal [0, []], check_with(base, api: other_pr_api)
  end

  def test_open_pr_is_probed
    expected = ["The page of PR 7 (cukes) is not on the site: #{PR_BADGE}: HTTP 404"]
    http = pr_served(PR_BADGE => bad_status)
    assert_equal [1, expected], check_with(base(pr_env), api: pr_api, http:, dirs: ['7'])
  end

  def test_branch_dir_with_closed_pr_is_probed_while_branch_lives
    url = "#{PAGES}/unit/cukes/badge.json"
    assert_equal [1, ["The page of unit (cukes) is not on the site: #{url}: HTTP 404"]], branch_check(url)
  end

  def branch_check(url)
    env = base('BRANCH' => 'unit', 'PREFIXES' => 'unit')
    api = { "repos/#{REPO}/branches" => "main\nunit\n" }
    http = { url => bad_status, "#{PAGES}/unit/cukes/cucumber.json" => CheckPages.html_page }
    check_with(env, api:, http:, dirs: ['unit'])
  end

  def test_main_is_probed_on_pr_when_store_holds_main
    expected = ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404"]
    http = pr_served(BADGE => bad_status)
    assert_equal [1, expected], check_with(base(pr_env), api: pr_api, http:, dirs: %w[7 main])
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

  def test_push_run_reads_only_the_prefix_it_made
    wip = "#{PAGES}/wip/cukes/badge"
    http = { "#{wip}.json" => ok(JSON_OK), "#{wip}.svg" => ok(svg('cukes: 3/3')),
             "#{PAGES}/wip/cukes/cucumber.json" => CheckPages.html_page }
    api = { "repos/#{REPO}/pulls?state=open" => "30\n",
            "repos/#{REPO}/branches" => "main\nwip\n" }
    env = base('BRANCH' => 'wip', 'PREFIXES' => 'wip')
    assert_equal [0, []], check_with(env, api:, http:, dirs: %w[30 wip], svgs: ['wip'])
  end

  def test_pr_folder_gone_with_only_label_failed_is_bad
    expected = ['7/cukes has no badge.svg']
    assert_equal [1, expected], check_with(base(pr_env), api: pr_api, http: pr_served, dirs: %w[main], svgs: ['main'])
  end

  def test_main_folder_gone_is_bad
    assert_equal [1, []], check_with(base, dirs: ['7'])
    assert_equal "check: store has no main prefix\n", @err
  end

  def test_main_without_badge_svg_is_bad
    assert_equal [1, ['main/cukes has no badge.svg']], check_with(base, dirs: ['main'], svgs: [])
  end
end
