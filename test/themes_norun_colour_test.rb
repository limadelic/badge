require 'minitest/autorun'
require_relative 'contrast_helper'

class ThemesNorunColourTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  THEMES = {
    'matrix' => File.join(STAGE, 'matrix', 'cukes.css'),
    'classic' => File.join(STAGE, 'classic', 'classic.css'),
    'vice' => File.join(STAGE, 'vice', 'vice.css')
  }.freeze

  def css(file) = File.read(file, encoding: 'UTF-8')

  def vars(file) = css(file).scan(/^\s*(--[\w-]+): (.+?);$/).to_h

  def resolved(file, name) = Contrast.resolve(vars(file).fetch(name), vars(file))

  def rgb(hex) = hex.delete('#').scan(/\h\h/).map { |c| c.to_i(16) }

  def test_no_run_rule_is_shared_by_both_themes
    assert_match(/\.norun \.verdict strong,\s*\.result\.norun \{\s*color: var\(--norun\)/, css(THEMES['matrix']))
  end

  THEMES.each do |theme, file|
    define_method("test_#{theme}_no_run_is_not_green") do
      r, g, b = rgb(resolved(file, '--norun'))
      assert_operator g, :<=, [r, b].max + 16
    end

    define_method("test_#{theme}_no_run_contrast_with_ground") do
      assert_operator contrast(resolved(file, '--norun'), resolved(file, '--ground')), :>=, 4.5
    end
  end

  def linear(channel) = channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055)**2.4

  def luminance(hex)
    weights = [0.2126, 0.7152, 0.0722]
    rgb(hex).map { |c| linear(c / 255.0) }.zip(weights).sum { |c, w| c * w }
  end

  def contrast(hex, ground)
    light, dark = [luminance(hex), luminance(ground)].sort.reverse
    (light + 0.05) / (dark + 0.05)
  end
end
