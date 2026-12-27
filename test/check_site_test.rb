require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'

class CheckSiteTest < Minitest::Test
  include CheckHelpers

  def test_empty_store_is_bad
    with_site([]) do |site|
      _out, err = capture_io { assert_equal 1, Check.run(base, api_of(routes), ->(_url) {}, Site.new(site)) }
      assert_equal "check: store is empty\n", err
    end
  end

  def test_main_run_without_main_prefix_is_bad
    with_site(['7']) do |site|
      _out, err = capture_io { assert_equal 1, Check.run(base, api_of(routes), ->(_url) {}, Site.new(site)) }
      assert_equal "check: store has no main prefix\n", err
    end
  end

  def test_files_in_store_are_not_prefixes
    with_site(['main/cukes']) do |site|
      File.write(File.join(site, 'main/cukes/badge.svg'), '')
      File.write(File.join(site, 'index.html'), '')
      served_http = ->(url) { served[url] }
      _out, err = capture_io { assert_equal 0, Check.run(base, api_of(routes), served_http, Site.new(site)) }
      assert_equal '', err
    end
  end
end
