require 'rr'
require 'check'

module CheckRunner
  def setup
    @api = Object.new
    @http = Object.new
    stub(File).directory? { true }
    stub(@http).call { |url| @table[url] }
  end

  def run_check(env, api: {}, http: {}, dirs: ['main'])
    stub(Dir).children('_site') { dirs }
    stub(@api).call { |path, *| routes(api).fetch(path) }
    @table = served(http)
    status = nil
    @out, @err = capture_io { status = Check.run(env, @api, @http) }
    status
  end

  def check_with(env, api: {}, http: {}, dirs: ['main'])
    status = run_check(env, api:, http:, dirs:)
    [status, @out.lines.map(&:chomp)]
  end
end
