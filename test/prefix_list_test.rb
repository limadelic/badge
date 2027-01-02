require 'minitest/autorun'
require 'fileutils'
require 'tmpdir'
require 'prefix'
require 'site'

class PrefixListTest < Minitest::Test
  def with_badges(dirs)
    Dir.mktmpdir do |dir|
      dirs.each { |name| FileUtils.mkdir_p(File.join(dir, name)) }
      yield dir
    end
  end

  def test_nothing_made_lists_nothing
    with_badges([]) { |dir| assert_equal [], Prefix.list(dir) }
  end

  def test_one_of_two_labels_made_lists_the_prefix
    with_badges(['7/cukes']) { |dir| assert_equal ['7'], Prefix.list(dir) }
  end

  def test_all_labels_made_lists_the_prefix_once
    with_badges(['7/cukes', '7/cover']) do |dir|
      assert_equal ['7'], Prefix.list(dir)
    end
  end

  def test_every_prefix_made_is_listed
    with_badges(['main/cukes', '7/cukes']) do |dir|
      assert_equal %w[7 main], Prefix.list(dir).sort
    end
  end

  def test_cli_lists_the_made_prefixes
    with_badges(['7/cukes']) do |dir|
      cli = File.expand_path('../lib/prefix.rb', __dir__)
      assert_equal "7\n", IO.popen(['ruby', cli, 'list', dir], &:read)
    end
  end

  def test_pr_opened_after_the_badge_job_keeps_its_folder
    Dir.mktmpdir do |site|
      FileUtils.mkdir_p(File.join(site, '30/cukes'))
      FileUtils.mkdir_p(File.join(site, '30/cover'))
      with_badges(['wip/cukes']) do |badges|
        Site.new(site).clear(Prefix.list(badges), ['cukes'])
      end
      assert_equal %w[30/cover 30/cukes], Dir.glob('*/*', base: site).sort
    end
  end

  def test_nothing_made_keeps_the_folder_on_site
    Dir.mktmpdir do |site|
      FileUtils.mkdir_p(File.join(site, '7/cukes'))
      with_badges([]) do |badges|
        Site.new(site).clear(Prefix.list(badges), ['cukes'])
      end
      assert File.exist?(File.join(site, '7/cukes'))
    end
  end
end
