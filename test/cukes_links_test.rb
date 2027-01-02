require 'minitest/autorun'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesLinksTest < Minitest::Test
  include CukesLinks

  def test_origin_gives_source_and_sha
    with_repo(FEATURE => 'Feature: Login') do |origin|
      report = linked(base, origin)
      assert_equal 'https://github.com/owner/repo', report['source']
      assert_equal origin.sha, report['sha']
    end
  end

  def test_no_origin_adds_no_link_fields
    report = CukesReport.build(html(base.flatten), 'eli', nil)
    refute report.key?('source')
    refute report.key?('sha')
    refute report.key?('files')
    refute leaf(report).key?('places')
  end

  def test_folder_and_file_have_their_paths
    with_repo(FEATURE => 'Feature: Login') do |origin|
      file = linked(base, origin)['tree'][0]
      assert_equal 'features/cli', file['path']
      assert_equal FEATURE, file['children'][0]['path']
    end
  end

  def test_untracked_feature_has_no_path
    with_repo('other.txt' => 'x') do |origin|
      report = linked(base, origin)
      refute report['tree'][0].key?('path')
      refute report['tree'][0]['children'][0].key?('path')
    end
  end

  def test_file_has_the_feature_line
    with_repo(FEATURE => 'Feature: Login') do |origin|
      assert_equal 2, linked(base, origin)['tree'][0]['children'][0]['line']
    end
  end

  def test_step_has_the_one_definition_line
    with_repo('features/support/eli_steps.rb' => 'x') do |origin|
      assert_equal 'features/support/eli_steps.rb#L3', leaf(linked(defined_step(base), origin))['steps'][0]['def']
    end
  end

  def test_step_without_a_tracked_definition_has_no_def
    with_repo(FEATURE => 'Feature: Login') do |origin|
      refute leaf(linked(defined_step(base), origin))['steps'][0].key?('def')
    end
  end

  def test_step_with_two_definitions_has_no_def
    with_repo('features/support/eli_steps.rb' => 'x') do |origin|
      refute leaf(linked(defined_step(base, %w[d1 d2]), origin))['steps'][0].key?('def')
    end
  end

  def test_background_step_has_its_def
    with_repo('features/support/eli_steps.rb' => 'x') do |origin|
      step = leaf(linked(defined_step(with_background(base)), origin))['steps'][0]
      assert_equal 'features/support/eli_steps.rb#L3', step['def']
      assert_equal true, step['background']
    end
  end

  def test_failure_places_are_the_tracked_lines
    with_repo('features/cli/steps.rb' => 'x') do |origin|
      text = "at features/cli/steps.rb:12 and ./features/cli/steps.rb:7 and #{Dir.pwd}/features/cli/steps.rb:4 " \
             'and features/gone.rb:1 and ../x.rb:2'
      places = leaf(linked(base(text), origin))['places']
      assert_equal({ 'features/cli/steps.rb:12' => 'features/cli/steps.rb#L12',
                     './features/cli/steps.rb:7' => 'features/cli/steps.rb#L7',
                     "#{Dir.pwd}/features/cli/steps.rb:4" => 'features/cli/steps.rb#L4' }, places)
    end
  end

  def test_no_tracked_place_has_no_places
    with_repo('features/cli/steps.rb' => 'x') do |origin|
      refute leaf(linked(base('at features/gone.rb:1'), origin)).key?('places')
    end
  end

  def test_outline_row_is_linked_with_its_example_tags
    with_repo('features/cli/json/a.txt' => 'x', FEATURE => 'Feature: Login') do |origin|
      report = linked(outlined(base, '@json:json'), origin)
      assert_equal({ '@json:json' => 'features/cli/json' }, report['tree'][0]['children'][0]['fixtures'])
    end
  end

  def test_feature_in_a_folder_below_the_repo_links_to_its_repo_path
    with_repo("code/#{FEATURE}" => 'Feature: Login') do |origin|
      file = linked(base, origin)['tree'][0]['children'][0]
      assert_equal "code/#{FEATURE}", file['path']
      assert_equal 2, file['line']
    end
  end
end
