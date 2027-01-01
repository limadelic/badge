require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashClassic1280GreenTest < Minitest::Test
  def test_wide_green
    out, ok = ThemesFlash.script('classic', 'W' => '1280', 'COLOUR' => 'green')
    assert ok, "classic 1280 green: #{out}"
  end
end
