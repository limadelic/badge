require 'minitest/autorun'
require 'cukes_report'
require_relative 'cukes_report_helpers'

class CukesReportStatusTest < Minitest::Test
  include CukesMessages

  def status(messages)
    leaf(report(messages))['status']
  end

  def test_all_skipped_is_pending
    three = [{ 'text' => 'a user' }, { 'text' => 'a user' }]
    assert_equal 'pending', status(scenario(URI, 'logs in', three, [[0, 'SKIPPED'], [1, 'SKIPPED']]))
  end

  def test_passed_then_pending_then_skipped_is_pending
    three = [{ 'text' => 'a user' }, { 'text' => 'a user' }, { 'text' => 'a user' }]
    assert_equal 'pending', status(scenario(URI, 'logs in', three, [[0, 'PASSED'], [1, 'PENDING'], [2, 'SKIPPED']]))
  end

  def test_undefined_then_skipped_is_failed
    two = [{ 'text' => 'a user' }, { 'text' => 'a user' }]
    assert_equal 'failed', status(scenario(URI, 'logs in', two, [[0, 'UNDEFINED'], [1, 'SKIPPED']]))
  end

  def test_ambiguous_then_skipped_is_failed
    two = [{ 'text' => 'a user' }, { 'text' => 'a user' }]
    assert_equal 'failed', status(scenario(URI, 'logs in', two, [[0, 'AMBIGUOUS'], [1, 'SKIPPED']]))
  end

  def test_failed_then_skipped_is_failed
    two = [{ 'text' => 'a user' }, { 'text' => 'a user' }]
    assert_equal 'failed', status(scenario(URI, 'logs in', two, [[0, 'FAILED', 'boom'], [1, 'SKIPPED']]))
  end
end
