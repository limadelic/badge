require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashClassic390Test < Minitest::Test
  def test_narrow
    out, ok = ThemesFlash.script('classic', 'W' => '390')
    assert ok, "classic 390: #{out}"
  end
end
