require 'minitest/autorun'
require 'tmpdir'
require 'open3'
require 'specs'

class SpecsTest < Minitest::Test
  FIXTURE = File.expand_path('fixtures/rspec.json', __dir__)
  CLI = File.expand_path('../lib/specs.rb', __dir__)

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

  def test_bad_json_exits_one_with_one_line
    Dir.mktmpdir do |dir|
      out, err, status = Open3.capture3(RbConfig.ruby, CLI, write_json(dir, 'nope'))
      assert_equal 1, status.exitstatus
      assert_equal '', out
      assert_match(/\Aspecs: bad json: [^\n]+\. Give the json report of rspec\.\n\z/, err)
    end
  end
end
