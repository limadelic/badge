require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashMatrix1280RedTest < Minitest::Test
  def test_wide_red
    out, ok = ThemesFlash.script('matrix', 'W' => '1280', 'COLOUR' => 'red')
    assert ok, "matrix 1280 red: #{out}"
  end
end
