require 'minitest/autorun'
require_relative '../lib/themes/page'

class ThemesBarTest < Minitest::Test
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  THEME_TEXT = { 'matrix' => 49, 'classic' => 57, 'vice' => 33 }.freeze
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

  def bar_file
    File.read(File.join(SHARED, 'bar.css'), encoding: 'UTF-8')
  end

  def bar_phone
    bar_file[/@media \(max-width: #{PHONE_MAX}px\) \{(.*?)\n\}\n/m, 1]
  end

  def bar_small
    bar_file[/@media \(max-width: 379px\) \{(.*?)\n\}\n/m, 1]
  end

  def test_bar_buttons_take_the_page_font_at_every_width
    rule = bar_file[/^\.bar button \{(.*?)\n\}/m, 1]
    assert_includes rule, 'font-family: inherit'
  end

  def test_bar_is_one_row_of_56px_with_4px_gaps
    assert_includes phone, '--bar-h: 56px'
    assert_includes bar_phone, "gap: 4px;\n    padding: 0 4px;"
  end

  def test_bar_items_never_shrink_below_their_text
    group = "  .bar .switch,\n  .bar > .result,\n  .bar > .features,\n  .bar > .next,\n  .bar .switch > button {\n"
    assert_includes bar_phone, "#{group}    flex: none;\n    min-width: auto;\n  }"
    refute_match(/min-width: 0/, bar_phone)
  end

  def test_controls_are_44px_high_and_taps_at_least_24px_wide
    assert_includes bar_phone, "    height: 44px;\n    padding: 4px 7px;"
    assert_includes bar_phone, "  .bar > .next {\n    font-size: 0;\n    min-width: 24px;\n  }"
  end

  def test_next_is_an_arrow_and_keeps_its_word_for_screen_readers
    assert_includes bar_phone, "  .bar > .next::after {\n    content: \"→\";\n    content: \"→\" / \"\";"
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
    assert_includes bar_file, "  .bar > .features {\n    display: inline-block;\n    font-size: 13px;"
    assert_includes bar_small, '  .bar > .result::after,'
    assert_includes bar_small, 'font-size: 12px;'
  end

  def test_no_overflow_hidden_hides_the_fault
    refute_match(/overflow: hidden/, phone)
  end

  def num(text, pattern) = text[pattern, 1].to_i
  def features_font = num(bar_file, /\.bar > \.features \{\n\s*display: inline-block;\n\s*font-size: (\d+)px/)
  def font(width) = width < 380 ? num(bar_small, /font-size: (\d+)px/) : features_font
  def scale(measured, width) = measured * font(width) / TEXT_PX.to_f
  def narrow = bar_file[/@media \(max-width: 599px\) \{(.*?)\n\}\n/m, 1]
  def bar = narrow[/  \.bar \{(.*?)\n  \}/m, 1]
  def gap = num(bar, /gap: (\d+)px/)
  def pad = num(bar, /padding: 0 (\d+)px/)
  def switch_gap = num(narrow[/  \.bar \.switch \{(.*?)\n  \}/m, 1], /gap: (\d+)px/)
  def btn_pad = num(narrow[/  \.bar \.switch > button \{(.*?)\n  \}/m, 1], /padding: \d+px (\d+)px/)
  def feat_pad = num(narrow[/  \.bar > \.features \{(.*?)\n  \}/m, 1], /padding: \d+px (\d+)px/)
  def next_min = num(bar_phone, /  \.bar > \.next \{\n    font-size: 0;\n    min-width: (\d+)px/)
  def theme_w(width) = Page::CUKE_THEMES.sum { |w| scale(THEME_TEXT[w], width) + (2 * btn_pad) }
  def buttons(width) = theme_w(width) + ((Page::CUKE_THEMES.size - 1) * switch_gap)
  def result_w(width) = scale(RESULT_TEXT, width)
  def features_w(width) = scale(FEATURES_TEXT, width) + (2 * feat_pad)

  def parts(width) = [buttons(width), result_w(width), features_w(width), next_min]

  def used(width)
    items = parts(width)
    items.sum + ((items.size - 1) * gap) + (2 * pad)
  end

  def room(width) = width - used(width)

  def test_bar_keeps_room_on_a_phone
    assert_operator room(390), :>=, 8
    assert_operator pad, :>=, 8
  end

  def test_bar_keeps_room_on_a_narrow_phone
    assert_operator room(380), :>=, 0
  end

  def test_bar_keeps_room_on_a_tiny_phone
    assert_operator room(360), :>=, 0
  end

  def test_each_button_has_7px_side_padding_at_phone_and_tiny_width
    assert_equal 7, btn_pad
    assert_equal 7, feat_pad
    assert_operator [room(390), room(360)].min, :>=, 0
  end
end
