require 'minitest/autorun'
require 'themes/page'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesFixturesTest < Minitest::Test
  include CukesLinks

  def test_file_fixture_is_its_path
    with_repo('features/cli/fixtures/login.json' => '{}', FEATURE => 'Feature: Login') do |origin|
      report = linked(tagged(base, '@login:login'), origin)
      assert_equal({ '@login:login' => 'features/cli/fixtures/login.json' }, fixtures(report))
    end
  end

  def test_folder_fixture_is_its_folder_files
    files = { 'features/cli/json/a.txt' => 'x', 'features/cli/json/b.txt' => 'y', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      report = linked(tagged(base, '@x:json'), origin)
      assert_equal 'features/cli/json', fixtures(report)['@x:json']
      assert_equal %w[features/cli/json/a.txt features/cli/json/b.txt], report['files'].keys
    end
  end

  def test_tie_has_no_fixture
    files = { 'features/cli/x/json.txt' => 'x', 'features/cli/y/json.txt' => 'y', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      refute fixtures(linked(tagged(base, '@z:json'), origin))
    end
  end

  def test_no_points_has_no_fixture
    with_repo('features/other/json.txt' => 'x', FEATURE => 'Feature: Login') do |origin|
      refute fixtures(linked(tagged(base, '@z:json'), origin))
    end
  end

  def test_folder_holding_its_file_is_the_fixture
    with_repo('features/cli/x/notes/notes.md' => 'x', FEATURE => 'Feature: Login') do |origin|
      assert_equal 'features/cli/x/notes', fixtures(linked(tagged(base, '@x:notes'), origin))['@x:notes']
    end
  end

  def test_folder_holding_two_files_is_the_fixture
    files = { 'features/cli/x/notes/notes.md' => 'x', 'features/cli/x/notes/notes.txt' => 'y',
              FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      assert_equal 'features/cli/x/notes', fixtures(linked(tagged(base, '@x:notes'), origin))['@x:notes']
    end
  end

  def test_name_that_starts_another_is_no_holder
    files = { 'features/cli/x/note/a.md' => 'x', 'features/cli/x/note.md' => 'y', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      refute fixtures(linked(tagged(base, '@x:note'), origin)).to_h.key?('@x:note')
    end
  end

  def test_slash_name_is_its_segments
    with_repo('features/cli/json/json.txt' => 'x', FEATURE => 'Feature: Login') do |origin|
      report = linked(tagged(base, '@z:json/json'), origin)
      assert_equal 'features/cli/json/json.txt', fixtures(report)['@z:json/json']
    end
  end

  def test_not_text_fixture_is_a_note
    with_repo('features/cli/fixtures/login.json' => "\xFF".b, FEATURE => 'Feature: Login') do |origin|
      report = linked(tagged(base, '@login:login'), origin)
      assert_equal({ 'note' => 'not text' }, report['files']['features/cli/fixtures/login.json'])
    end
  end

  def test_script_end_tag_in_a_fixture_is_escaped_in_the_page
    with_repo('features/cli/fixtures/login.json' => 'a </script> b', FEATURE => 'Feature: Login') do |origin|
      page = Page.build(linked(tagged(base, '@login:login'), origin), 'cukes')
      assert_includes page, '\x3C/script> b'
      refute_includes page, 'a </script> b'
    end
  end

  def test_fixture_text_is_in_the_page_when_the_repo_is_public
    assert_includes built_page('false'), 'fixture-only-word'
  end

  def test_fixture_text_is_not_in_the_page_when_the_repo_is_private
    page = built_page('true')
    refute_includes page, 'fixture-only-word'
    assert_includes page, 'login.json'
  end

  def test_fixture_text_is_not_in_the_page_without_a_private_value
    refute_includes built_page(nil), 'fixture-only-word'
  end

  def test_fixture_text_is_not_in_the_page_for_an_empty_private_value
    refute_includes built_page(''), 'fixture-only-word'
  end

  def test_fixture_text_is_not_in_the_page_for_a_capitalized_false
    refute_includes built_page('False'), 'fixture-only-word'
  end

  def test_private_fixture_file_is_empty
    with_repo('features/cli/fixtures/login.json' => 'fixture-only-word', FEATURE => 'Feature: Login') do
      origin = Origin.of('REPO' => 'owner/repo', 'SHA' => Origin.git('rev-parse', 'HEAD').strip, 'PRIVATE' => 'true')
      report = linked(tagged(base, '@login:login'), origin)
      assert_equal({}, report['files']['features/cli/fixtures/login.json'])
    end
  end

  private

  def built_page(private_value)
    files = { 'features/cli/fixtures/login.json' => 'fixture-only-word', FEATURE => 'Feature: Login' }
    with_repo(files) do
      sha = Origin.git('rev-parse', 'HEAD').strip
      origin = Origin.of('REPO' => 'owner/repo', 'SHA' => sha, 'PRIVATE' => private_value)
      Page.build(linked(tagged(base, '@login:login'), origin), 'cukes')
    end
  end

  def fixtures(report)
    report['tree'][0]['children'][0]['fixtures']
  end
end
