require 'minitest/autorun'
require 'open3'

class ThemesClassicTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  TESTS = File.join(__dir__, 'stage', 'classic')
  NAMES = %w[
    ball calm calm_red clear clear_red clear_seed finish green nored number parts
    passed red red_end rules still strike touch unmount wave whole2 whole2_red text_light
  ].freeze

  LIMIT = 60

  def self.script(name)
    Open3.popen2e('node', File.join(TESTS, "#{name}_test.js"), "#{CLASSIC}/") do |stdin, out, wait|
      stdin.close
      text = Thread.new { out.read }
      done = wait.join(LIMIT)
      Process.kill('KILL', wait.pid) unless done
      text.join
      done ? [text.value, wait.value.success?] : ["took over #{LIMIT} s", false]
    end
  end

  RUNS = NAMES.to_h { |name| [name, Thread.new { script(name) }] }

  NAMES.each do |name|
    define_method("test_classic_#{name}_in_node") do
      out, ok = RUNS[name].value
      assert ok, "#{name}: #{out}"
    end
  end
end
