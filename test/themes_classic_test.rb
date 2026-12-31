require 'minitest/autorun'
require 'open3'

class ThemesClassicTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  TESTS = File.join(__dir__, 'stage', 'classic')
  NAMES = %w[
    calm calm_red clear clear_red clear_seed finish green nored number parts
    passed red red_end rules strike touch unmount wave whole2 whole2_red
  ].freeze

  RUNS = NAMES.to_h do |name|
    [name, Thread.new { Open3.capture2e('node', File.join(TESTS, "#{name}_test.js"), "#{CLASSIC}/") }]
  end

  NAMES.each do |name|
    define_method("test_classic_#{name}_in_node") do
      out, status = RUNS[name].value
      assert status.success?, out
    end
  end
end
