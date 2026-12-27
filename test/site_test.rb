require 'minitest/autorun'
require 'rr'
require 'site'

class SiteTest < Minitest::Test
  def test_folders_skip_files_and_sort
    stub(Dir).children('_site') { %w[unit index.html main] }
    stub(File).directory? { |path| !path.end_with?('.html') }
    assert_equal %w[main unit], Site.new('_site').folders
  end

  def test_svg_is_seen_only_when_the_label_dir_has_it
    stub(File).file?('_site/main/cukes/badge.svg') { true }
    stub(File).file?('_site/unit/cukes/badge.svg') { false }
    site = Site.new('_site')
    assert site.svg?('main', 'cukes')
    refute site.svg?('unit', 'cukes')
  end
end
