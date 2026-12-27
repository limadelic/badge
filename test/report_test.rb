require 'minitest/autorun'
require 'tmpdir'
require 'report'

class ReportTest < Minitest::Test
  def write_json(dir, body)
    path = File.join(dir, 'data.json')
    File.write(path, body)
    path
  end

  def test_good_file_is_read
    Dir.mktmpdir do |dir|
      assert_equal({ 'summary' => {} }, Report.read(write_json(dir, '{"summary":{}}')))
    end
  end

  def test_missing_file_fails
    error = assert_raises(Report::Error) { Report.read('/nope/data.json') }
    assert_match(/no such file/, error.message)
  end

  def test_directory_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Report.read(dir) }
      assert_match(/cannot read: #{Regexp.escape(dir)}\z/, error.message)
    end
  end

  def test_bad_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Report.read(write_json(dir, 'nope')) }
      assert_match(/bad json/, error.message)
    end
  end

  def test_top_level_list_fails
    Dir.mktmpdir do |dir|
      path = write_json(dir, '[1]')
      error = assert_raises(Report::Error) { Report.read(path) }
      assert_equal "not a json object: #{path}", error.message
    end
  end

  def test_missing_key_fails
    Dir.mktmpdir do |dir|
      path = write_json(dir, '{"summary":{"example_count":1}}')
      error = assert_raises(Report::Error) { Report.dig(Report.read(path), path, 'summary', 'failure_count') }
      assert_match(/missing failure_count/, error.message)
    end
  end
end
