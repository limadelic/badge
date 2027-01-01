require 'open3'
require_relative '../lib/themes/page'

module ThemesFlash
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  FLASH = File.join(__dir__, 'stage', 'flash_test.js')
  PROOF = File.join(__dir__, 'stage', 'flash_proof.js')
  LIMIT = 180

  def self.script(theme, env = {})
    Open3.popen2e(env, 'node', FLASH, "#{STAGE}/", theme, Page::CUKE_THEMES.join(',')) do |stdin, out, wait|
      stdin.close
      text = Thread.new { out.read }
      done = wait.join(LIMIT)
      Process.kill('KILL', wait.pid) unless done
      text.join
      done ? [text.value, wait.value.success?] : ["took over #{LIMIT} s", false]
    end
  end

  def self.proof
    Open3.capture2e('node', PROOF)
  end
end
