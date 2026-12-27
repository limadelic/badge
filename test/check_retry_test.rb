require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'
require_relative 'check_runner'

class CheckRetryTest < Minitest::Test
  include CheckHelpers
  include CheckRunner

  def setup
    super
    camo_bad_for(20)
  end

  def camo_bad_for(tries)
    stub(@http).call(CAMO) { ok(svg('cukes: not found')) }.times(tries)
  end

  def retry_env
    base.except('TRIES')
  end

  def test_camo_bad_twenty_tries_then_good_passes
    assert_equal [0, []], check_with(retry_env)
  end

  def test_camo_asked_twenty_one_times
    check_with(retry_env)
    assert_received(@http) { |http| http.call(CAMO).times(21) }
  end
end
