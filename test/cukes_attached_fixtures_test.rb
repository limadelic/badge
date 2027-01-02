require 'minitest/autorun'
require 'json'
require 'cukes_report'
require_relative 'cukes_attached_helpers'

class CukesAttachedFixturesTest < Minitest::Test
  include CukesLinks
  include CukesAttachedHelpers

  LOGIN = 'features/cli/fixtures/login.json'.freeze
  LISTED = 'features/cli/state/listed.json'.freeze
  SPRIG_A = 'code/features/support/fixtures/homes/a/sprig.json'.freeze
  SPRIG_B = 'code/features/support/fixtures/homes/b/sprig.json'.freeze
  FILES = {
    LOGIN => '{}', LISTED => '{}', SPRIG_A => '{"a":1}', SPRIG_B => '{"b":2}', FEATURE => 'Feature: Login'
  }.freeze

  def test_tag_in_two_scenarios_gives_each_its_home_and_the_feature_both
    with_repo(FILES) do |origin|
      report = linked(two_homes, origin)
      assert_equal({ '@dude:sprig' => SPRIG_A }, named(report, 'logs in')['fixtures'])
      assert_equal({ '@dude:sprig' => SPRIG_B }, named(report, 'logs out')['fixtures'])
      assert_equal({ '@dude:sprig' => [SPRIG_A, SPRIG_B] }, feature_fixtures(report))
      assert_equal [SPRIG_A, SPRIG_B], report['files'].keys.grep(/sprig/)
    end
  end

  def two_homes
    feature_tags(joined(scenario_with('logs in', '@dude:sprig' => [SPRIG_A]),
                        scenario_with('logs out', '@dude:sprig' => [SPRIG_B])), '@dude:sprig')
  end

  def test_listed_file_is_the_fixture_of_its_tag
    with_repo(FILES) do |origin|
      report = linked(scenario_with('logs in', '@off:listed' => [LISTED]), origin)
      assert_equal({ '@off:listed' => LISTED }, named(report, 'logs in')['fixtures'])
    end
  end

  def test_tag_not_in_the_attachment_keeps_the_name_rule
    with_repo(FILES) do |origin|
      messages = feature_tags(scenario_with('logs in', '@dude:sprig' => [SPRIG_A]), '@dude:sprig', '@login:login')
      report = linked(messages, origin)
      assert_equal LOGIN, feature_fixtures(report)['@login:login']
      refute named(report, 'logs in')['fixtures'].key?('@login:login')
    end
  end

  def test_missing_path_is_left_out_and_a_tag_with_none_is_empty
    with_repo(FILES) do |origin|
      messages = scenario_with('logs in', '@dude:sprig' => ['code/features/gone.json', SPRIG_A],
                                          '@dude:gone' => ['features/cli/gone.json'])
      report = linked(messages, origin)
      assert_equal({ '@dude:sprig' => SPRIG_A, '@dude:gone' => [] }, named(report, 'logs in')['fixtures'])
      refute_includes JSON.generate(report), 'gone.json'
    end
  end

  def test_scenario_without_the_attachment_takes_the_name_rule_or_nothing_for_a_tag_attached_elsewhere
    with_repo(FILES) do |origin|
      logs_in = scenario_with('logs in', '@login:login' => [LISTED], '@dude:gone' => ['features/cli/gone.json'])
      messages = joined(logs_in, tagged_scenario('logs out', '@login:login', '@dude:gone'))
      report = linked(messages, origin)
      assert_equal({ '@login:login' => LISTED, '@dude:gone' => [] }, named(report, 'logs in')['fixtures'])
      assert_equal({ '@login:login' => LOGIN, '@dude:gone' => [] }, named(report, 'logs out')['fixtures'])
    end
  end

  def test_absolute_path_is_left_out
    with_repo(FILES) do |origin|
      report = linked(scenario_with('logs in', '@x:login' => ["/#{LOGIN}"]), origin)
      assert_equal({ '@x:login' => [] }, named(report, 'logs in')['fixtures'])
      refute_includes JSON.generate(report), LOGIN
    end
  end

  def test_bad_json_is_as_if_there_were_no_attachment
    with_repo(FILES) do |origin|
      report = linked(attached_scenario('logs in', 'not json'), origin)
      refute named(report, 'logs in').key?('fixtures')
    end
  end

  def test_wrong_shape_is_as_if_there_were_no_attachment
    with_repo(FILES) do |origin|
      report = linked(attached_scenario('logs in', '{"@x:y": "a"}'), origin)
      refute named(report, 'logs in').key?('fixtures')
    end
  end

  def test_last_attempt_is_the_one_that_counts
    with_repo(FILES) do |origin|
      messages = scenario(FEATURE, 'logs in', STEP, [[0, 'FAILED', 'x']], [[0, 'PASSED']])
      messages << attachment('rlogs in0', 'h', MEDIA, JSON.generate('@x:y' => [LOGIN]))
      messages << attachment('rlogs in1', 'h', MEDIA, JSON.generate('@x:y' => [LISTED]))
      assert_equal({ '@x:y' => LISTED }, named(linked(messages, origin), 'logs in')['fixtures'])
    end
  end

  def test_fixtures_media_in_a_step_is_neither_attached_nor_output
    with_repo(FILES) do |origin|
      messages = scenario(FEATURE, 'logs in', STEP, [[0, 'PASSED']])
      messages << attachment('rlogs in0', 't0', MEDIA, JSON.generate('@x:y' => []))
      step = named(linked(messages, origin), 'logs in')['steps'][0]
      refute step.key?('attached')
      refute step.key?('output')
    end
  end

  def test_text_attachment_is_still_the_output_and_no_fixtures_key
    with_repo(FILES) do |origin|
      messages = scenario(FEATURE, 'logs in', STEP, [[0, 'PASSED']])
      messages << attachment('rlogs in0', 't0', 'text/plain', 'plain text')
      report = linked(messages, origin)
      assert_equal 'plain text', named(report, 'logs in')['steps'][0]['output']
      refute named(report, 'logs in').key?('fixtures')
    end
  end
end
