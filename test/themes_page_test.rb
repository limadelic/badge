require 'minitest/autorun'
require 'json'
require 'themes/page'

class ThemesPageTest < Minitest::Test
  REPORT = { 'name' => '</script><script>alert(1)</script>' }.freeze
  PAGE = Page.build(REPORT, 'cukes')
  SWITCH = File.read(File.join(__dir__, '..', 'lib', 'themes', 'switch.js'), encoding: 'UTF-8')
  CUKES_SWITCH = File.read(File.join(__dir__, '..', 'lib/themes/stage/shared/cukes_switch.js'), encoding: 'UTF-8')
  FAKE_FILES = {
    'stage/fake/app.js' => "themePart(['fake'], function () {});",
    'stage/fake/style.css' => '.fake { color: red; }'
  }.freeze

  def test_cukes_page_has_no_pro
    refute_includes PAGE, 'data-theme="pro"'
    assert_includes PAGE, 'data-first="matrix"'
    assert_includes PAGE, '<input type="search" aria-label="Search scenarios" placeholder="Search">'
  end

  def test_build_page_has_no_classic
    refute_includes PAGE, 'data-theme="classic"'
    refute_includes PAGE, '<nav class="switch"'
    Dir[File.join(Page::DIR, 'stage', 'classic', '*.js')].each { |file| refute_includes PAGE, File.read(file) }
  end

  def test_build_page_names_only_its_theme_in_styles
    refute_includes PAGE, 'data-theme="matrix classic"'
  end

  def test_cukes_page_has_matrix_and_classic
    page = Page.cukes(REPORT, %w[matrix classic])
    assert page.include?('<button type="button" data-theme="matrix"'), 'no matrix button'
    assert page.include?('<button type="button" data-theme="classic"'), 'no classic button'
  end

  def test_one_theme_has_no_theme_buttons
    page = Page.cukes(REPORT, %w[matrix])
    refute_includes page, '<nav class="switch"'
    assert_includes page, 'data-move="full"'
  end

  def test_knobs_are_on_the_cukes_page
    assert_includes PAGE, '<input type="range" min="0.7" max="2.5" step="0.1"'
    assert_includes PAGE, '<div role="group" aria-label="motion"'
    assert_includes PAGE, 'data-move="off"'
    assert_includes PAGE, 'data-move="calm"'
    assert_includes PAGE, 'data-move="full"'
  end

  def test_knobs_are_not_on_the_specs_page
    refute_includes Page.build(REPORT, 'specs'), 'data-move="full"'
  end

  def test_calm_loads_before_the_cuke_themes
    calm = File.read(File.join(Page::DIR, 'stage', 'shared', 'calm.js'), encoding: 'UTF-8')
    cuke = File.read(File.join(Page::DIR, 'stage', 'matrix', 'cuke.js'), encoding: 'UTF-8')
    assert_operator PAGE.index(calm), :<, PAGE.index(cuke)
  end

  def test_each_theme_gets_a_button
    page = fake_page
    assert_includes page, '<button type="button" data-theme="matrix"'
    assert_includes page, '<button type="button" data-theme="fake"'
  end

  def test_each_theme_css_is_its_own_style
    style = '<style data-theme="fake" data-kind="cukes" media="not all">.fake { color: red; }</style>'
    assert_includes fake_page, style
  end

  def test_switch_stops_the_old_theme_before_it_mounts_the_new
    assert_operator CUKES_SWITCH.index('.unmount()'), :<, CUKES_SWITCH.index('.mount(')
  end

  def fake_page
    files = FAKE_FILES.merge('stage/shared/parts.json' => fake_parts)
    real = ->(name) { File.read(File.join(Page::DIR, name), encoding: 'UTF-8') }
    Page.cukes(REPORT, %w[matrix fake], ->(name) { files.fetch(name) { real.call(name) } })
  end

  def fake_parts
    parts = JSON.parse(File.read(File.join(Page::DIR, 'stage', 'shared', 'parts.json'), encoding: 'UTF-8'))
    parts['scripts'] << { 'file' => 'fake/app.js', 'themes' => ['fake'], 'kind' => 'cukes' }
    parts['styles'] << { 'file' => 'fake/style.css', 'themes' => ['fake'], 'kind' => 'cukes' }
    JSON.generate(parts)
  end

  def test_noscript_shows_green_result
    page = Page.build({ 'passed' => 266, 'failed' => 0 }, 'cukes')
    assert_includes page, '<noscript><p class="result">266 passed</p></noscript>'
  end

  def test_noscript_shows_red_result
    page = Page.build({ 'passed' => 263, 'failed' => 3 }, 'cukes')
    assert_includes page, '<noscript><p class="result">3 failed, 263 passed</p></noscript>'
  end

  def test_cukes_page_does_not_link_to_specs
    refute_includes PAGE, 'specs/index.html'
    refute_includes PAGE, SWITCH
  end

  def test_cuke_styles_wait_for_mount
    media = PAGE.scan(/<style data-theme="[^"]+" data-kind="cukes" media="([^"]+)"/).flatten
    refute_empty media
    assert_equal ['not all'] * media.size, media
  end

  def test_script_end_tag_in_a_name_does_not_break_the_page
    refute_includes PAGE, '</script><script>alert'
  end

  def test_report_reads_back_equal
    raw = PAGE[%r{window\.REPORT = (.*?);</script>}, 1]
    assert_equal REPORT, JSON.parse(raw.gsub('\x3C', '<'))
  end

  def test_pages_have_an_inline_icon
    assert_match %r{<link rel="icon" href="data:image/svg\+xml,}, PAGE
    assert_match %r{<link rel="icon" href="data:image/svg\+xml,}, Page.build(REPORT, 'specs')
  end

  def test_no_outside_url_is_loaded
    refute_match %r{https?://}, PAGE.gsub('http://www.w3.org/2000/svg', '')
  end
end
