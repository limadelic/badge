require 'minitest/autorun'
require_relative 'css_motion'
require_relative 'css_flashes'

class CssFlashesTest < Minitest::Test
  FADE = '@keyframes fade { from { opacity: 1 } to { opacity: 0 } }'.freeze
  RISE = '@keyframes fade { from { opacity: 0 } to { opacity: 1 } }'.freeze
  PULSE = '@keyframes pulse { 0% { opacity: 1 } 50% { opacity: 0 } 100% { opacity: 1 } }'.freeze
  BLINK = '@keyframes blink{0%{opacity:1}50%{opacity:0}100%{opacity:1}}'.freeze
  BURST = '@keyframes burst { 0% { opacity: 1 } 2% { opacity: 0 } 4% { opacity: 1 } 6% { opacity: 0 } ' \
          '8% { opacity: 1 } 10% { opacity: 0 } 12% { opacity: 1 } 14% { opacity: 0 } }'.freeze

  def rows_of(css)
    CssMotion.new(css).rows
  end

  def flashes_of(css)
    rows_of(css).first.flashes
  end

  def test_linear_fade_flashes_ten
    assert_equal 10.0, flashes_of("body { animation: fade 0.1s linear infinite; } #{FADE}")
  end

  def test_alternate_fade_flashes_five
    assert_equal 5.0, flashes_of("body { animation: fade 0.1s linear alternate infinite; } #{FADE}")
  end

  def test_steps_hold_flashes_ten
    assert_equal 10.0, flashes_of("body { animation: pulse 0.1s steps(1, end) infinite; } #{PULSE}")
  end

  def test_fade_with_jump_back_flashes_five
    assert_equal 5.0, flashes_of("body { animation: fade 0.2s linear infinite; } #{RISE}")
  end

  def test_burst_infinite_flashes_four
    assert_equal 4.0, flashes_of("body { animation: burst 4s linear infinite; } #{BURST}")
  end

  def test_burst_once_flashes_four
    assert_equal 4.0, flashes_of("body { animation: burst 4s linear; } #{BURST}")
  end

  def test_two_animations_on_one_element_flash_five_together
    css = "body { animation: pulse 0.4s linear infinite, pulse 0.45s linear infinite; } #{PULSE}"
    assert_equal 5.0, flashes_of(css)
  end

  def test_one_animation_alone_flashes_two_and_a_half
    assert_equal 2.5, flashes_of("body { animation: pulse 0.4s linear infinite; } #{PULSE}")
  end

  def test_webkit_animation_flashes_ten
    assert_equal 10.0, flashes_of("body { -webkit-animation: fade 0.1s linear infinite; } #{FADE}")
  end

  def test_variable_duration_cannot_judge
    assert_equal 'cannot judge', rows_of("body { animation: fade var(--x) linear infinite; } #{FADE}").first.error
  end

  def test_unknown_keyframes_cannot_judge
    assert_equal 'cannot judge', rows_of('body { animation: missing 0.1s linear infinite; }').first.error
  end

  def test_three_flashes_in_one_second_is_no_problem
    flashes = flashes_of("body{animation:blink .334s steps(1, end) infinite}#{BLINK}")
    assert_equal 3.0, flashes
    refute CssFlashes.over_limit?(flashes)
  end
end
