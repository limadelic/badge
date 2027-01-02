require 'minitest/autorun'
require 'rr'
require 'live_pages'

class LivePagesTest < Minitest::Test
  ROOT = 'https://limadelic.github.io/badge/'.freeze
  BOTH = "cukes=cucumber.json\nspecs=rspec.json".freeze

  def probed(env, live: [], pulls: ['7'])
    urls = []
    probe = Object.new
    stub(probe).present do |url|
      urls << url
      nil
    end
    pages = LivePages.new(env, probe, Tries::CLOCK, ->(_line) {})
    (pages.gone_checks(pulls, ROOT) + pages.page_checks(live, ROOT)).map(&:last).each(&:call)
    urls
  end

  def test_label_deployed_before_is_probed
    assert_equal ["#{ROOT}7/cukes/badge.json"], probed({ 'RESTORED' => '7/cukes', 'LABELS' => 'cukes=cucumber.json' })
  end

  def test_label_never_deployed_is_not_probed
    assert_equal ["#{ROOT}7/cukes/badge.json"], probed({ 'RESTORED' => '7/cukes', 'LABELS' => BOTH })
  end

  def test_closed_pr_is_not_probed
    assert_equal [], probed({ 'RESTORED' => '7/cukes', 'LABELS' => BOTH }, pulls: [])
  end

  def test_first_run_without_restore_probes_nothing
    assert_equal [], probed({ 'LABELS' => BOTH })
  end
end
