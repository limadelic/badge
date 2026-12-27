require 'minitest/autorun'
require 'svg'

class SvgTest < Minitest::Test
  def test_aria_is_the_label_and_message_unescaped
    svg = '<svg role="img" aria-label="a b: 5% &amp; &lt;6"><title>a b: 5% &amp; &lt;6</title></svg>'
    assert_equal 'a b: 5% & <6', Svg.aria(svg)
  end

  def test_aria_is_empty_without_one
    assert_equal '', Svg.aria('<svg>3/3</svg>')
  end
end
