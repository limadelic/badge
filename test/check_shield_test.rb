require 'minitest/autorun'
require 'rr'
require 'check'
require 'securerandom'
require_relative 'check_helpers'
require_relative 'check_runner'

class CheckShieldTest < Minitest::Test
  include CheckHelpers
  include CheckRunner

  SHIELD = %r{\Ahttps://img\.shields\.io/endpoint\?}

  def setup
    super
    versions = %w[aaaaaaaa bbbbbbbb].cycle
    stub(SecureRandom).hex(4) { versions.next }
  end

  def first_address
    "#{SHIELD_BADGE}&v=aaaaaaaa"
  end

  def second_address
    "#{SHIELD_BADGE}&v=bbbbbbbb"
  end

  def wrong_json
    JSON.generate(schemaVersion: 1, label: 'cukes', message: '91/91', color: 'brightgreen')
  end

  def two_tries
    stub(@http).call(first_address) { bad_status }
    check_with(base('TRIES' => '2'))
  end

  def test_first_try_asks_the_first_address
    two_tries
    assert_received(@http) { |http| http.call(first_address).once }
  end

  def test_bad_first_try_then_good_passes
    assert_equal [0, []], two_tries
  end

  def test_second_try_asks_the_new_address
    two_tries
    assert_received(@http) { |http| http.call(second_address).once }
  end

  def test_wrong_picture_fails_with_its_reason
    assert_equal [1, ["#{BADGE}: shield svg lacks 91/91"]],
                 check_with(base('TRIES' => '3'), http: { BADGE => ok(wrong_json) })
  end

  def test_wrong_picture_is_asked_at_every_try
    check_with(base('TRIES' => '3'), http: { BADGE => ok(wrong_json) })
    assert_received(@http) { |http| http.call(SHIELD).times(3) }
  end
end
