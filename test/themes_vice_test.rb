require 'minitest/autorun'
require 'json'
require 'themes/page'
require_relative 'contrast_helper'

class ThemesViceTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  PARTS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))
  REPORT = { 'failed' => 0, 'passed' => 1 }.freeze
  GROUNDS = ['#2A0F4D', '#5D4181', '#0E1030', '#2A0F3A'].freeze
  RED_GROUND = '#7A1236'.freeze
  CHIP_RED = '#D4183C'.freeze
  BRIGHT = '#FF3EA5'.freeze
  BAR_ONLY = %w[--t3 --bar-ink --bar-name].freeze
  COLOURS = [
    '#0E1030', '#2A0F3A', '#2A0F4D', 'rgba(59, 23, 102, var(--see))', '#FF3EA5', '#FF8FD2', '#FFA6DC',
    '#2FE0D6', 'rgba(47, 224, 214, .35)', '#5FF2E6', '#FFF1E0', '#F7D9CE', '#FFC09A', '#944F8F', '#D4183C',
    '#FF4040', '#7A1236', 'rgba(255, 64, 64, .50)', 'rgba(255, 62, 165, .45)', 'rgba(255, 143, 210, .45)',
    'rgba(255, 62, 165, .28)', 'transparent'
  ].freeze

  def page(themes = Page::CUKE_THEMES) = Page.cukes(REPORT, themes)

  def vice_css = File.read(File.join(STAGE, 'vice', 'vice.css'), encoding: 'UTF-8')

  def calm_css = File.read(File.join(STAGE, 'shared', 'calm.css'), encoding: 'UTF-8')

  def bar_css = File.read(File.join(STAGE, 'vice', 'bar.css'), encoding: 'UTF-8')

  def vars = Contrast.vars(vice_css, calm_css, bar_css)

  def resolved(name) = Contrast.resolve(vars[name], vars)

  def parts = PARTS.values_at('scripts', 'styles').flatten

  def cuke_parts = parts.select { |row| [nil, 'cukes'].include?(row['kind']) }

  def text_vars
    names = Dir[File.join(STAGE, '{classic,matrix,shared}', '*.css')].flat_map do |file|
      File.read(file, encoding: 'UTF-8').scan(/^\s*color: var\((--[\w-]+)\)/).flatten
    end
    names.uniq.select { |name| vars.key?(name) } - %w[--ground --x-ink] - BAR_ONLY
  end

  def contrast(text, ground) = Contrast.ratio(Contrast.rgb(text), Contrast.rgb(ground))

  def test_vice_is_a_button_after_classic
    assert page.include?('<button type="button" data-theme="vice" aria-pressed="false">vice</button>')
    assert_operator page.index('data-theme="vice" aria'), :>, page.index('data-theme="classic" aria')
  end

  def test_default_stays_matrix
    assert page.include?('data-first="matrix"')
  end

  def test_matrix_and_classic_page_has_no_vice
    refute page(%w[matrix classic]).include?('data-theme="vice"')
  end

  def test_vice_takes_the_cukes_parts_classic_shares_with_matrix
    shared = cuke_parts.select { |row| row['themes'].include?('matrix') && row['themes'].include?('classic') }
    assert_operator shared.size, :>=, 10
    shared.each { |row| assert_includes row['themes'], 'vice', row['file'] }
  end

  def test_no_part_of_matrix_alone_or_classic_alone_is_on_in_vice
    alone = parts.select { |row| [%w[matrix], %w[classic]].include?(row['themes']) }
    refute_empty alone
    alone.each { |row| refute_includes row['themes'], 'vice', row['file'] }
  end

  def test_vice_page_has_one_picture_and_no_rain
    only = page(%w[vice])
    assert_equal 1, only.scan('data:image/webp').size
    %w[rain.js storm.js].each { |file| refute only.include?(File.read(File.join(STAGE, 'matrix', file))), file }
  end

  def test_vice_sets_every_root_variable_of_classic_but_shade_and_picture
    classic = Contrast.root(File.read(File.join(STAGE, 'classic', 'classic.css'), encoding: 'UTF-8'))
    assert_empty classic.keys - %w[--shade --picture] - vars.keys
  end

  def test_vice_colours_are_in_the_table
    assert_empty vice_css.scan(/#\h{6}\b|rgba\((?:[^()]|\([^()]*\))*\)|transparent/) - COLOURS
  end

  def test_the_four_tiers_are_all_different
    tiers = %w[--t1 --t2 --t3 --t4].map { |name| resolved(name) }
    assert_equal 4, tiers.uniq.size
  end

  def test_each_text_variable_is_4_5_on_the_dark_grounds
    refute_empty text_vars
    text_vars.each do |name|
      GROUNDS.each { |ground| assert_operator contrast(resolved(name), ground), :>=, 4.5, "#{name} on #{ground}" }
    end
  end

  def test_the_bar_text_is_4_5_on_the_bar_ground
    %w[--bar-ink --bar-name].each do |name|
      assert_operator contrast(resolved(name), resolved('--bar-ground')), :>=, 4.5, name
    end
  end

  def test_red_text_is_4_5_on_the_red_ground_and_the_chip
    %w[--red --error --x-got --nothing-ink].each do |name|
      [RED_GROUND, CHIP_RED].each do |ground|
        assert_operator contrast(resolved(name), ground), :>=, 4.5, "#{name} on #{ground}"
      end
    end
  end

  def test_the_sign_words_are_4_5_on_the_sign_ground
    wall = File.read(File.join(STAGE, 'vice', 'wall.css'), encoding: 'UTF-8')
    %w[#FFF4E6 #8DE8F0 #FF8A8A].each do |hex|
      assert_includes wall, hex
      assert_operator contrast(hex, '#1C3350'), :>=, 4.5, hex
    end
  end

  def test_pink_is_never_a_result_cell
    assert_equal '#FFC09A', resolved('--t4')
  end

  def test_ink_is_4_5_on_bright_pink
    %w[--x-ink --ground].each { |name| assert_operator contrast(resolved(name), BRIGHT), :>=, 4.5, name }
  end

  def test_specs_page_does_not_offer_vice
    refute Page.build(REPORT, 'specs').include?('data-theme="vice"')
  end
end
