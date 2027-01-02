require 'minitest/autorun'
require 'digest'
require 'json'
require_relative 'contrast_helper'

class ThemesSeeTest < Minitest::Test
  STAGE = File.expand_path('../lib/themes/stage', __dir__)
  CALM = File.join(STAGE, 'shared', 'calm.css')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json'), encoding: 'UTF-8'))
  CLASSIC = File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8')
  MATRIX = File.read(File.join(STAGE, 'matrix', 'cukes.css'), encoding: 'UTF-8')
  MATRIX_VARS = Contrast.vars(MATRIX, File.read(CALM, encoding: 'UTF-8'))
  VEIL_GROUND = Contrast.blend('#050805', 0.8, '#CEDED5')
  CHIP_INK = %w[--ground --x-ink].freeze
  VICE = File.read(File.join(STAGE, 'vice', 'vice.css'), encoding: 'UTF-8')
  LOOK = File.read(File.join(STAGE, 'vice', 'look.css'), encoding: 'UTF-8')
  CLASSIC_OLD_SUM = 'ac7742d8710d5e84573e28f66cc309e8a3f30afe08f95cc78f5867419c2ca6c2'.freeze

  def files = Dir.glob(File.join(STAGE, '**', '*.css'))

  def background(css, selector)
    css.scan(/([^{}]+)\{([^{}]*)\}/).filter_map do |sel, body|
      body[/background: ([^;]+);/, 1] if sel.split(',').map(&:strip).include?(selector)
    end.first
  end

  def test_see_is_defined_once_in_calm
    defined = files.select { |file| File.read(file, encoding: 'UTF-8').include?('--see:') }
    assert_equal [CALM], defined
    assert_includes File.read(CALM, encoding: 'UTF-8'), '--see: .80;'
  end

  def test_calm_loads_in_all_three_themes
    row = PARTS['styles'].find { |part| part['file'] == 'shared/calm.css' }
    assert_equal %w[matrix classic vice], row['themes']
  end

  def test_classic_veil_reads_see
    assert_includes CLASSIC[/:root \{.*?\n\}/m], '--veil: rgba(11, 7, 16, var(--see));'
  end

  def test_classic_with_the_value_put_in_is_the_old_file
    plain = CLASSIC.sub('--veil: rgba(11, 7, 16, var(--see));', '--veil: rgba(11, 7, 16, .80);')
    assert_equal CLASSIC_OLD_SUM, Digest::SHA256.hexdigest(plain)
  end

  def test_matrix_veil_is_the_dark_green_veil_over_see
    assert_includes MATRIX[/:root \{.*?\n\}/m], '--veil: rgba(5, 8, 5, var(--see));'
  end

  def test_matrix_veiled_surfaces_use_the_veil
    ['.card', '.list', '.failures > .title', '.none'].each do |sel|
      assert_equal 'var(--veil)', background(MATRIX, sel), sel
    end
  end

  def test_matrix_solid_surfaces_stay_opaque
    assert_equal 'var(--card-ground)', background(MATRIX, '.rulehead.slim')
    assert_equal 'rgb(5, 8, 5)', MATRIX[/--card-ground: (.*?);/, 1]
  end

  def test_vice_veil_and_card_read_see
    assert_includes VICE[/:root \{.*?\n\}/m], '--panel: rgba(59, 23, 102, var(--see));'
    assert_includes VICE[/:root \{.*?\n\}/m], '--veil: var(--panel);'
    assert_includes VICE[/:root \{.*?\n\}/m], '--card-ground: var(--panel);'
  end

  def test_vice_veiled_surfaces_use_the_veil
    assert_equal 'var(--veil)', background(LOOK, '.list')
    assert_equal 'var(--ink)', background(LOOK, '.verdict')
    assert_equal 'var(--veil)', background(LOOK, 'main > .none')
    assert_equal 'var(--veil)', background(LOOK, 'main > .terminal.failures > .title')
    assert_equal 'var(--card-ground)', background(LOOK, '.card')
  end

  def test_vice_head_title_ground_is_the_panel
    assert_equal 'transparent', background(LOOK, '.block > .title')
    assert_equal 'var(--panel)', VICE[/--title-ground: (.*?);/, 1]
  end

  def matrix_text
    MATRIX.scan(/^\s*color: (.+);/).flatten.uniq
          .grep(/\A(#|var\()/).reject { |value| CHIP_INK.include?(value[/--[\w-]+/]) || value == 'var(--red)' }
  end

  def test_matrix_text_colours_are_4_5_on_the_veil_over_the_light_ground
    refute_empty matrix_text
    matrix_text.each do |value|
      ratio = Contrast.ratio(Contrast.rgb(Contrast.resolve(value, MATRIX_VARS)), VEIL_GROUND)
      assert_operator ratio, :>=, 4.5, value
    end
  end

  def test_matrix_red_text_is_3_9_on_the_light_ground
    ratio = Contrast.ratio(Contrast.rgb(Contrast.resolve('var(--red)', MATRIX_VARS)), VEIL_GROUND)
    assert_operator ratio, :>=, 3.9
  end
end
