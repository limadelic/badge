require 'minitest/autorun'
require 'tmpdir'
require 'cukes'
require 'report'

class CukesBadTest < Minitest::Test
  def write_json(dir, body)
    path = File.join(dir, 'cucumber.json')
    File.write(path, body)
    path
  end

  def test_missing_file_fails
    error = assert_raises(Report::Error) { Cukes.summary('/nope/cucumber.json') }
    assert_equal 'no such file: /nope/cucumber.json. Write the cucumber json report to this path ' \
                 'before this step.', error.message
  end

  def test_bad_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Cukes.summary(write_json(dir, 'nope')) }
      assert_match(/\Abad json: .*\. Give the json report of cucumber\.\z/, error.message)
    end
  end

  def test_non_array_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Cukes.summary(write_json(dir, '{"elements":[]}')) }
      assert_match(/\Anot a cucumber json array: .*\. Give the json report of cucumber\.\z/, error.message)
    end
  end

  def test_list_of_non_objects_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Cukes.summary(write_json(dir, '[1]')) }
      assert_match(/\Anot a cucumber json array: .*\. Give the json report of cucumber\.\z/, error.message)
    end
  end

  def test_directory_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Cukes.summary(dir) }
      assert_match(/\Acannot read: .*\. Give the json report of cucumber\.\z/, error.message)
    end
  end
end
