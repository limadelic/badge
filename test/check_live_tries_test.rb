require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'
require_relative 'check_pages'

class CheckLiveTriesTest < Minitest::Test
  include CheckHelpers

  OPEN_7 = { "repos/#{REPO}/pulls?state=open" => "7\n" }.freeze
  TIMED = { 'TRIES' => '24', 'GAP' => '15' }.freeze

  def setup
    @now = 0
    stub(Kernel).sleep { |secs| @now += secs }
  end

  def answer(extra = {})
    ->(url) { served(extra)[url] }
  end

  def run_clocked(env, http, extra = {})
    status = nil
    out, = capture_io do
      status = Check.run(base(env.merge(TIMED)), api_of(routes(extra)), http, site_with(['main']), -> { @now })
    end
    [status, out.lines.map(&:chomp)]
  end

  def test_own_page_gets_its_own_time_after_the_first_checks_use_theirs
    hits = 0
    http = lambda do |url|
      next bad_status if url == BADGE
      next bad_status if url == CheckPages::PAGE && (hits += 1) == 1

      served[url]
    end
    expected = ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404",
                "#{CheckPages::PAGE} was gone and came back after 15 s"]
    assert_equal [1, expected], run_clocked({}, http)
  end

  def test_own_page_first_try_good_is_not_logged
    assert_equal [0, []], run_clocked({}, answer)
  end

  def test_gone_folder_that_comes_back_is_logged
    hits = 0
    http = lambda do |url|
      next bad_status if url == PR_BADGE && (hits += 1) == 1

      answer(PR_BADGE => ok(JSON_OK)).call(url)
    end
    env = { 'RESTORED' => '7/cukes' }
    assert_equal [0, ['7/cukes was gone and came back after 15 s']], run_clocked(env, http, OPEN_7)
  end

  def test_gone_folder_first_try_good_is_not_logged
    assert_equal [0, []], run_clocked({ 'RESTORED' => '7/cukes' }, answer(PR_BADGE => ok(JSON_OK)), OPEN_7)
  end
end
