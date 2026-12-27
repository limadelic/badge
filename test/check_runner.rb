module CheckRunner
  def setup
    @api = Object.new
    @http = Object.new
    stub(@http).call { |url| @table[url] }
  end

  def check_with(env, api: {}, http: {}, dirs: ['main'], svgs: dirs)
    stub(@api).call { |path, *| routes(api).fetch(path) }
    @table = served(http)
    status = nil
    site = site_with(dirs, svgs:)
    out, @err = capture_io { status = Check.run(env, @api, @http, site) }
    [status, out.lines.map(&:chomp)]
  end
end
