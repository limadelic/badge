require 'minitest/autorun'
require 'themes/page'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesKindFixturesTest < Minitest::Test
  include CukesLinks

  ROSTER = {
    'features/support/fixtures/roster/agents/rules/notes/whoami.json' => 'a',
    'features/support/fixtures/roster/live/rules/notes/whoami.json' => 'b',
    'features/support/fixtures/homes/rules/notes/whoami/a.txt' => 'c',
    FEATURE => 'Feature: Login'
  }.freeze
  AGENTS = 'features/support/fixtures/roster/agents/rules/notes/whoami.json'.freeze
  LIVE = 'features/support/fixtures/roster/live/rules/notes/whoami.json'.freeze
  HOME = 'features/support/fixtures/homes/rules/notes/whoami'.freeze
  HOME_FILE = 'features/support/fixtures/homes/rules/notes/whoami/a.txt'.freeze

  def test_kind_folder_paths_are_one_fixture_in_fixed_order
    with_repo(ROSTER) do |origin|
      report = linked(tagged(base, '@roster:whoami'), origin)
      assert_equal [HOME, AGENTS, LIVE], fixtures(report)['@roster:whoami']
      assert_equal [HOME_FILE, AGENTS, LIVE], report['files'].keys
    end
  end

  def test_same_path_in_any_folder_is_a_fixture_of_the_kind
    files = { 'features/support/fixtures/roster/agents/rules/notes/kin.json' => 'a',
              'features/support/fixtures/roster/live/rules/notes/kin.json' => 'b',
              'features/support/fixtures/homes/rules/notes/kin/a.txt' => 'c', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      assert_equal ['features/support/fixtures/homes/rules/notes/kin',
                    'features/support/fixtures/roster/agents/rules/notes/kin.json',
                    'features/support/fixtures/roster/live/rules/notes/kin.json'],
                   fixtures(linked(tagged(base, '@roster:kin'), origin))['@roster:kin']
    end
  end

  def test_a_name_with_another_extension_is_no_sibling
    files = { 'features/support/fixtures/roster/agents/rules/notes/whoami.old.json' => 'a',
              LIVE => 'b', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      assert_equal LIVE, fixtures(linked(tagged(base, '@roster:whoami'), origin))['@roster:whoami']
    end
  end

  def test_same_path_under_no_kind_folder_has_no_fixture
    files = { 'features/cli/a/notes/whoami.json' => 'a', 'features/cli/b/notes/whoami.json' => 'b',
              FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      refute fixtures(linked(tagged(base, '@roster:whoami'), origin)).to_h.key?('@roster:whoami')
    end
  end

  def test_different_paths_in_the_kind_folder_have_no_fixture
    files = { 'features/support/fixtures/roster/agents/x/whoami.json' => 'a',
              'features/support/fixtures/roster/live/y/whoami.json' => 'b', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      refute fixtures(linked(tagged(base, '@roster:whoami'), origin)).to_h.key?('@roster:whoami')
    end
  end

  def test_beside_is_asked_first_even_when_the_kind_folder_holds_the_name
    files = { 'features/support/fixtures/roster/agents/rules/notes/kin2.json' => 'a',
              'features/support/fixtures/homes/rules/notes/kin2/a.txt' => 'c',
              'features/rules/notes/login.feature' => 'Feature: Login' }
    with_repo(files) do |origin|
      report = linked(tagged_in('features/rules/notes/login.feature', '@roster:kin2'), origin)
      assert_equal ['features/support/fixtures/homes/rules/notes/kin2',
                    'features/support/fixtures/roster/agents/rules/notes/kin2.json'],
                   fixtures(report)['@roster:kin2']
    end
  end

  def test_files_of_one_path_beat_the_folder_that_sorts_them
    files = { 'features/support/fixtures/roster/agents/rules/notes/agents.json' => 'a',
              'features/support/fixtures/roster/live/rules/notes/agents.json' => 'b', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      assert_equal ['features/support/fixtures/roster/agents/rules/notes/agents.json',
                    'features/support/fixtures/roster/live/rules/notes/agents.json'],
                   fixtures(linked(tagged(base, '@roster:agents'), origin))['@roster:agents']
    end
  end

  def test_beside_goes_before_the_kind_folder
    files = { 'features/support/fixtures/roster/agents/x/kin4.json' => 'a',
              'features/rules/notes/kin4/a.txt' => 'c',
              'features/rules/notes/login.feature' => 'Feature: Login' }
    with_repo(files) do |origin|
      report = linked(tagged_in('features/rules/notes/login.feature', '@roster:kin4'), origin)
      assert_equal 'features/rules/notes/kin4', fixtures(report)['@roster:kin4']
    end
  end

  def test_a_kind_folder_without_the_name_keeps_the_home_linked
    files = { 'features/support/fixtures/roster/agents/other.json' => 'a',
              'features/support/fixtures/homes/rules/notes/kin5/a.txt' => 'c',
              'features/support/fixtures/state/kin5.json' => 'b',
              'features/rules/notes/login.feature' => 'Feature: Login' }
    with_repo(files) do |origin|
      report = linked(tagged_in('features/rules/notes/login.feature', '@roster:kin5'), origin)
      assert_equal 'features/support/fixtures/homes/rules/notes/kin5', fixtures(report)['@roster:kin5']
    end
  end

  private

  def fixtures(report) = found(report['tree'])

  def found(node)
    case node
    when Hash then node['fixtures'] || node.each_value.filter_map { |v| found(v) }.first
    when Array then node.filter_map { |v| found(v) }.first
    end
  end
end
