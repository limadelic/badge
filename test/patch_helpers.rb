require 'tempfile'

module PatchHelpers
  def gh_api(pulls, body)
    api = Object.new
    stub(api).call(/pulls\?/) { "#{pulls}\n" }
    stub(api).call(%r{pulls/\d+\z}, '--jq', '.body // ""') { "#{body}\n" }
    api
  end

  def stub_patch(api)
    file = Object.new
    stub(Tempfile).create('body').yields(file)
    stub(file).write
    stub(file).flush
    stub(file).path { 'body.md' }
    stub(api).call(%r{pulls/\d+\z}, '-X', 'PATCH', '-F', 'body=@body.md') { '' }
    file
  end
end
