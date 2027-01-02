require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesBarLookTest < Minitest::Test
  THEMES = %w[matrix classic vice].freeze
  WIDTHS = [1288, 900, 390].freeze
  PROPS = %w[height min-height max-height min-width max-width padding margin gap border
             font-family font-size font-weight line-height letter-spacing display order position].freeze

  def parts(pressed)
    attrs = pressed ? { 'aria-pressed' => 'true' } : {}
    bar = Cascade.node('header', %w[bar])
    lead = Cascade.node('div', %w[lead], parent: bar)
    nav = Cascade.node('nav', %w[switch], parent: bar)
    { 'bar' => bar, 'lead' => lead, 'switch' => nav }.merge(controls(attrs, bar, lead, nav))
  end

  def controls(attrs, bar, lead, nav)
    {
      'search' => Cascade.node('input', [], attrs: { 'type' => 'search' }.merge(attrs), parent: lead),
      'project' => Cascade.node('span', %w[project], parent: lead),
      'theme' => Cascade.node('button', [], attrs: { 'data-theme' => 'matrix' }.merge(attrs), parent: nav),
      'result' => Cascade.node('span', %w[result], parent: bar),
      'features' => Cascade.node('button', %w[features], attrs: attrs, parent: bar),
      'next' => Cascade.node('button', %w[next], attrs: attrs, parent: bar)
    }
  end

  def sizes(theme, width, pressed)
    parts(pressed).transform_values do |element|
      PROPS.to_h { |prop| [prop, Cascade.winner(prop, element, theme: theme, width: width)] }
    end
  end

  def colour(theme, name)
    File.read(File.join(Cascade::STAGE, theme, 'bar.css'), encoding: 'UTF-8')[/--#{name}: ([^;]+);/, 1]
  end

  def test_the_bar_has_one_set_of_sizes_in_every_look
    WIDTHS.each do |width|
      [false, true].each do |pressed|
        expected = sizes('matrix', width, pressed)
        %w[classic vice].each do |theme|
          assert_equal expected, sizes(theme, width, pressed), "#{theme} at #{width}px, pressed #{pressed}"
        end
      end
    end
  end

  def test_the_bar_colour_differs_in_each_look
    grounds = THEMES.map { |theme| colour(theme, 'bar-ground') }
    assert_equal THEMES.size, grounds.uniq.size, grounds.inspect
  end

  def count_sizes(theme, width, classes)
    bar = Cascade.node('header', %w[bar])
    count = Cascade.node('span', classes, parent: bar)
    PROPS.to_h { |prop| [prop, Cascade.winner(prop, count, theme: theme, width: width)] }
  end

  def test_the_count_keeps_its_place_when_it_comes_or_goes
    [390, 900].each do |width|
      THEMES.each do |theme|
        rest = count_sizes(theme, width, %w[result])
        assert_equal rest, count_sizes(theme, width, %w[result scrolled]), "#{theme} at #{width}px"
      end
    end
  end

  def test_the_count_and_next_boxes_are_equal_in_every_look
    WIDTHS.each do |width|
      bar = Cascade.node('header', %w[bar])
      %w[result next].each do |name|
        element = Cascade.node(name == 'next' ? 'button' : 'span', [name], parent: bar)
        boxes = THEMES.map do |theme|
          PROPS.to_h { |prop| [prop, Cascade.winner(prop, element, theme: theme, width: width)] }
        end
        assert_equal 1, boxes.uniq.size, "#{name} at #{width}px"
      end
    end
  end

  def test_the_colour_files_hold_only_custom_properties
    THEMES.each do |theme|
      css = File.read(File.join(Cascade::STAGE, theme, 'bar.css'), encoding: 'UTF-8')
      assert_match(/\A:root \{\n(  --[\w-]+: [^;\n]+;\n)+\}\n\z/, css, theme)
    end
  end
end
