require 'minitest/autorun'
require 'json'
require 'open3'
require 'tmpdir'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class DeepCukesTest < Minitest::Test
  include CukesLinks

  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  NODE = File.join(__dir__, 'stage', 'deep_cukes_test.js')
  CASES = [
    ['features/start.feature', 'Start', 'epsilon'],
    ['features/zoo/end.feature', 'End', 'zeta'],
    ['features/lint/rules.feature', 'Rules', 'alpha'],
    ['features/lint/md/rules.feature', 'Rules', 'beta'],
    ['features/lint/md/skill/rules.feature', 'Rules', 'gamma'],
    ['features/lint/md/skill/names.feature', 'Names', 'delta']
  ].freeze
  ORDER = "start\nzoo\nlint\nlint/md\nlint/md/skill\nlint/md/skill/rules\nlint/md/skill/names\n".freeze
  FILES = CASES.to_h { |uri, _, _| [uri, "Feature: x\n"] }.merge('features/support/order.txt' => ORDER)

  def messages
    CASES.flat_map do |uri, feature, word|
      msgs = scenario(uri, word, [{ 'text' => "#{word} step" }], [[0, 'PASSED']]).flatten
      msgs[0]['gherkinDocument']['feature']['name'] = feature
      msgs.find { |m| m['pickle'] }['pickle']['name'] = 'checks the rule'
      msgs
    end
  end

  def test_deep_cukes_page
    Dir.mktmpdir do |dir|
      report_file = File.join(dir, 'deep_cukes.json')
      with_repo(FILES) do |origin|
        File.write(report_file, JSON.generate(CukesReport.build(html(messages), 'owner/repo', origin)))
      end
      out, status = Open3.capture2e('node', NODE, SHARED, report_file)
      puts out
      assert status.success?, out
    end
  end
end
