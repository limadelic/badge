require 'minitest/autorun'
require 'origin'
require 'cukes_report'
require_relative 'cukes_report_helpers'

class CukesReportSpeedTest < Minitest::Test
  include CukesMessages

  FEATURES = 170
  SCENARIOS = 7
  TRACKED = 2200
  SECONDS = 10

  class Made < Origin
    attr_reader :asks

    def initialize(files)
      super('owner/made', 'a' * 40)
      @files = Set.new(files)
      @asks = Hash.new(0)
    end

    def tracked
      @asks[:tracked] += 1
      @files
    end

    def tracked?(path)
      @files.include?(path)
    end

    def place(path)
      @asks[:place] += 1
      super
    end

    def contents(_paths)
      {}
    end
  end

  def uri(index)
    "features/area#{index % 9}/feature#{index}.feature"
  end

  def files
    features = (0...FEATURES).map { |i| uri(i) }
    fixtures = (0...FEATURES).map { |i| "features/fixtures/t#{i}.json" }
    others = (0...(TRACKED - (2 * FEATURES))).map { |n| "lib/file#{n}.rb" }
    features + fixtures + others
  end

  def messages
    (0...FEATURES).flat_map do |i|
      (0...SCENARIOS).flat_map do |j|
        run = scenario(uri(i), "s#{i}-#{j}", STEP, [[0, 'PASSED', nil]])
        run[0]['gherkinDocument']['feature']['tags'] = [{ 'name' => "@json:t#{i}" }]
        run
      end
    end.flatten
  end

  def timed
    started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    result = yield
    [result, Process.clock_gettime(Process::CLOCK_MONOTONIC) - started]
  end

  def test_report_of_a_made_repo_asks_each_feature_a_fixed_few_times
    made = Made.new(files)
    report, seconds = timed { CukesReport.build(html(messages), 'eli', made) }
    assert_equal FEATURES * SCENARIOS, report['total']
    %i[place tracked].each { |ask| assert_operator made.asks[ask], :<=, 2 * FEATURES }
    assert_operator seconds, :<, SECONDS
  end
end
