require 'minitest/autorun'
require 'badge_rule'

class BadgeLookTest < Minitest::Test
  FIXTURES = File.join(__dir__, 'fixtures', 'badge')
  BOX = /<rect (?:x="(\d+)" )?width="(\d+)" height="(\d+)" fill="(#[0-9a-fA-F]+)"/

  def svg(name)
    File.read(File.join(FIXTURES, name))
  end

  def boxes(text)
    text.scan(BOX).map { |x, w, _, fill| { x: x.to_i, w: w.to_i, fill: fill } }
  end

  def spans(text)
    boxes(text).map { |box| [box[:x] * 10, (box[:x] + box[:w]) * 10] }
  end

  def value_texts(text)
    text.scan(/<text x="(\d+)" y="140" textLength="(\d+)"/).map { |x, len| [x.to_i, len.to_i] }
  end

  def inside?(spans, at, len)
    left, right = spans.find { |from, to| from < at && at < to }
    return false unless left

    (left <= (at - (len / 2))) && ((at + (len / 2)) <= right)
  end

  def test_sample_follows_the_rule
    assert_nil BadgeRule.fault(svg('main-specs.svg'))
  end

  def test_label_is_grey_on_the_left_and_value_is_colored_on_the_right
    label, value = boxes(svg('main-specs.svg'))
    assert_equal ['#555', 0], [label[:fill], label[:x]]
    assert_equal [label[:w], '#4b0'], [value[:x], value[:fill]]
  end

  def test_no_matrix_background_or_monospace
    text = svg('main-specs.svg')
    refute_includes text, '#050805'
    refute_match(/monospace/i, text)
  end

  def test_long_value_is_inside_its_box
    text = svg('specs-7377.svg')
    value_texts(text).each { |x, len| assert inside?(spans(text), x, len), "#{x} #{len} outside #{spans(text)}" }
  end

  def test_red_value_is_the_old_red
    assert_equal '#dd4343', boxes(svg('specs-failed.svg')).last[:fill]
  end
end
