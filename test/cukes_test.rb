require 'minitest/autorun'
require 'tmpdir'
require 'cukes'

class CukesTest < Minitest::Test
  FIXTURE = File.expand_path('fixtures/cucumber.json', __dir__)

  def write_json(dir, body)
    path = File.join(dir, 'cucumber.json')
    File.write(path, body)
    path
  end

  def scenario(status, line = 1)
    { 'type' => 'scenario', 'line' => line, 'steps' => [{ 'result' => { 'status' => status } }] }
  end

  def feature(*elements)
    [{ 'elements' => elements }].to_json
  end

  def test_fixture_all_pass
    assert_equal({ 'message' => '3/3', 'color' => 'brightgreen' }, Cukes.summary(FIXTURE))
  end

  def test_one_failing_step_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, feature(scenario('passed', 1), scenario('failed', 2)))
      assert_equal({ 'message' => '1/2', 'color' => 'red' }, Cukes.summary(path))
    end
  end

  def test_retried_scenario_counts_once_by_last_attempt
    Dir.mktmpdir do |dir|
      path = write_json(dir, [{ 'uri' => 'a.feature', 'elements' => [scenario('failed'), scenario('passed')] }].to_json)
      assert_equal({ 'message' => '1/1', 'color' => 'brightgreen' }, Cukes.summary(path))
    end
  end

  def test_retried_scenario_failing_last_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, [{ 'uri' => 'a.feature', 'elements' => [scenario('passed'), scenario('failed')] }].to_json)
      assert_equal({ 'message' => '0/1', 'color' => 'red' }, Cukes.summary(path))
    end
  end

  def test_scenarios_without_line_count_apart
    Dir.mktmpdir do |dir|
      path = write_json(dir, feature(scenario('passed', nil), scenario('passed', nil), scenario('passed', nil)))
      assert_equal({ 'message' => '3/3', 'color' => 'brightgreen' }, Cukes.summary(path))
    end
  end

  def test_features_without_uri_count_apart
    Dir.mktmpdir do |dir|
      path = write_json(dir, [{ 'elements' => [scenario('passed')] }, { 'elements' => [scenario('passed')] }].to_json)
      assert_equal({ 'message' => '2/2', 'color' => 'brightgreen' }, Cukes.summary(path))
    end
  end

  def test_same_line_in_other_feature_counts_apart
    Dir.mktmpdir do |dir|
      features = [{ 'uri' => 'a.feature', 'elements' => [scenario('passed')] },
                  { 'uri' => 'b.feature', 'elements' => [scenario('passed')] }]
      path = write_json(dir, features.to_json)
      assert_equal({ 'message' => '2/2', 'color' => 'brightgreen' }, Cukes.summary(path))
    end
  end

  def test_failed_before_hook_is_red
    Dir.mktmpdir do |dir|
      hooked = scenario('passed').merge('before' => [{ 'result' => { 'status' => 'failed' } }])
      path = write_json(dir, feature(hooked))
      assert_equal({ 'message' => '0/1', 'color' => 'red' }, Cukes.summary(path))
    end
  end

  def test_failed_after_hook_is_red
    Dir.mktmpdir do |dir|
      hooked = scenario('passed').merge('after' => [{ 'result' => { 'status' => 'failed' } }])
      path = write_json(dir, feature(hooked))
      assert_equal({ 'message' => '0/1', 'color' => 'red' }, Cukes.summary(path))
    end
  end

  def test_no_scenarios_is_red
    Dir.mktmpdir do |dir|
      path = write_json(dir, feature)
      assert_equal({ 'message' => '0/0', 'color' => 'red' }, Cukes.summary(path))
    end
  end

  def test_background_is_not_counted
    Dir.mktmpdir do |dir|
      background = { 'type' => 'background', 'steps' => [{ 'result' => { 'status' => 'passed' } }] }
      path = write_json(dir, feature(background, scenario('passed')))
      assert_equal({ 'message' => '1/1', 'color' => 'brightgreen' }, Cukes.summary(path))
    end
  end

  def test_missing_file_fails
    error = assert_raises(Cukes::Error) { Cukes.summary('/nope/cucumber.json') }
    assert_match(/no such file/, error.message)
  end

  def test_bad_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Cukes::Error) { Cukes.summary(write_json(dir, 'nope')) }
      assert_match(/bad json/, error.message)
    end
  end

  def test_non_array_json_fails
    Dir.mktmpdir do |dir|
      error = assert_raises(Cukes::Error) { Cukes.summary(write_json(dir, '{"elements":[]}')) }
      assert_match(/not a cucumber json array/, error.message)
    end
  end
end
