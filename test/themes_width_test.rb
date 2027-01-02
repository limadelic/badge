require 'minitest/autorun'

class ThemesWidthTest < Minitest::Test
  CSS = File.read(File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared', 'calm.css'), encoding: 'UTF-8')
  PHONE = CSS[/@media \(max-width: (\d+)px\) \{\n  :root/, 1].to_i
  WIDE = PHONE + 1
  PHONE_CSS = CSS[/@media \(max-width: \d+px\) \{\n  :root .*?\n\}\n/m].to_s
  SEARCH = CSS[/input\[type="search"\] \{.*?min-width: (\d+)px/m, 1].to_f
  MONO = 0.6
  BAR_FONT = 16
  FULL_BAR = 1038 + SEARCH + (2 * MONO * BAR_FONT)
  WIDTHS = [390, 600, 768, 1024, 1099, 1101, 1199, 1200, 1280].freeze

  def rule(selector)
    PHONE_CSS.scan(/\n  #{Regexp.escape(selector)} \{(.*?)\n  \}/m).flatten.last.to_s
  end

  def value(text, pattern)
    text[pattern, 1].to_f
  end

  def gap
    value(rule('.bar'), /gap: (\d+)px/)
  end

  def items(width, red)
    parts = [width <= 599 ? 0 : SEARCH, switch_part, count_part(red)]
    parts << features_part if width < 900
    parts << value(rule('.next'), /min-width: (\d+)px/) if red
    parts
  end

  def switch_part
    buttons = 16 * MONO * BAR_FONT
    pads = 3 * 2 * value(rule('.switch > button'), /padding: \d+px (\d+)px/)
    buttons + pads + (2 * value(rule('.switch'), /gap: (\d+)px/))
  end

  def count_part(red)
    (red ? 2 : 4) * MONO * value(rule('.result::after'), /font-size: (\d+)px/)
  end

  def features_part
    font = value(rule('.features'), /font-size: (\d+)px/)
    pad = value(PHONE_CSS[/\.features,\n  \.next \{(.*?)\n  \}/m, 1].to_s, /padding: \d+px (\d+)px/)
    (8 * MONO * font) + (2 * pad)
  end

  def phone_sum(width, red)
    parts = items(width, red)
    bar_pad = value(rule('.bar'), /padding: 0 (\d+)px/)
    parts.sum + (gap * (parts.size - 1)) + (2 * bar_pad)
  end

  def form(width)
    return [phone_sum(width, false), phone_sum(width, true)].max if width <= PHONE

    FULL_BAR
  end

  def test_every_width_has_a_form_that_fits
    WIDTHS.each do |width|
      assert width <= PHONE || width >= WIDE, "#{width}: no form"
      assert_operator form(width), :<=, width - 8, "#{width}: bar needs #{form(width).round}"
    end
  end

  def test_count_and_arrow_keep_a_gap_in_the_mid_band
    bar = File.read(File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared', 'bar.css'), encoding: 'UTF-8')
    mid = bar[/@media \(min-width: 900px\) and \(max-width: 1199px\) \{\n(.*?)\n\}\n/m, 1].to_s
    count = CSS[/@media \(min-width: 900px\) and \(max-width: 1199px\) \{\n(.*?)\n\}\n/m, 1].to_s
    bar_gap = value(mid[/\.bar \{(.*?)\}/m, 1].to_s, /gap: (\d+)px/)
    count_margin = value(count[/\.result \{(.*?)\}/m, 1].to_s, /margin-right: (\d+)px/)
    assert_equal 8, bar_gap + count_margin
  end

  def test_count_is_seen_from_the_top_from_600_up
    override = CSS[/@media \(min-width: 600px\) \{\n  \.result \{\n    visibility: visible;\n  \}\n\}/]
    refute_nil override
    assert_operator CSS.index(override), :>, CSS.index('@media (max-width: 1199px)')
  end
end
