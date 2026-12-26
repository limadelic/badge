require 'tempfile'

module PatchHelpers
  def patched(env, body: '', pulls: '[]')
    @patched = @flushed = @text = nil
    stub_gh(body, pulls)
    stub_file
    Body.run(env, @gh)
    @patched
  end

  def stub_gh(body, pulls)
    @gh = Object.new
    stub(@gh).call(/pulls\?/) { "#{pulls}\n" }
    stub(@gh).call(%r{pulls/\d+\z}, '--jq', '.body // ""') { "#{body}\n" }
    stub(@gh).call(%r{pulls/\d+\z}, '-X', 'PATCH', '-F', 'body=@body.md') do
      @patched = @flushed
      ''
    end
  end

  def stub_file
    @file = Object.new
    stub(Tempfile).create('body').yields(@file)
    stub(@file).write { |text| @text = text }
    stub(@file).flush { @flushed = @text }
    stub(@file).path { 'body.md' }
  end
end
