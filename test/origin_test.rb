require 'minitest/autorun'
require 'origin'
require_relative 'origin_helpers'

class OriginTest < Minitest::Test
  include OriginRepo

  def test_sha_is_head_when_github_sha_equals_head
    repo_with('a.txt' => 'x') do |head|
      assert_equal head, Origin.of('REPO' => 'owner/repo', 'GITHUB_SHA' => head).sha
    end
  end

  def test_sha_is_env_sha_when_head_differs
    repo_with('a.txt' => 'x') do
      other = 'a' * 40
      assert_equal other, Origin.of('REPO' => 'owner/repo', 'GITHUB_SHA' => 'b' * 40, 'SHA' => other).sha
    end
  end

  def test_no_origin_without_a_repo_name
    repo_with('a.txt' => 'x') do |head|
      assert_nil Origin.of('GITHUB_SHA' => head, 'SHA' => head)
      assert_nil Origin.of('REPO' => 'a b', 'SHA' => head)
    end
  end

  def test_no_origin_without_git
    repo_with('a.txt' => 'x') do |head|
      path = ENV.fetch('PATH')
      ENV['PATH'] = ''
      assert_nil Origin.of('REPO' => 'owner/repo', 'SHA' => head)
    ensure
      ENV['PATH'] = path
    end
  end

  def test_no_origin_without_checkout
    Dir.mktmpdir do |dir|
      Dir.chdir(dir) { assert_nil Origin.of('REPO' => 'owner/repo', 'SHA' => 'a' * 40) }
    end
  end

  def test_tracked_paths_are_repo_paths_from_a_folder
    repo_with('code/features/a.txt' => 'x') do
      Dir.chdir('code') do
        assert_equal ['code/features/a.txt'], Origin.new('owner/repo', 'a' * 40).tracked.to_a
      end
    end
  end

  def test_public_is_only_the_exact_false_string
    repo_with('a.txt' => 'x') do |head|
      assert Origin.of('REPO' => 'owner/repo', 'SHA' => head, 'PRIVATE' => 'false').public?
      refute Origin.of('REPO' => 'owner/repo', 'SHA' => head, 'PRIVATE' => 'False').public?
      refute Origin.of('REPO' => 'owner/repo', 'SHA' => head, 'PRIVATE' => '').public?
      refute Origin.of('REPO' => 'owner/repo', 'SHA' => head).public?
    end
  end

  def test_no_contents_when_not_public
    repo_with('a.txt' => 'x') do
      assert_empty Origin.new('owner/repo', 'a' * 40).contents(['a.txt'])
    end
  end
end
