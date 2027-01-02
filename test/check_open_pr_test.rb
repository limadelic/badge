require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'

class CheckOpenPrTest < Minitest::Test
  include CheckHelpers

  OPEN_7 = { "repos/#{REPO}/pulls?state=open" => "7\n" }.freeze

  def test_open_pr_folder_gone_after_deploy_is_red
    env = { 'RESTORED' => '7/cukes' }
    expected = ["The page of PR 7 (cukes) was on the site and is gone: #{PR_BADGE}: HTTP 404"]
    assert_equal [1, expected], check(env:, api: OPEN_7, http: { PR_BADGE => bad_status })
  end

  def test_closed_pr_folder_gone_is_not_read
    env = { 'RESTORED' => '7/cukes' }
    assert_equal [0, []], check(env:, http: { PR_BADGE => bad_status })
  end

  def test_pr_never_deployed_is_no_fault
    env = { 'RESTORED' => '3/cukes' }
    assert_equal [0, []], check(env:, api: OPEN_7, http: { PR_BADGE => bad_status })
  end

  def test_first_run_without_last_deploy_is_not_red
    assert_equal [0, []], check(api: OPEN_7, http: { PR_BADGE => bad_status })
  end

  def test_open_pr_folder_404_then_200_is_green
    calls = 0
    http = lambda do |url|
      next bad_status if url == PR_BADGE && (calls += 1) == 1

      served(PR_BADGE => ok(JSON_OK))[url]
    end
    env = { 'RESTORED' => '7/cukes', 'TRIES' => '2' }
    assert_equal [0, ['7/cukes was gone and came back after 0 s']], run_with(base(env), routes(OPEN_7), http)
  end

  def test_gone_probe_comes_before_the_camo_and_page_probes
    urls = []
    http = lambda do |url|
      urls << url
      served(PR_BADGE => bad_status)[url]
    end
    run_with(base({ 'RESTORED' => '7/cukes' }), routes(OPEN_7), http)
    assert_operator urls.index(PR_BADGE), :<, urls.index(CAMO)
  end

  def test_pr_closed_while_checked_is_printed_then_dropped
    gone = "The page of PR 7 (cukes) was on the site and is gone: #{PR_BADGE}: HTTP 404"
    expected = [gone, 'PR 7 was closed meanwhile, its page is not checked']
    assert_equal [0, expected], check_reading(%(7\n), '', env: { 'RESTORED' => '7/cukes' })
  end

  def test_pr_still_open_after_the_miss_is_red
    expected = ["The page of PR 7 (cukes) was on the site and is gone: #{PR_BADGE}: HTTP 404"]
    assert_equal [1, expected], check_reading("7\n", "7\n", env: { 'RESTORED' => '7/cukes' })
  end

  def reading(reads)
    api = Object.new
    stub(api).call { |path, *| path.include?('pulls?state=open') ? reads.shift : routes(OPEN_7).fetch(path) }
    api
  end

  def check_reading(*reads, env:)
    http = ->(url) { served(PR_BADGE => bad_status)[url] }
    status = nil
    out, = capture_io { status = Check.run(base(env), reading(reads), http, site_with(['main'])) }
    [status, out.lines.map(&:chomp)]
  end
end
