require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesBarSixTest < Minitest::Test
  LOOKS = %w[matrix classic vice].freeze
  WIDTHS = [1288, 390].freeze
  EXPECT = {
    'matrix' => { ground: '#0F7A38', ink: '#E6FFEC', name: '#E6FFEC', press: '#00FF41',
                  pass: '#050805', pass_ink: '#00FF41', fail: '#050805', fail_ink: '#FF4D4D' },
    'classic' => { ground: '#2B3566', ink: '#FFF1D6', name: '#FFC24B', press: '#FF5FA8',
                   pass: '#0B0710', pass_ink: '#7DF0A8', fail: '#0B0710', fail_ink: '#FF6B5E' },
    'vice' => { ground: '#FF9EC8', ink: '#2A0F4D', name: '#2A0F4D', press: '#2A0F4D',
                pass: '#2A0F4D', pass_ink: '#5FF2E6', fail: '#D3173C', fail_ink: '#FFF3E0' }
  }.freeze
  WAYS = {
    ground: ['background', :bar], ink: ['color', :bar], name: ['color', :name],
    press: ['background', :press], pass: ['background', :count], pass_ink: ['color', :count],
    fail: ['background', :fail], fail_ink: ['color', :fail]
  }.freeze

  def test_each_old_page_with_each_new_bar_shows_the_new_look
    WIDTHS.each do |width|
      LOOKS.permutation(2) do |old, new|
        assert_equal EXPECT[new], shown(page(old, new, width)), "#{old} page, #{new} bar, #{width}px"
      end
    end
  end

  def shown(entries)
    el = elements
    WAYS.to_h { |way, (prop, part)| [way, value(entries, prop, el[part])] }
  end

  def value(entries, prop, element)
    resolve(winner(entries, prop, element), entries)
  end

  def elements
    bar = Cascade.node('header', %w[bar])
    lead = Cascade.node('div', %w[lead], parent: bar)
    nav = Cascade.node('nav', %w[switch], parent: bar)
    {
      bar: bar,
      name: Cascade.node('span', %w[project], parent: lead),
      press: Cascade.node('button', [], attrs: { 'aria-pressed' => 'true' }, parent: nav),
      count: Cascade.node('span', %w[result], parent: bar),
      fail: Cascade.node('span', %w[result red], parent: bar)
    }
  end

  def page(old, new, width)
    rows = Cascade::ROWS.select { |row| [nil, 'cukes'].include?(row['kind']) && row['themes'].include?(old) }
    rows.flat_map { |row| sheet(row['file'] == "#{old}/bar.css" ? "#{new}/bar.css" : row['file'], width) }
  end

  def sheet(file, width)
    text = File.read(File.join(Cascade::STAGE, file), encoding: 'UTF-8')
    Cascade.unwrap(text, width).scan(Cascade::RULE).flat_map do |prelude, body|
      props = body.scan(/([\w-]+)\s*:\s*([^;]+);/).map { |name, v| [name, v.strip] }
      prelude.scan(/(?:[^,(]|\([^)]*\))+/).map(&:strip).reject(&:empty?).map { |sel| [sel, props] }
    end
  end

  def winner(entries, prop, element)
    hits = entries.each_with_index.filter_map do |(sel, props), order|
      found = Cascade.declared(prop, props)
      [Cascade.specificity(sel), order, found] if found && Cascade.matches?(sel, element)
    end
    hits.max_by { |spec, order, _| [spec, order] }&.last
  end

  def resolve(found, entries)
    roots = entries.filter_map { |sel, props| props if sel == ':root' }.flatten(1)
    found.match?(/\Avar\(--/) ? resolve(Cascade.declared(found[/--[\w-]+/], roots), entries) : found
  end
end
