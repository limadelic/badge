require 'minitest/autorun'
require 'open3'

class ThemesUnderTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RUN = File.join(__dir__, 'stage', 'shared', 'run.json')
  SHARED = File.read(File.join(STAGE, 'shared', 'monitors.css'))
  CUKES = File.read(File.join(STAGE, 'matrix', 'cukes.js'))
  CUKES_CSS = File.read(File.join(STAGE, 'matrix', 'cukes.css'))
  CLASSIC_CSS = File.read(File.join(STAGE, 'classic', 'classic.css'))

  def test_the_root_gets_the_under_class_in_decide
    assert_includes CUKES, "root.classList.toggle('under',"
  end

  def test_the_under_layer_stands_in_front_of_the_page
    assert_includes SHARED, ".under .monitors {\n  z-index: 5;\n}"
  end

  def test_the_front_takes_the_clicks_and_the_rest_does_not
    assert_includes SHARED,
                    ".under .monitors .front {\n  display: block;\n  position: fixed;\n  inset: 0;\n  " \
                    'pointer-events: auto;'
  end

  STAGE_CSS = %w[shared/page.css shared/calm.css matrix/cukes.css shared/monitors.css].map do |f|
    File.read(File.join(STAGE, f))
  end.join("\n")

  def z(selector)
    rules = STAGE_CSS.scan(/([^{}]+)\{([^{}]*)\}/m).select do |sels, _|
      sels.split(',').map(&:strip).include?(selector)
    end
    rules.map { |_, body| body[/z-index:\s*(-?\d+)/, 1] }.compact.last.to_i
  end

  def test_the_bar_the_sheet_and_the_tips_stay_above_the_monitors
    ['.bar', 'body.sheet .list', '.sheet .list', '.calm .panel'].each { |s| assert_operator z(s), :>, 5, s }
  end

  def test_the_band_the_page_the_cards_and_the_verdict_stay_below_the_monitors
    ['.band', '.page', '.block', '.terminal', '.card', '.verdict'].each { |s| assert_operator z(s), :<, 5, s }
  end

  def test_the_monitors_take_no_clicks_of_their_own
    assert_match(/\.monitors \{[^}]*pointer-events: none/, SHARED)
  end

  def test_the_reading_line_is_the_bar_or_the_monitors_foot
    assert_includes CUKES, 'const line = () => Math.max(bar.getBoundingClientRect().bottom, stopY);'
    assert_match(/function offOf\(sec, q = typed\(\)\) \{\n.*?const barB = line\(\);/m, CUKES)
    assert_match(/function markHere\(\) \{\n    const barB = line\(\);/, CUKES)
    assert_match(/markHere\(\);\n    const barB = line\(\);/, CUKES)
  end

  def test_nothing_sticks_while_the_monitors_stand_under
    assert_match(
      /const stick = f => \{\n    const h = f\.h2;\n    if \(stopY > 0 \|\| h\.matches\(':hover'\)\) return;/, CUKES
    )
  end

  def test_the_blocks_and_titles_scroll_free_under_the_monitors
    assert_includes SHARED, ".under .block,\n  .under .title {\n    position: relative;\n    top: auto;"
  end

  def test_the_list_hides_its_scroll_bar_under_the_monitors
    assert_includes SHARED, "    scroll-padding-top: calc(var(--stop) - var(--bar-h));\n    scrollbar-width: none;\n  }"
  end

  def test_the_list_hides_its_webkit_scroll_bar_under_the_monitors
    assert_includes SHARED, ".under .list::-webkit-scrollbar {\n    display: none;\n  }"
  end

  def test_the_scroll_padding_stops_the_cards_at_the_monitors_foot
    assert_includes SHARED, "html:has(.under) {\n    scroll-padding-top: calc(var(--stop) - var(--bar-h));"
    assert_match(/:root \{[^}]*--bar-h: 48px/m, CUKES_CSS)
  end

  def test_the_scroll_padding_clears_with_the_stop_at_unmount
    assert_includes CUKES, "document.documentElement.style.removeProperty('--stop');"
  end

  def test_the_last_cuke_can_reach_the_monitors_foot
    assert_includes SHARED, ".under .terminals {\n    padding-bottom: calc(100vh - var(--stop) - 120px);"
  end

  def test_the_title_sticks_only_without_the_monitors
    assert_includes CUKES, 'const low = stopY > 0 || t.top > barB ? barB : Math.max(barB, t.bottom);'
  end

  def test_the_list_rows_slide_behind_the_monitors_under
    assert_includes SHARED,
                    ".under .list {\n    top: var(--bar-height, var(--bar-h));\n    " \
                    "margin-top: calc(-1 * var(--rest));\n    padding: var(--rest) 0 0;"
    assert_includes SHARED, ".under .list > * {\n    pointer-events: auto;\n    margin: 0;\n    padding: 4px 16px;"
    assert_includes SHARED, ".under .list > .folder + .folder {\n    margin-top: 0;"
    assert_includes CLASSIC_CSS, ".under .list > * {\n  background: var(--veil);"
    assert_includes CUKES_CSS, ".under .list > * {\n  background: var(--veil);"
  end

  def test_the_band_lets_the_rows_through
    assert_includes SHARED, ".under .band {\n    z-index: 2;\n    pointer-events: none;"
    assert_includes SHARED, ".under .verdict {\n    pointer-events: auto;"
  end

  def test_the_list_takes_its_rest_and_height_under
    assert_includes CUKES, "list.style.setProperty('--rest', rest + 'px');"
    assert_includes CUKES, 'if (was !== under) fitList();'
  end

  def test_the_mark_scrolls_the_list_from_the_monitors_foot
    assert_includes CUKES, 'const top = Math.max(l.top, stopY);'
  end

  def test_the_picks_stop_the_same_under_the_monitors
    %w[pick_test.js mark_here_test.js].each do |name|
      out, status = Open3.capture2e('node', File.join(__dir__, 'stage', name))
      assert status.success?, out
    end
  end

  %w[classic matrix vice].each do |theme|
    define_method("test_the_under_layer_and_clip_run_in_node_#{theme}") do
      out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'under_test.js'), STAGE, RUN, theme)
      assert status.success?, out
    end
  end
end
