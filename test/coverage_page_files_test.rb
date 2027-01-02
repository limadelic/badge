require 'minitest/autorun'
require 'origin'
require 'coverage_page'

class CoveragePageFilesTest < Minitest::Test
  def origin(*tracked)
    Origin.new('limadelic/made', 'a' * 40).tap do |origin|
      origin.define_singleton_method(:tracked) { Set.new(tracked) }
    end
  end

  def json(root = nil)
    meta = { 'simplecov_version' => '0.1.4' }.merge(root ? { 'root' => root } : {})
    { 'meta' => meta, 'coverage' => {
      '/made/ws/app/lib/a/x.rb' => { 'lines' => [1, 0] },
      '/made/ws/app/lib/b/x.rb' => { 'lines' => [0] }
    } }
  end

  def paths(json, origin)
    CoveragePage::Files.of(json, 'coverage.json', origin).map { |file| file['path'] }.sort
  end

  def test_same_basename_in_two_folders_keeps_the_tracked_path
    assert_equal ['lib/a/x.rb', 'lib/b/x.rb'], paths(json, origin('lib/a/x.rb', 'lib/b/x.rb'))
  end

  def test_tracked_path_found_at_the_longest_end
    nested = { 'coverage' => { '/made/ws/app/code/lib/a/x.rb' => { 'lines' => [1] } } }
    assert_equal ['code/lib/a/x.rb'], paths(nested, origin('code/lib/a/x.rb', 'lib/a/x.rb'))
  end

  def test_no_tracked_end_falls_back_to_the_basename
    assert_equal ['x.rb', 'x.rb'], paths(json, origin)
  end

  def test_no_private_part_of_the_path_is_shown
    shown = paths(json, origin('lib/a/x.rb'))
    assert_equal ['lib/a/x.rb', 'x.rb'], shown
    refute(shown.any? { |path| path.include?('made') || path.include?('ws') || path.start_with?('/') })
  end

  def test_meta_root_is_unchanged
    assert_equal ['lib/a/x.rb', 'lib/b/x.rb'], paths(json('/made/ws/app'), origin('code/lib/a/x.rb'))
  end

  def test_meta_root_at_the_repo_subfolder_shows_the_tracked_path
    nested = { 'meta' => { 'root' => '/made/ws/app/code' },
               'coverage' => { '/made/ws/app/code/lib/a.rb' => { 'lines' => [1] } } }
    assert_equal ['code/lib/a.rb'], paths(nested, origin('code/lib/a.rb'))
  end

  def test_no_origin_falls_back_to_the_basename
    assert_equal ['x.rb', 'x.rb'], paths(json, nil)
  end
end
