require 'minitest/autorun'
require 'open3'
require_relative '../lib/themes/page'

class ThemesFlashTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  FLASH = File.join(__dir__, 'stage', 'flash_test.js')
  PROOF = File.join(__dir__, 'stage', 'flash_proof.js')
  THEMES = %w[matrix classic pro].freeze
  LIMIT = 180

  def self.script(theme)
    Open3.popen2e('node', FLASH, "#{STAGE}/", theme, Page::CUKE_THEMES.join(',')) do |stdin, out, wait|
      stdin.close
      text = Thread.new { out.read }
      done = wait.join(LIMIT)
      Process.kill('KILL', wait.pid) unless done
      text.join
      done ? [text.value, wait.value.success?] : ["took over #{LIMIT} s", false]
    end
  end

  RUNS = THEMES.to_h { |theme| [theme, Thread.new { script(theme) }] }

  THEMES.each do |theme|
    define_method("test_flash_#{theme}") do
      out, ok = RUNS[theme].value
      assert ok, "#{theme}: #{out}"
    end
  end

  def test_flash_proof
    out, status = Open3.capture2e('node', PROOF)
    assert status.success?, out
  end
end
