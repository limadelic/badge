require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'
require_relative 'check_pages'

class CheckReportTest < Minitest::Test
  include CheckHelpers

  PR_PAGE = CheckPages::PR_PAGE
  PULLS = "repos/#{REPO}/pulls?state=open".freeze
  MAIN_LINE = 'The page of main (cukes) is not on the site: '.freeze
  PR_LINE = 'The page of PR 7 (cukes) is not on the site: '.freeze
  CLOSED_7 = 'PR 7 was closed meanwhile, its page is not checked'.freeze
  README = { "repos/#{REPO}/readme" => %(<img src="#{CAMO}" alt="cukes">) }.freeze

  def run_main(http)
    status = nil
    out, = capture_io { status = Check.run(base, api_of(routes), http, site_with(['main'])) }
    [status, out.lines.map(&:chomp)]
  end

  def run_pr(http, api)
    status = nil
    out, = capture_io { status = Check.run(base(pr_env), api, http, site_with(['7'])) }
    [status, out.lines.map(&:chomp)]
  end

  def pr_http(extra)
    ->(url) { served(pr_served(extra))[url] }
  end

  def closing_api(second)
    reads = 0
    api = Object.new
    stub(api).call do |path, *|
      next pr_api.fetch(path) unless path == PULLS

      reads += 1
      raise Check::Error, 'gh api failed' if reads > 1 && second.nil?

      reads == 1 ? "7\n" : second
    end
    api
  end

  def test_fault_is_printed_before_the_next_probe
    seen = nil
    http = lambda do |url|
      seen = $stdout.string.include?("#{MAIN_LINE}#{BADGE}: HTTP 404") if url == CAMO
      served(BADGE => bad_status)[url]
    end
    run_main(http)
    assert_equal true, seen
  end

  def test_each_fault_is_printed_once
    assert_equal [1, ["#{MAIN_LINE}#{BADGE}: HTTP 404"]], run_main(->(url) { served(BADGE => bad_status)[url] })
  end

  def test_open_pr_own_page_is_named_as_not_on_the_site
    http = pr_http(PR_PAGE => bad_status)
    assert_equal [1, ["#{PR_LINE}#{PR_PAGE}: HTTP 404"]], run_pr(http, api_of(pr_api))
  end

  def test_closed_pr_own_page_and_badge_are_printed_then_dropped
    http = pr_http(PR_PAGE => bad_status, PR_BADGE => bad_status)
    badge = "The page of PR 7 (cukes) is not on the site: #{PR_BADGE}: HTTP 404"
    expected = [badge, "#{PR_LINE}#{PR_PAGE}: HTTP 404", CLOSED_7]
    assert_equal [0, expected], run_pr(http, closing_api(''))
  end

  def reads_api(*reads)
    api = Object.new
    stub(api).call { |path, *| path == PULLS ? reads.shift : pr_api.merge(README).fetch(path) }
    api
  end

  def test_pr_closed_before_the_gone_verdict_is_green
    env = pr_env.merge('RESTORED' => '7/cukes')
    status = nil
    out, = capture_io do
      status = Check.run(base(env), reads_api("7\n", ''), pr_http(PR_BADGE => bad_status), site_with(['7']))
    end
    gone = "The page of PR 7 (cukes) was on the site and is gone: #{PR_BADGE}: HTTP 404"
    expected = ["#{PR_LINE}#{PR_BADGE}: HTTP 404", gone, CLOSED_7]
    assert_equal [0, expected], [status, out.lines.map(&:chomp)]
  end

  def test_closed_pr_keeps_the_fault_of_main
    status = nil
    out, = capture_io do
      status = Check.run(base(pr_env), reads_api("7\n", ''), pr_http(BADGE => bad_status, PR_BADGE => bad_status),
                         site_with(%w[7 main]))
    end
    expected = ["#{PR_LINE}#{PR_BADGE}: HTTP 404", "#{MAIN_LINE}#{BADGE}: HTTP 404", CLOSED_7]
    assert_equal [1, expected], [status, out.lines.map(&:chomp)]
  end

  def test_closed_pr_api_error_keeps_the_fault
    http = pr_http(PR_PAGE => bad_status, PR_BADGE => bad_status)
    assert_equal 1, run_pr(http, closing_api(nil)).first
  end

  def wip_pages
    served("#{PAGES}/wip/cukes/badge.json" => ok(JSON_OK), "#{PAGES}/wip/cukes/badge.svg" => ok(svg('cukes: 3/3')),
           "#{PAGES}/wip/cukes/cucumber.json" => bad_status)
  end

  def test_branch_own_page_is_named_as_not_on_the_site
    env = base('BRANCH' => 'wip', 'PREFIXES' => 'wip')
    api = { PULLS => '', "repos/#{REPO}/branches" => "wip\n" }
    http = wip_pages
    status = nil
    out, = capture_io { status = Check.run(env, api_of(api), ->(url) { http[url] }, site_with(['wip'])) }
    line = "The page of wip (cukes) is not on the site: #{PAGES}/wip/cukes/cucumber.json: HTTP 404"
    assert_equal [1, [line]], [status, out.lines.map(&:chomp)]
  end
end
