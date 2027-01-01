require 'open3'
require_relative '../lib/themes/page'

module ThemesFlash
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  FLASH = File.join(__dir__, 'stage', 'flash_test.js')
  PROOF = File.join(__dir__, 'stage', 'flash_proof.js')
  LIMIT = 180

  def self.script(theme, env = {})
    run(env, ['node', FLASH, "#{STAGE}/", theme, Page::MOTION_THEMES.join(',')])
  end

  def self.run(env, command, limit = LIMIT)
    Open3.popen2e(env, *command) do |stdin, out, wait|
      stdin.close
      text = Thread.new { out.read }
      done = wait.join(limit)
      Process.kill('KILL', wait.pid) unless done
      report(text.value, wait.value, done, limit)
    end
  end

  def self.report(output, status, done, limit)
    return [output, true] if done && status.success?

    lines = [output.chomp]
    lines << "took over #{limit} s" unless done
    lines << status
    ["#{lines.join("\n")}\n", false]
  end

  def self.proof
    Open3.capture2e('node', PROOF)
  end
end
