require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'

class CheckRetryTest < Minitest::Test
  include CheckHelpers

  def test_camo_bad_for_twenty_tries_then_good_passes
    seen = 0
    http = lambda do |url|
      next served[url] unless url == CAMO

      seen += 1
      seen <= 20 ? ok(svg('cukes: not found')) : served[url]
    end
    assert_equal [0, []], run_with(base.except('TRIES'), routes, http)
    assert_equal 21, seen
  end
end
