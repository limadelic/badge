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
      assert_equal({ 'summary' => {} }, Report.read(write_json(dir, '{"summary":{}}'), 'rspec'))
    end
  end

  def test_missing_file_fails
    error = assert_raises(Report::Error) { Report.read('/nope/data.json', 'rspec') }
    assert_equal 'no such file: /nope/data.json. Write the rspec json report to this path before this step.',
                 error.message
  end

  def test_directory_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Report.read(dir, 'rspec') }
      assert_equal "cannot read: #{dir}. Give the json report of rspec.", error.message
    end
  end

  def test_bad_json_fails
    Dir.mktmpdir do |dir|
      path = write_json(dir, 'nope')
      error = assert_raises(Report::Error) { Report.read(path, 'rspec') }
      assert_equal "bad json: #{path}. Give the json report of rspec.", error.message
    end
  end

  def test_top_level_list_fails
    Dir.mktmpdir do |dir|
      path = write_json(dir, '[1]')
      error = assert_raises(Report::Error) { Report.read(path, 'rspec') }
      assert_equal "not a json object: #{path}. Give the json report of rspec.", error.message
    end
  end

  def test_missing_key_fails
    Dir.mktmpdir do |dir|
      path = write_json(dir, '{"summary":{"example_count":1}}')
      error = assert_raises(Report::Error) { Report.dig(Report.read(path, 'rspec'), path, 'rspec', 'summary', 'failure_count') }
      assert_equal "missing failure_count in #{path}. Give the json report of rspec.", error.message
    end
  end
end
