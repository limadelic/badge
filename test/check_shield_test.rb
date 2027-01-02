require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'
require_relative 'check_runner'

class CheckShieldTest < Minitest::Test
  include CheckHelpers
  include CheckRunner

  SHIELD = %r{\Ahttps://img\.shields\.io/endpoint\?}

  def wrong_json
    JSON.generate(schemaVersion: 1, label: 'cukes', message: '91/91', color: 'brightgreen')
  end

  def test_shield_address_carries_the_version
    assert_equal "#{SHIELD_BADGE}&v=aaaaaaaa",
                 Check::Remote.shield(BADGE, 'aaaaaaaa')
  end

  def test_each_try_takes_a_new_version
    stub(SecureRandom).hex(4) { 'aaaaaaaa' }.times(1)
    stub(SecureRandom).hex(4) { 'bbbbbbbb' }
    check_with(gone('TRIES' => '2'), svgs: [], http: { BADGE => ok(wrong_json) })
    assert_received(@http) { |http| http.call("#{SHIELD_BADGE}&v=aaaaaaaa").once }
    assert_received(@http) { |http| http.call("#{SHIELD_BADGE}&v=bbbbbbbb").once }
  end

  def test_bad_first_try_then_good_passes
    stub(@http).call(SHIELD) { bad_status }.times(1)
    assert_equal [0, []], check_with(gone('TRIES' => '2'), svgs: [])
  end

  def test_wrong_picture_fails_with_its_reason
    expected = ["The page of main (cukes) is not on the site: #{BADGE}: shield svg lacks 91/91"]
    assert_equal [1, expected], check_with(gone('TRIES' => '3'), svgs: [], http: { BADGE => ok(wrong_json) })
  end

  def test_wrong_picture_is_asked_at_every_try
    check_with(gone('TRIES' => '3'), svgs: [], http: { BADGE => ok(wrong_json) })
    assert_received(@http) { |http| http.call(SHIELD).times(3) }
  end

  def test_folder_without_svg_is_checked_by_shields_only
    assert_equal [0, []], check_with(gone, svgs: [])
    assert_received(@http) { |http| http.call(SHIELD).once }
    assert_received(@http) { |http| http.call(%r{\Ahttps://limadelic\.github\.io/badge/main/cukes/badge\.svg}).times(0) }
  end
end
