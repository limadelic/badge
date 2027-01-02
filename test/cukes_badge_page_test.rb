require 'minitest/autorun'
require 'json'
require 'tempfile'
require 'cukes'
require 'cukes_report'
require_relative 'cukes_report_helpers'

class CukesBadgePageTest < Minitest::Test
  include CukesMessages

  STEPS = [{ 'text' => 'a user' }, { 'text' => 'a user' }].freeze

  RUN = [
    ['one', %w[passed passed]],
    ['two', %w[passed passed]],
    ['three', %w[passed passed]],
    ['four', %w[passed passed]],
    ['five', %w[passed passed]],
    ['failed', %w[failed skipped]],
    ['pending', %w[pending skipped]],
    ['skipped', %w[skipped skipped]],
    ['undefined', %w[undefined skipped]]
  ].freeze

  def messages
    RUN.flat_map do |name, statuses|
      results = statuses.each_with_index.map { |status, i| [i, status.upcase] }
      scenario("features/cli/#{name}.feature", name, STEPS, results)
    end
  end

  def step(status)
    { 'keyword' => 'Given ', 'name' => 'a user', 'result' => { 'status' => status } }
  end

  def cucumber
    elements = RUN.each_with_index.map do |(name, statuses), i|
      { 'type' => 'scenario', 'keyword' => 'Scenario', 'name' => name, 'line' => i + 3,
        'steps' => statuses.map { |s| step(s) } }
    end
    [{ 'uri' => 'features/cli/all.feature', 'elements' => elements }]
  end

  def badge
    Tempfile.create(['cucumber', '.json']) do |file|
      file.write(JSON.generate(cucumber))
      file.flush
      Cukes.summary(file.path)
    end
  end

  def page
    CukesReport.build(html(messages.flatten), 'eli').slice('total', 'passed', 'failed', 'pending')
  end

  def test_badge_and_page_count_the_same_run
    assert_equal({ 'total' => 9, 'passed' => 5, 'failed' => 2, 'pending' => 2 }, page)
    assert_equal '5/9', badge['message']
  end

  def test_page_counts_add_up_to_the_total
    counts = page
    assert_equal counts['total'], counts['passed'] + counts['failed'] + counts['pending']
  end
end
