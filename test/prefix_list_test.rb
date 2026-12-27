require 'minitest/autorun'
require 'fileutils'
require 'tmpdir'
require 'prefix'
require 'site'

class PrefixListTest < Minitest::Test
  NO_GH = ->(_path) { raise 'gh must not be called' }
  NO_PR = ->(_path) { '[]' }

  def pr_env
    { 'REPO' => 'limadelic/badge', 'BRANCH' => 'unit', 'EVENT_NAME' => 'pull_request', 'PR_NUMBER' => '7' }
  end

  def push_env(branch)
    { 'REPO' => 'limadelic/badge', 'BRANCH' => branch, 'EVENT_NAME' => 'push' }
  end

  def with_badges(dirs)
    Dir.mktmpdir do |dir|
      dirs.each { |name| FileUtils.mkdir_p(File.join(dir, name)) }
      yield dir
    end
  end

  def test_only_label_failed_on_pr_keeps_run_prefix
    with_badges([]) { |dir| assert_equal ['7'], Prefix.list(pr_env, dir, NO_GH) }
  end

  def test_only_label_failed_on_main_keeps_main
    with_badges([]) { |dir| assert_equal ['main'], Prefix.list(push_env('main'), dir, NO_GH) }
  end

  def test_one_of_two_labels_failed_keeps_run_and_made_prefixes
    with_badges(['7/cukes']) { |dir| assert_equal ['7'], Prefix.list(pr_env, dir, NO_GH) }
  end

  def test_all_labels_made_lists_run_prefix_once
    with_badges(['7/cukes', '7/cover']) { |dir| assert_equal ['7'], Prefix.list(pr_env, dir, NO_GH) }
  end

  def test_made_prefixes_stay_listed_beside_the_run_prefix
    with_badges(['7/cukes']) { |dir| assert_equal %w[main 7], Prefix.list(push_env('main'), dir, NO_GH) }
  end

  def test_branch_without_pr_lists_its_prefix
    with_badges(['feature-x/cukes']) do |dir|
      assert_equal ['feature-x'], Prefix.list(push_env('feature/x'), dir, NO_PR)
    end
  end

  def test_cli_lists_the_run_prefix
    with_badges([]) do |dir|
      cli = File.expand_path('../lib/prefix.rb', __dir__)
      assert_equal "7\n", IO.popen(pr_env, ['ruby', cli, 'list', dir], &:read)
    end
  end

  def test_clear_takes_the_run_folder_out_when_its_label_failed
    Dir.mktmpdir do |site|
      FileUtils.mkdir_p(File.join(site, '7/cukes'))
      with_badges([]) do |badges|
        Site.new(site).clear(Prefix.list(pr_env, badges, NO_GH), ['cukes'])
      end
      refute File.exist?(File.join(site, '7/cukes'))
    end
  end
end
