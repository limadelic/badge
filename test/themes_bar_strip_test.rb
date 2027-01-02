require 'minitest/autorun'
require_relative 'cascade_helper'

class ThemesBarStripTest < Minitest::Test
  THEMES = %w[matrix classic vice].freeze

  def strip_winners(theme, width)
    rules = Cascade::ENTRIES[[theme, width]].filter_map { |sel, props| props if sel == '.bar::after' }.flatten(1)
    names = rules.map(&:first).uniq - ['background']
    names.to_h { |name| [name, Cascade.declared(name, rules)] }
  end

  def test_the_bar_strip_has_the_same_size_in_every_look
    [1288, 900, 390].each do |width|
      winners = THEMES.map { |theme| strip_winners(theme, width) }
      assert_equal 1, winners.uniq.size, winners.inspect
    end
  end

  def test_the_bar_strip_is_only_a_colour_in_each_look
    THEMES.each do |theme|
      Dir.glob(File.join(Cascade::STAGE, theme, '*.css')).each do |file|
        next if file.end_with?('matrix/cukes.css')

        File.read(file, encoding: 'UTF-8').scan(/\.bar::after \{([^}]*)\}/).each do |(body)|
          assert_match(/\A\s*background: [^;]+;\s*\z/, body, file)
        end
      end
    end
  end

  def test_the_colour_files_use_no_page_variable
    THEMES.each do |theme|
      css = File.read(File.join(Cascade::STAGE, theme, 'bar.css'), encoding: 'UTF-8')
      assert_empty css.scan(/var\(--(?!bar-)[\w-]+\)/), theme
    end
  end
end
