require 'minitest/autorun'
require 'tmpdir'
require 'open3'
require 'lint'

class LintTest < Minitest::Test
  FIXTURE = File.expand_path('fixtures/lint.json', __dir__)
  CLI = File.expand_path('../lib/lint.rb', __dir__)

  def write_json(dir, body)
    path = File.join(dir, 'lint.json')
    File.write(path, body)
    path
  end

  def json_for(offenses:, files: 2, severities: [])
    offenses_in_file = severities.map { |severity| { 'severity' => severity } }
    summary = { 'offense_count' => offenses, 'inspected_file_count' => files }
    { 'summary' => summary, 'files' => [{ 'offenses' => offenses_in_file }] }.to_json
  end

  def test_fixture_clean
    assert_equal({ 'message' => '0', 'color' => 'brightgreen' }, Lint.summary(FIXTURE))
  end

  def test_offenses_are_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(offenses: 3, severities: %w[error warning convention]))
      assert_equal({ 'message' => '3', 'color' => 'red' }, Lint.summary(path))
    end
  end

  def test_info_offenses_are_counted
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(offenses: 2, severities: %w[info info]))
      assert_equal({ 'message' => '2', 'color' => 'red' }, Lint.summary(path))
    end
  end

  def test_no_files_inspected_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Lint.summary(write_json(dir, json_for(offenses: 0, files: 0))) }
      assert_match(/rubocop looked at no files/, error.message)
    end
  end

  def test_no_files_inspected_exits_one_with_one_line
    Dir.mktmpdir do |dir|
      out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, json_for(offenses: 0, files: 0)))
      assert_equal [1, ''], [status.exitstatus, out]
      assert_match(/\Alint: rubocop looked at no files in [^\n]+\. Check the paths rubocop inspects\.\n\z/, err)
    end
  end

  def test_bad_json_exits_one_with_one_line
    Dir.mktmpdir do |dir|
      out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, 'nope'))
      assert_equal 1, status.exitstatus
      assert_equal '', out
      assert_match(/\Alint: bad json: [^\n]+\. Give the json report of rubocop\.\n\z/, err)
    end
  end
end
