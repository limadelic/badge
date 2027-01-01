require 'minitest/autorun'
require 'json'
require 'open3'
require 'themes/page'

class ThemesCoverageTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')

  def test_coverage_stage_js
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'coverage_test.js'))
    assert status.success?, out
  end

  def test_here_stage_js
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'here_test.js'))
    assert status.success?, out
  end

  SLIDE = /\b(under|front|frames|stopY)\b|--stop\b|--backdrop\b|webp/
  PICTURE = %r{data:image/[^"'\s)]+}

  def test_coverage_files_name_no_slide_code
    %w[coverage/coverage.js coverage/coverage.css].each do |file|
      refute_match SLIDE, File.read(File.join(STAGE, file)), file
    end
  end

  def test_each_picture_stands_once_in_the_coverage_page
    pictures = Page.build(REPORT, 'coverage').scan(PICTURE).tally
    assert_operator pictures.size, :>=, 1, 'no picture in the page'
    pictures.each { |payload, count| assert_equal 1, count, payload[0, 40] }
  end
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))
  REPORT = { 'kind' => 'coverage', 'repo' => 'eli', 'count' => 3,
             'lines' => { 'covered' => 20, 'total' => 31, 'percent' => '64.5%' },
             'branches' => nil, 'tree' => [] }.freeze
  CUKES = { 'failed' => 0, 'passed' => 1 }.freeze

  def coverage_parts
    [*PARTS['scripts'], *PARTS['styles']].select { |row| row['kind'] == 'coverage' }
  end

  def test_coverage_js_and_css_are_in_all_three_themes
    files = coverage_parts.map { |row| row['file'] }
    assert_equal ['coverage/coverage.css', 'coverage/coverage.js'], files.sort
    coverage_parts.each { |row| assert_equal %w[matrix classic vice], row['themes'] }
  end

  def test_coverage_js_comes_before_cukes_js
    files = PARTS['scripts'].map { |row| row['file'] }
    assert_operator files.index('coverage/coverage.js'), :<, files.index('matrix/cukes.js')
  end

  def test_title_and_noscript
    html = Page.build(REPORT, 'coverage')
    assert_includes html, '<title>eli coverage</title>'
    assert_includes html, '<noscript><p class="result">64.5% of lines covered</p></noscript>'
  end

  def test_search_label_speaks_of_files
    html = Page.build(REPORT, 'coverage')
    assert_includes html, 'aria-label="Search files"'
    refute_includes html, 'Search scenarios'
    assert_includes Page.build(CUKES, 'cukes'), 'aria-label="Search scenarios"'
  end

  def test_all_three_theme_buttons
    html = Page.build(REPORT, 'coverage')
    %w[matrix classic vice].each do |name|
      assert_includes html, %(data-theme="#{name}" aria-pressed="false">#{name}</button>)
    end
  end

  def test_name_with_script_end_does_not_break_the_page
    tree = [{ 'type' => 'file', 'name' => '</script>.rb', 'path' => '</script>.rb' }]
    html = Page.build(REPORT.merge('tree' => tree), 'coverage')
    assert_equal html.scan('<script').size, html.scan('</script>').size
  end

  def test_cukes_page_gets_no_coverage_parts
    html = Page.build(CUKES, 'cukes')
    coverage_parts.each { |row| refute_includes html, File.read(File.join(STAGE, row['file'])), row['file'] }
    refute_includes html, '<title>eli coverage'
  end

  def test_coverage_page_gets_cukes_parts
    html = Page.build(REPORT, 'coverage')
    assert_includes html, File.read(File.join(STAGE, 'matrix', 'cukes.js'))
  end

  def test_coverage_style_carries_the_cukes_kind_mark
    html = Page.build(REPORT, 'coverage')
    refute_includes html, 'data-kind="coverage"'
    assert_includes html, 'data-theme="matrix classic vice" data-kind="cukes"'
  end

  def test_no_cuke_word_is_read_outside_script_and_style
    html = Page.build(REPORT, 'coverage').gsub(%r{<(script|style)\b.*?</\1>}m, '')
    spoken = html.gsub(/<[^>]*>/, ' ') + html.scan(/(?:aria-label|title|alt|placeholder)="([^"]*)"/).join(' ')
    assert_empty spoken.scan(/feature|scenario|step|cuke/i)
  end
end
