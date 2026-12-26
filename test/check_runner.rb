require 'rr'
require 'check'

module CheckRunner
  def setup
    @api = Object.new
    @http = Object.new
    stub(@http).call { |url| @table[url] }
  end

  def run_check(env, api: {}, http: {}, dirs: ['main'])
    stub(@api).call { |path, *| routes(api).fetch(path) }
    @table = served(http)
    status = nil
    site = site_with(dirs)
    @out, @err = capture_io { status = Check.run(env, @api, @http, site) }
    status
  end

  def check_with(env, api: {}, http: {}, dirs: ['main'])
    status = run_check(env, api:, http:, dirs:)
    [status, @out.lines.map(&:chomp)]
  end
end
