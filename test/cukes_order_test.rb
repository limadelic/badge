require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'themed'
require_relative 'cukes_links_helpers'

class CukesOrderTest < Minitest::Test
  include CukesLinks

  REPO = {
    'code/features/web/b.feature' => 'Feature: b',
    'code/features/cli/a.feature' => 'Feature: a',
    'code/features/cli/c.feature' => 'Feature: c',
    'code/features/support/order.txt' => "web/b\ncli/c\n"
  }.freeze
  ORDERED = %w[features/web/b.feature features/cli/c.feature features/cli/a.feature].freeze
  TODAY = %w[features/cli/c.feature features/cli/a.feature features/web/b.feature].freeze

  def messages
    [scenario('features/web/b.feature', 'one', STEP, [[0, 'PASSED']]),
     scenario('features/cli/c.feature', 'two', STEP, [[0, 'PASSED']]),
     scenario('features/cli/a.feature', 'three', STEP, [[0, 'PASSED']])].flatten
  end

  def uris(nodes)
    nodes.flat_map { |n| n['type'] == 'file' ? [n['uri']] : uris(n.fetch('children', [])) }
  end

  def page_uris(origin)
    Dir.mktmpdir do |dir|
      File.write(File.join(dir, 'cukes.html'), html(messages))
      page = File.read(Themed.add(dir, 'owner/repo', origin).first)
      uris(JSON.parse(page[%r{window\.REPORT = (.*?);</script>}m, 1])['tree'])
    end
  end

  def test_run_at_the_root_follows_the_order_file
    with_repo(REPO) { |origin| assert_equal ORDERED, page_uris(origin) }
  end

  def test_run_in_code_follows_the_order_file
    with_repo(REPO) do |origin|
      Dir.chdir('code') { assert_equal ORDERED, page_uris(origin) }
    end
  end

  def test_no_order_file_keeps_the_alphabetical_order
    files = REPO.reject { |path, _| path.end_with?('order.txt') }
    with_repo(files) { |origin| assert_equal TODAY, page_uris(origin) }
  end

  def test_no_origin_keeps_the_alphabetical_order
    assert_equal TODAY, uris(CukesReport.build(html(messages), 'eli')['tree'])
  end

  def test_no_git_keeps_the_alphabetical_order
    Dir.mktmpdir do |dir|
      Dir.chdir(dir) do
        origin = Origin.new('owner/repo', 'a' * 40)
        assert_equal TODAY, uris(CukesReport.build(html(messages), 'eli', origin)['tree'])
      end
    end
  end

  def test_the_folder_comes_from_the_first_feature_with_a_place
    with_repo(REPO) do |origin|
      gone = scenario('features/gone/x.feature', 'x', STEP, [[0, 'PASSED']]).flatten
      tree = CukesReport.build(html(gone + messages), 'eli', origin)['tree']
      assert_equal ORDERED + %w[features/gone/x.feature], uris(tree)
    end
  end

  def test_an_order_file_beside_the_features_is_not_read
    files = REPO.reject { |path, _| path.end_with?('support/order.txt') }
    files['code/features/order.txt'] = "web/b\n"
    with_repo(files) { |origin| assert_equal TODAY, page_uris(origin) }
  end

  def test_ordered_is_true_when_the_list_has_lines
    with_repo(REPO) do |origin|
      assert_equal true, CukesReport.build(html(messages), 'dude', origin)['ordered']
    end
  end

  def test_no_ordered_key_without_a_list
    files = REPO.reject { |path, _| path.end_with?('order.txt') }
    with_repo(files) { |origin| refute CukesReport.build(html(messages), 'dude', origin).key?('ordered') }
  end

  def test_no_ordered_key_with_a_blank_list
    files = REPO.merge('code/features/support/order.txt' => "\n \n")
    with_repo(files) { |origin| refute CukesReport.build(html(messages), 'dude', origin).key?('ordered') }
  end
end
