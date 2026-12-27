require 'minitest/autorun'
require 'tmpdir'
require 'specs'

class SpecsTest < Minitest::Test
  FIXTURE = File.expand_path('fixtures/rspec.json', __dir__)

  def write_json(dir, body)
    path = File.join(dir, 'specs.json')
    File.write(path, body)
    path
  end

  def json_for(examples:, failures: 0, pending: 0, errors: 0)
    summary = {
      'example_count' => examples,
      'failure_count' => failures,
      'pending_count' => pending,
      'errors_outside_of_examples_count' => errors
    }
    { 'summary' => summary }.to_json
  end

  def test_fixture_all_pass
    assert_equal({ 'message' => '3/3', 'color' => 'brightgreen' }, Specs.summary(FIXTURE))
  end

  def test_one_failure_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(examples: 3, failures: 1))
      assert_equal({ 'message' => '2/3', 'color' => 'red' }, Specs.summary(path))
    end
  end

  def test_one_pending_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(examples: 3, pending: 1))
      assert_equal({ 'message' => '2/3', 'color' => 'red' }, Specs.summary(path))
    end
  end

  def test_error_outside_examples_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(examples: 3, errors: 1))
      assert_equal({ 'message' => '3/3', 'color' => 'red' }, Specs.summary(path))
    end
  end

  def test_error_outside_examples_with_no_examples_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(examples: 0, errors: 1))
      assert_equal({ 'message' => '0/0', 'color' => 'red' }, Specs.summary(path))
    end
  end

  def test_no_examples_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, json_for(examples: 0))
      assert_equal({ 'message' => '0/0', 'color' => 'red' }, Specs.summary(path))
    end
  end

  def test_missing_file_fails
    error = assert_raises(Report::Error) { Specs.summary('/nope/specs.json') }
    assert_match(/no such file/, error.message)
  end

  def test_bad_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Specs.summary(write_json(dir, 'nope')) }
      assert_match(/bad json/, error.message)
    end
  end

  def test_missing_summary_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Specs.summary(write_json(dir, '{}')) }
      assert_match(/missing summary/, error.message)
    end
  end

  def test_missing_key_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Report::Error) { Specs.summary(write_json(dir, '{"summary":{"example_count":1}}')) }
      assert_match(/missing failure_count/, error.message)
    end
  end
end
