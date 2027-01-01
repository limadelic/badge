require 'minitest/autorun'
require_relative '../lib/themes/page'

class ThemesBarTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  THEME_TEXT = { 'matrix' => 49, 'classic' => 57, 'vice' => 33 }.freeze
  MOTION_TEXT = 49
  RESULT_TEXT = 63
  FEATURES_TEXT = 63
  TEXT_PX = 13
  PHONE_MAX = 1199

  def calm
    File.read(File.join(SHARED, 'calm.css'), encoding: 'UTF-8')
  end

  def phone
    calm[/@media \(max-width: #{PHONE_MAX}px\) \{(.*?)\n\}\n/m, 1]
  end

  def small
    calm[/@media \(max-width: 379px\) \{(.*?)\n\}\n/m, 1]
  end

  def test_bar_buttons_take_the_page_font_at_every_width
    rule = calm[/^\.bar button,\n\.bar input,\n\.bar \.calm summary \{(.*?)\n\}/m, 1]
    assert_includes rule, 'font-family: inherit'
  end

  def test_letters_show_only_in_matrix
    assert_includes calm, "html[data-theme]:not([data-theme=\"matrix\"]) .calm .panel > label {\n  display: none;\n}"
  end

  def test_bar_is_one_row_of_56px_with_4px_gaps
    assert_includes phone, '--bar-h: 56px'
    assert_includes phone, "gap: 4px;\n    padding: 0 4px;"
  end

  def test_bar_items_never_shrink_below_their_text
    block = phone[/^  \.switch,\n  \.calm,\n.*?\n  \}/m]
    assert_includes block, "  .switch > button {\n"
    assert_includes block, "  .next,\n"
    assert_includes block, 'flex: none;'
    assert_includes block, 'min-width: auto;'
    refute_match(/min-width: 0/, phone)
  end

  def test_controls_are_44px_high_and_taps_at_least_24px_wide
    assert_includes phone, "    height: 44px;\n    padding: 4px 2px;"
    assert_includes phone, "  .next {\n    font-size: 0;\n    min-width: 24px;\n  }"
  end

  def test_next_is_an_arrow_and_keeps_its_word_for_screen_readers
    assert_includes phone, "  .next::after {\n    content: \"→\";\n    content: \"→\" / \"\";"
  end

  def test_count_is_a_mark_with_its_number
    assert_includes phone, '    content: "✓" attr(data-count);'
    assert_includes phone, "  .result.red::after {\n    content: \"✗\" attr(data-count);"
  end

  def test_count_space_is_reserved_before_it_comes_in
    assert_includes phone, "  .result {\n    display: block;\n    visibility: hidden;\n    font-size: 0;"
    assert_includes phone, "  .result.scrolled {\n    visibility: visible;"
    refute_includes phone, 'display: none'
  end

  def test_bar_font_shrinks_on_a_small_phone
    assert_includes phone, "  .features {\n    font-size: 13px;"
    assert_includes small, '  .result::after,'
    assert_includes small, 'font-size: 12px;'
  end

  def test_no_overflow_hidden_hides_the_fault
    refute_match(/overflow: hidden/, phone)
  end

  def num(text, pattern) = text[pattern, 1].to_i
  def font(width) = width < 380 ? num(small, /font-size: (\d+)px/) : num(phone, /\.features \{\n\s*font-size: (\d+)px/)
  def scale(measured, width) = measured * font(width) / TEXT_PX.to_f
  def narrow = calm[/@media \(max-width: 599px\) \{(.*?)\n\}\n/m, 1]
  def bar = narrow[/  \.bar \{(.*?)\n  \}/m, 1]
  def gap = num(bar, /gap: (\d+)px/)
  def pad = num(bar, /padding: 0 (\d+)px/)
  def switch_gap = num(narrow[/  \.switch \{(.*?)\n  \}/m, 1], /gap: (\d+)px/)
  def btn_pad = num(narrow[/  \.switch > button \{(.*?)\n  \}/m, 1], /padding: \d+px (\d+)px/)
  def summary_pad = num(narrow[/\.bar \.calm summary \{(.*?)\n  \}/m, 1], /padding: 0 (\d+)px/)
  def feat_pad = num(narrow[/  \.features \{(.*?)\n  \}/m, 1], /padding: \d+px (\d+)px/)
  def next_min = num(phone, /  \.next \{\n    font-size: 0;\n    min-width: (\d+)px/)
  def theme_w(width) = Page::CUKE_THEMES.sum { |w| scale(THEME_TEXT[w], width) + (2 * btn_pad) }
  def buttons(width) = theme_w(width) + ((Page::CUKE_THEMES.size - 1) * switch_gap)
  def motion_w(width) = scale(MOTION_TEXT, width) + (2 * summary_pad)
  def result_w(width) = scale(RESULT_TEXT, width)
  def features_w(width) = scale(FEATURES_TEXT, width) + (2 * feat_pad)

  def parts(width, motion)
    [buttons(width), *(motion ? [motion_w(width)] : []), result_w(width),
     features_w(width), next_min]
  end

  def used(width, motion: true)
    items = parts(width, motion)
    items.sum + ((items.size - 1) * gap) + (2 * pad)
  end

  def room(width, motion: true) = width - used(width, motion: motion)

  def test_bar_keeps_room_on_a_phone
    assert_operator room(390), :>=, 8
    assert_operator room(390, motion: false), :>=, 8
    assert_operator pad, :>=, 8
  end

  def test_bar_keeps_room_on_a_narrow_phone
    assert_operator room(380), :>=, 0
  end

  def test_bar_keeps_room_on_a_tiny_phone
    assert_operator room(360), :>=, 0
  end

  def vice_room(width, motion: false) = room(width, motion: motion) - (2 * ((3 * (6 - btn_pad)) + (6 - feat_pad)))

  def test_vice_bar_keeps_room_in_each_button_at_phone_and_tiny_width
    assert_operator [vice_room(390), vice_room(360)].min, :>=, 0
  end
end
