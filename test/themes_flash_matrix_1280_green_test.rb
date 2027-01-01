require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashMatrix1280GreenTest < Minitest::Test
  def test_wide_green
    out, ok = ThemesFlash.script('matrix', 'W' => '1280', 'COLOUR' => 'green')
    assert ok, "matrix 1280 green: #{out}"
  end
end
