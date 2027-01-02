require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesSignTest < Minitest::Test
  MEDIA = /@media([^{]*)\{((?:[^{}]|\{[^{}]*\})*)\}/m
  SIGN = Cascade.node('div', %w[screen calm], parent: Cascade.node('div', %w[monitors]))
  WIDE = { 'flex-shrink' => '0', 'font-size' => '13px', 'white-space' => 'nowrap' }.freeze
  NARROW = WIDE.merge('flex' => 'none', 'min-width' => 'auto').freeze
  SMALL = NARROW.merge('font-size' => '12px').freeze

  def test_the_sign_keeps_its_size_and_nowrap_in_every_look
    %w[matrix classic vice].each do |theme|
      [1288, 900, 390, 360].each do |width|
        expected(width).each do |prop, value|
          assert_equal value, winner(theme, width, prop), "#{theme} #{width} #{prop}"
        end
      end
    end
  end

  private

  def expected(width)
    return WIDE if width > 1199
    return NARROW if width > 379

    SMALL
  end

  def winner(theme, width, prop)
    hits = rules(theme, width).each_with_index.filter_map do |(sel, props), order|
      value = Cascade.declared(prop, props)
      [Cascade.specificity(sel), order, value] if value && Cascade.matches?(sel, SIGN)
    end
    hits.max_by { |spec, order, _| [spec, order] }&.last
  end

  def rules(theme, width)
    sheets(theme).flat_map { |css| active(css, width) }
  end

  def sheets(theme)
    Cascade::ROWS.select { |row| [nil, 'cukes'].include?(row['kind']) && row['themes'].include?(theme) }
                 .map { |row| File.read(File.join(Cascade::STAGE, row['file']), encoding: 'UTF-8') }
  end

  def active(css, width)
    css.gsub(MEDIA) { active?(Regexp.last_match(1), width) ? Regexp.last_match(2) : '' }
       .scan(Cascade::RULE).flat_map { |prelude, body| entries(prelude, body) }
  end

  def entries(prelude, body)
    props = body.scan(/([\w-]+)\s*:\s*([^;]+);/).map { |name, value| [name, value.strip] }
    prelude.scan(/(?:[^,(]|\([^)]*\))+/).map(&:strip).reject(&:empty?).map { |sel| [sel, props] }
  end

  def active?(condition, width)
    condition.scan(/\((min|max)-width:\s*(\d+)px\)/).all? do |kind, px|
      kind == 'min' ? width >= px.to_i : width <= px.to_i
    end
  end
end
