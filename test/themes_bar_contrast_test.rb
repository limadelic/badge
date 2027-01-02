require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesBarContrastTest < Minitest::Test
  THEMES = %w[matrix classic vice].freeze
  PAIRS = [%w[bar-ink bar-ground], %w[bar-name bar-ground], %w[bar-press-ink bar-press],
           %w[bar-pass-ink bar-pass], %w[bar-fail-ink bar-fail]].freeze

  def token(theme, name)
    files = Dir[File.join(Cascade::STAGE, theme, '*.css')].sort_by { |file| File.basename(file) == 'bar.css' ? 0 : 1 }
    files.filter_map { |file| File.read(file, encoding: 'UTF-8')[/--#{name}: ([^;]+);/, 1] }.first
  end

  def live(theme, value)
    name = value[/\Avar\(--([\w-]+)\)\z/, 1]
    name ? live(theme, token(theme, name)) : value
  end

  def luminance(hex)
    channels = hex.delete('#').scan(/../).map { |pair| pair.to_i(16) / 255.0 }
    linear = channels.map { |c| c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055)**2.4 }
    [0.2126, 0.7152, 0.0722].zip(linear).sum { |weight, c| weight * c }
  end

  def contrast(theme, text, ground)
    a, b = [text, ground].map { |name| luminance(live(theme, token(theme, name))) }
    ([a, b].max + 0.05) / ([a, b].min + 0.05)
  end

  def test_each_bar_text_has_contrast_4_5_or_more_on_its_ground
    THEMES.each do |theme|
      PAIRS.each do |text, ground|
        assert_operator contrast(theme, text, ground), :>=, 4.5, "#{theme} #{text} on #{ground}"
      end
    end
  end
end
