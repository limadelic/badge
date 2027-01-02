require 'minitest/autorun'
require 'open3'

class ThemesOverTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  CUKES = File.read(File.join(STAGE, 'matrix', 'cukes.js'))
  SHARED = File.read(File.join(STAGE, 'shared', 'monitors.css'))

  def test_place_marks_a_card_taller_than_the_free_part_as_over
    assert_includes CUKES, 'const gap = sec => headOf(sec) ? 32 : 16;'
    assert_includes CUKES,
                    "root.classList.toggle('over', root.classList.contains('under') && high(sec));"
    assert_includes CUKES, 'const high = sec => sec.getBoundingClientRect().bottom - (headOf(sec) || sec)' \
                           '.getBoundingClientRect().top > innerHeight - stopY - gap(sec);'
  end

  def test_the_card_is_placed_under_the_bar_while_over
    assert_includes CUKES, 'const sunk = () => stopY > 0 && !root.classList.contains(\'over\');'
    assert_includes CUKES, 'const line = () => Math.max(bar.getBoundingClientRect().bottom, sunk() ? stopY : 0);'
  end

  def test_place_keeps_the_scroll_it_landed_on
    assert_includes CUKES, "landedSec = sec;\n    landedTop = sec.getBoundingClientRect().top;"
  end

  def test_the_first_scroll_that_is_not_the_jump_ends_over
    assert_includes CUKES, "const onScroll = () => {\n    stay();"
  end

  def test_decide_ends_over_when_under_is_off
    assert_includes CUKES, "stay();\n    if (under) document.documentElement"
  end

  def test_the_jump_goes_over_the_signs_and_the_first_hand_scroll_ends_it
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'over_test.js'))
    assert status.success?, out
  end

  def test_a_hash_lands_a_card_like_a_click
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'hash_test.js'))
    assert status.success?, out
  end

  def test_over_puts_the_cards_in_front_of_the_signs
    assert_includes SHARED, ".under.over .monitors {\n  z-index: 0;\n}"
    assert_includes SHARED, ".under.over .monitors .front {\n  background: none;\n  pointer-events: none;\n}"
    assert_includes SHARED, ".under.over .band {\n  z-index: 0;\n}"
  end

  def test_over_ends_on_a_moved_card_or_a_changed_look_and_the_search_and_filter_call_it
    assert_includes CUKES, "if (!root.classList.contains('over')) return;"
    assert_includes CUKES, 'Math.abs(landedSec.getBoundingClientRect().top - landedTop) >= 1'
    assert_includes CUKES, "root.classList.remove('under');\n    root.classList.remove('over');\n  });"
    assert_includes CUKES, "placeMonitors();\n    stay();\n    if (!q && pinned)"
  end
end
