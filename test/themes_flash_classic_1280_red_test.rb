require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashClassic1280RedTest < Minitest::Test
  def test_wide_red
    out, ok = ThemesFlash.script('classic', 'W' => '1280', 'COLOUR' => 'red')
    assert ok, "classic 1280 red: #{out}"
  end
end
