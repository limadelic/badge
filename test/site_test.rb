require 'minitest/autorun'
require 'rr'
require 'site'

class SiteTest < Minitest::Test
  def test_folders_skip_files_and_sort
    stub(Dir).children('_site') { %w[unit index.html main] }
    stub(File).directory? { |path| !path.end_with?('.html') }
    assert_equal %w[main unit], Site.new('_site').folders
  end
end
