require 'minitest/autorun'
require 'json'
require 'open3'
require 'themes/page'

class ThemesCukesListTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))

  def css
    PARTS['styles'].select { |row| row['kind'] == 'cukes' }
                   .map { |row| File.read(File.join(STAGE, row['file'])) }.join
  end

  def list = File.read(File.join(STAGE, 'matrix', 'cukes.css'))
  def js = File.read(File.join(STAGE, 'matrix', 'cukes.js'))

  def test_list_rows_in_three_looks
    out, status = Open3.capture2e(
      'node', File.join(__dir__, 'stage', 'list_row_test.js'), File.join(STAGE, 'shared'),
      File.join(__dir__, 'stage', 'storm', 'run.json')
    )
    assert status.success?, out
  end

  def test_list_has_no_bars_in_markup_or_css
    refute_includes js, "'cells'"
    refute_match(/^\.cells?\b/, css)
  end

  def test_list_width_is_one_clamp
    assert_includes list, 'clamp(300px, 28vw, 400px)'
  end

  def test_names_never_cut
    refute_match(/text-overflow:\s*ellipsis/, list)
    assert_includes list, 'overflow-wrap: anywhere'
  end
end
