require 'minitest/autorun'
require 'open3'

class ThemesClassicTest < Minitest::Test
  CLASSIC = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'classic')
  SHARED = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'shared')
  MATRIX = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix')
  TESTS = File.join(__dir__, 'stage', 'classic')
  NAMES = %w[
    calm calm_red clear clear_red clear_seed finish green nored number parts
    passed red red_end rules still strike touch unmount wave whole2 whole2_red
  ].freeze
  TRIO = [CLASSIC, SHARED, MATRIX].freeze
  TRIO_NAMES = %w[switch words].freeze

  LIMIT = 60

  def self.script(name, dirs = [CLASSIC])
    Open3.popen2e('node', File.join(TESTS, "#{name}_test.js"), *dirs.map { |dir| "#{dir}/" }) do |stdin, out, wait|
      stdin.close
      text = Thread.new { out.read }
      done = wait.join(LIMIT)
      Process.kill('KILL', wait.pid) unless done
      text.join
      done ? [text.value, wait.value.success?] : ["took over #{LIMIT} s", false]
    end
  end

  RUNS = NAMES.to_h { |name| [name, Thread.new { script(name) }] }
  RUNS.merge!(TRIO_NAMES.to_h { |name| [name, Thread.new { script(name, TRIO) }] })

  (NAMES + TRIO_NAMES).each do |name|
    define_method("test_classic_#{name}_in_node") do
      out, ok = RUNS[name].value
      assert ok, "#{name}: #{out}"
    end
  end
end
