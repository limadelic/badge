require 'minitest/autorun'
require 'themes/page'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesFixturesCwdTest < Minitest::Test
  include CukesLinks

  FILES = {
    'code/features/cli/fixtures/login.json' => '{}',
    'code/features/cli/login.feature' => 'Feature: Login'
  }.freeze

  def test_fixture_from_the_root_with_a_uri_relative_to_code
    with_repo(FILES) do |origin|
      assert_equal 'code/features/cli/fixtures/login.json', fixture(linked(tagged(base, '@login:login'), origin))
    end
  end

  def test_fixture_from_code_with_a_uri_relative_to_code
    with_repo(FILES) do |origin|
      Dir.chdir('code') do
        assert_equal 'code/features/cli/fixtures/login.json', fixture(linked(tagged(base, '@login:login'), origin))
      end
    end
  end

  private

  def fixture(report)
    report['tree'][0]['children'][0]['fixtures'].to_h['@login:login']
  end
end
