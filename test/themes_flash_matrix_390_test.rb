require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesFlashMatrix390Test < Minitest::Test
  def test_narrow
    out, ok = ThemesFlash.script('matrix', 'W' => '390')
    assert ok, "matrix 390: #{out}"
  end

  def test_flash_proof
    out, status = ThemesFlash.proof
    assert status.success?, out
  end
end
