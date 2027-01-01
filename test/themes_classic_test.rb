require 'minitest/autorun'
require_relative 'themes_flash_helpers'

class ThemesClassicTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  TESTS = File.join(__dir__, 'stage', 'classic')
  NAMES = %w[
    ball calm calm_red clear clear_red clear_seed finish green nored number parts
    passed red red_end rules still strike touch unmount wave whole2 whole2_red text_light
  ].freeze

  LIMIT = 60

  def self.script(name)
    ThemesFlash.run({}, ['node', File.join(TESTS, "#{name}_test.js"), "#{CLASSIC}/"], LIMIT)
  end

  RUNS = NAMES.to_h { |name| [name, Thread.new { script(name) }] }

  NAMES.each do |name|
    define_method("test_classic_#{name}_in_node") do
      out, ok = RUNS[name].value
      assert ok, "#{name}: #{out}"
    end
  end
end
