require 'minitest/autorun'
require 'themes/page'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesKindZincTest < Minitest::Test
  include CukesLinks

  def test_a_hit_without_the_kind_is_no_proof_when_the_name_hits_two_top_folders
    files = { 'features/support/fixtures/homes/rules/notes/zinc/a.txt' => 'x',
              'features/support/fixtures/state/zinc.json' => 'y',
              'features/rules/notes/zinc.feature' => 'Feature: Zinc' }
    with_repo(files) do |origin|
      report = linked(tagged_in('features/rules/notes/zinc.feature', '@off:zinc'), origin)
      refute fixtures(report).to_h.key?('@off:zinc')
    end
  end

  def test_a_hit_in_the_first_folder_of_the_feature_stays_without_the_kind
    files = { 'features/support/fixtures/cli/zinc/a.txt' => 'x',
              'features/support/fixtures/state/zinc.json' => 'y', FEATURE => 'Feature: Login' }
    with_repo(files) do |origin|
      assert_equal 'features/support/fixtures/cli/zinc',
                   fixtures(linked(tagged_in(FEATURE, '@off:zinc'), origin))['@off:zinc']
    end
  end

  def test_a_hit_with_the_kind_in_its_path_stays
    files = { 'features/support/fixtures/homes/rules/notes/zinc/a.txt' => 'x',
              'features/support/fixtures/state/off/zinc.json' => 'y',
              'features/rules/notes/zinc.feature' => 'Feature: Zinc' }
    with_repo(files) do |origin|
      report = linked(tagged_in('features/rules/notes/zinc.feature', '@off:zinc'), origin)
      assert_equal 'features/support/fixtures/state/off/zinc.json', fixtures(report)['@off:zinc']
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
