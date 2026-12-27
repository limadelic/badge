require 'minitest/autorun'
require 'tmpdir'
require 'lint'

class LintTest < Minitest::Test
  FIXTURE = File.expand_path('fixtures/lint.json', __dir__)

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
      assert_match(/no files inspected/, error.message)
    end
  end

  def test_missing_file_fails
    error = assert_raises(Report::Error) { Lint.summary('/nope/lint.json') }
    assert_match(/no such file/, error.message)
  end

  def test_bad_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Lint.summary(write_json(dir, 'nope')) }
      assert_match(/bad json/, error.message)
    end
  end

  def test_missing_summary_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Lint.summary(write_json(dir, '{"files":[]}')) }
      assert_match(/missing summary/, error.message)
    end
  end
end
