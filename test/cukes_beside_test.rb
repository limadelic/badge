require 'minitest/autorun'
require 'themes/page'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesBesideTest < Minitest::Test
  include CukesLinks

  FILES = 'features/cli/files.feature'.freeze

  def test_eli_moon_folder_is_the_fixture_beside_the_feature
    files = { 'features/support/fixtures/cli/files/moon/SKILL.md' => 'x',
              'features/support/fixtures/cli/files/moon/moon/notes.txt' => 'y',
              'features/support/fixtures/cli/files/moonlink/moon/notes.txt' => 'z',
              FILES => 'Feature: Files' }
    with_repo(files) do |origin|
      report = linked(tagged_in(FILES, '@local:moon'), origin)
      assert_equal 'features/support/fixtures/cli/files/moon', fixtures(report)['@local:moon']
      assert_includes report['files'].keys, 'features/support/fixtures/cli/files/moon/SKILL.md'
    end
  end

  def test_parent_folder_is_the_fixture_when_the_feature_folder_has_none
    files = { 'features/cli/moon/x.txt' => 'x', 'features/cli/other/moon/y.txt' => 'y', FILES => 'Feature: Files' }
    assert_fixture 'features/cli/moon', files, '@local:moon'
  end

  def test_folder_beats_name_md_beside_the_feature
    files = { 'features/cli/files/notes/a.txt' => 'x', 'features/cli/files/notes.md' => 'y', FILES => 'Feature: Files' }
    assert_fixture 'features/cli/files/notes', files, '@local:notes'
  end

  def test_beside_the_feature_wins_over_a_higher_score_far_away
    files = { 'features/cli/files/moon/a.txt' => 'x', 'features/local/cli/x/files/moon/b.txt' => 'y',
              FILES => 'Feature: Files' }
    assert_fixture 'features/cli/files/moon', files, '@local:moon'
  end

  def test_the_folder_beside_the_feature_keeps_a_repeated_segment
    files = { 'features/cli/cli/moon/m.txt' => 'x', 'features/local/x/cli/moon/n.txt' => 'y',
              'features/cli/cli.feature' => 'Feature: Cli' }
    with_repo(files) do |origin|
      report = linked(tagged_in('features/cli/cli.feature', '@local:moon'), origin)
      assert_equal 'features/cli/cli/moon', fixtures(report)['@local:moon']
    end
  end

  private

  def assert_fixture(path, files, tag)
    with_repo(files) do |origin|
      assert_equal path, fixtures(linked(tagged_in(FILES, tag), origin))[tag]
    end
  end

  def fixtures(report)
    report['tree'][0]['children'][0]['fixtures']
  end
end
