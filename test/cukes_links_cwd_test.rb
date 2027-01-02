require 'minitest/autorun'
require 'cukes_report'
require_relative 'cukes_links_helpers'

class CukesLinksCwdTest < Minitest::Test
  include CukesLinks

  CODE = { 'code/features/a/b.feature' => 'Feature: Login', 'code/lib/x.rb' => 'x' }.freeze
  CODE_STEPS = { 'code/features/support/eli_steps.rb' => 'x' }.freeze

  def cuke(uri, text = 'boom')
    scenario(uri, 'logs in', STEP, [[0, 'FAILED', text]])
  end

  def tree_paths(nodes)
    nodes.flat_map { |n| [n['path'], *tree_paths(n.fetch('children', []))] }.compact.sort
  end

  def test_cuke_paths_from_the_root_with_a_uri_relative_to_code
    with_repo(CODE) do |origin|
      assert_equal %w[code/features/a code/features/a/b.feature],
                   tree_paths(linked(cuke('features/a/b.feature'), origin)['tree'])
    end
  end

  def test_cuke_paths_from_code_with_a_uri_relative_to_code
    with_repo(CODE) do |origin|
      Dir.chdir('code') do
        assert_equal %w[code/features/a code/features/a/b.feature],
                     tree_paths(linked(cuke('features/a/b.feature'), origin)['tree'])
      end
    end
  end

  def test_cuke_paths_from_the_root_with_an_absolute_uri
    with_repo(CODE) do |origin|
      assert_equal %w[code/features/a code/features/a/b.feature],
                   tree_paths(linked(cuke("#{Dir.pwd}/code/features/a/b.feature"), origin)['tree'])
    end
  end

  def test_cuke_paths_from_code_with_an_absolute_uri
    with_repo(CODE) do |origin|
      Dir.chdir('code') do
        assert_equal %w[code/features/a code/features/a/b.feature],
                     tree_paths(linked(cuke("#{Dir.pwd}/features/a/b.feature"), origin)['tree'])
      end
    end
  end

  def test_cuke_step_def_from_code_with_a_uri_relative_to_code
    with_repo(CODE.merge(CODE_STEPS)) do |origin|
      Dir.chdir('code') do
        step = leaf(linked(defined_step(cuke('features/a/b.feature')), origin))['steps'][0]
        assert_equal 'code/features/support/eli_steps.rb#L3', step['def']
      end
    end
  end

  def test_failure_place_from_code_with_a_uri_relative_to_code
    with_repo(CODE) do |origin|
      Dir.chdir('code') do
        places = leaf(linked(cuke('features/a/b.feature', 'at features/a/b.feature:12'), origin))['places']
        assert_equal({ 'features/a/b.feature:12' => 'code/features/a/b.feature#L12' }, places)
      end
    end
  end

  def test_failure_place_with_dot_dot_has_no_link
    with_repo(CODE.merge('x.rb' => 'x')) do |origin|
      refute leaf(linked(cuke('features/a/b.feature', 'at ../x.rb:2'), origin)).key?('places')
    end
  end
end
