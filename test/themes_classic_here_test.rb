require 'minitest/autorun'
require_relative 'contrast_helper'

class ThemesClassicHereTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  CLASSIC = File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8')
  MATRIX = File.read(File.join(STAGE, 'matrix', 'cukes.css'), encoding: 'UTF-8')
  BRIGHTEST = [255, 194, 75].freeze
  HERE = [138, 77, 255, 0.16].freeze
  COUNT = '#9DFFC0'.freeze

  def var(css, name) = css[/^\s*#{name}: ([^;]+);/, 1]

  def rgba(text) = text.scan(/[\d.]+/).map(&:to_f)

  SEE = File.read(File.join(STAGE, 'shared', 'calm.css'), encoding: 'UTF-8')[/--see: (.*?);/, 1]

  def veils = CLASSIC.scan(/--veil: (rgba\([^;]*\));/).flatten.map { |veil| rgba(veil.sub('var(--see)', SEE)) }

  def ground(veil) = veil[0, 3].zip(BRIGHTEST).map { |c, b| (veil[3] * c) + ((1 - veil[3]) * b) }

  def row(veil) = HERE[0, 3].zip(ground(veil)).map { |c, b| (HERE[3] * c) + ((1 - HERE[3]) * b) }

  def contrast(hex, veil) = Contrast.ratio(Contrast.rgb(hex), row(veil))

  def test_classic_here_row_ground_is_ordered
    assert_equal 'rgba(138, 77, 255, .16)', var(CLASSIC, '--here')
  end

  def test_matrix_here_row_ground_is_unchanged
    assert_equal 'rgba(0, 255, 65, 0.12)', var(MATRIX, '--here')
  end

  def test_matrix_here_name_is_bright
    assert_equal 'var(--bright)', var(MATRIX, '--here-name')
  end

  def test_here_name_rule_uses_variable
    assert_match(/\.item\.here \.name,\s*\.head\.here \.name \{\s*color: var\(--here-name\);/, MATRIX)
  end

  def test_name_on_row_is_4_5_to_1_with_desktop_veil
    assert_operator contrast(var(CLASSIC, '--here-name'), veils[0]), :>=, 4.5
  end

  def test_name_on_row_is_4_5_to_1_with_phone_veil
    assert_operator contrast(var(CLASSIC, '--here-name'), veils[1]), :>=, 4.5
  end

  def test_count_on_row_is_4_5_to_1_with_desktop_veil
    assert_operator contrast(COUNT, veils[0]), :>=, 4.5
  end

  def test_count_on_row_is_4_5_to_1_with_phone_veil
    assert_operator contrast(COUNT, veils[1]), :>=, 4.5
  end

  def test_sign_on_row_is_4_5_to_1_with_desktop_veil
    assert_operator contrast(var(CLASSIC, '--small'), veils[0]), :>=, 4.5
  end

  def test_sign_on_row_is_4_5_to_1_with_phone_veil
    assert_operator contrast(var(CLASSIC, '--small'), veils[1]), :>=, 4.5
  end
end
