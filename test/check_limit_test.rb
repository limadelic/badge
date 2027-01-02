require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'

class CheckLimitTest < Minitest::Test
  include CheckHelpers

  SHIELDS = 'https://img.shields.io'.freeze

  def timed_get
    mock(Net::HTTP).start('img.shields.io', 443, use_ssl: true, open_timeout: 10, read_timeout: 10, max_retries: 0) { nil }
    Fetch.get(SHIELD_BADGE, [])
  end

  def timeout_get
    stub(Net::HTTP).start { raise Net::ReadTimeout }
    Fetch.get(BADGE, [])
  end

  def timeout_then_good
    seen = 0
    lambda do |url|
      next served[url] unless url.start_with?(SHIELDS)

      seen += 1
      seen == 1 ? nil : ok('cukes 3/3')
    end
  end

  def bad_badge
    ->(url) { served(BADGE => bad_status)[url] }
  end

  def shields_down
    ->(url) { url.start_with?(SHIELDS) ? Reply.new('520', '', {}) : served[url] }
  end

  def timed_run(clock, http, env, svgs)
    status = nil
    out, = capture_io { status = Check.run(env, api_of(routes), http, site_with(['main'], svgs:), clock) }
    [status, out.lines.map(&:chomp)]
  end

  def run_at(step, http, env = base('TRIES' => '24'), svgs = ['main'])
    now = count = 0
    feed = lambda do |url|
      next http.call(url) unless url == BADGE

      count += 1
      now += step
      http.call(url)
    end
    status, lines = timed_run(-> { now }, feed, env, svgs)
    [status, lines, count]
  end

  def gapped_run(step)
    stub(Kernel).sleep { nil }
    run_at(step, bad_badge, base('TRIES' => '24', 'GAP' => '15'))
  end

  def test_request_waits_at_most_ten_seconds
    assert_nil timed_get
  end

  def test_timed_out_request_is_no_response
    assert_nil timeout_get
  end

  def test_timed_out_shield_is_tried_again
    assert_equal [0, []], run_with(gone('TRIES' => '2'), routes, timeout_then_good, ['main'], svgs: [])
  end

  def test_retries_just_before_the_limit
    assert_equal [1, ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404"], 2], run_at(179.9, bad_badge)
  end

  def test_stops_retries_just_after_the_limit
    assert_equal [1, ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404"], 1], run_at(180.1, bad_badge)
  end

  def test_shields_down_at_the_limit_names_shields
    reason = 'The page of main (cukes) is not on the site: ' \
             "#{BADGE}: shields.io does not answer (HTTP 520); our badge.json is right"
    assert_equal [1, [reason], 2], run_at(179.9, shields_down, gone('TRIES' => '24'), [])
  end

  def test_shields_no_response_names_shields
    reason = 'The page of main (cukes) is not on the site: ' \
             "#{BADGE}: shields.io does not answer (no response); our badge.json is right"
    assert_equal [1, [reason]], check(env: gone, svgs: [], http: { SHIELD_BADGE => nil })
  end

  def test_gap_fifteen_at_164_seconds_tries_once_more
    assert_equal [1, ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404"], 2], gapped_run(164)
  end

  def test_gap_fifteen_at_165_seconds_stops
    assert_equal [1, ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404"], 1], gapped_run(165)
  end

  def clock_after_two_settles
    now = 0
    stub(Kernel).sleep { nil }
    tries = Tries.new({ 'TRIES' => '24', 'GAP' => '15' }, -> { now })
    bad = lambda do
      now += 100
      'bad'
    end
    tries.settle(&bad)
    tries.settle(&bad)
    now
  end

  def test_second_settle_counts_from_the_run_start
    assert_equal 300, clock_after_two_settles
  end

  def test_default_clock_reads_the_monotonic_time
    assert_in_delta Process.clock_gettime(Process::CLOCK_MONOTONIC), Tries::CLOCK.call, 1
  end

  def test_main_without_branch_exits_one_naming_the_key
    assert_equal [1, "check: key not found: \"BRANCH\"\n"], main_run({})
  end
end
