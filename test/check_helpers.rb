require 'fileutils'
require 'json'
require 'tmpdir'
require 'rr'
require 'check'
require_relative 'check_pages'

module CheckHelpers
  def fault(reason) = "The page of main (cukes) is not on the site: #{reason}"

  Reply = Struct.new(:code, :body, :headers) do
    def [](key)
      headers[key]
    end
  end

  REPO = 'limadelic/badge'.freeze
  PAGES = 'https://limadelic.github.io/badge'.freeze
  BADGE = "#{PAGES}/main/cukes/badge.json".freeze
  PR_BADGE = "#{PAGES}/7/cukes/badge.json".freeze
  SHIELD_BADGE = 'https://img.shields.io/endpoint?url=https%3A%2F%2Flimadelic.github.io%2Fbadge%2Fmain%2Fcukes%2Fbadge.json&cacheSeconds=60'.freeze
  SHIELD_PR_BADGE = 'https://img.shields.io/endpoint?url=https%3A%2F%2Flimadelic.github.io%2Fbadge%2F7%2Fcukes%2Fbadge.json&cacheSeconds=60'.freeze
  PAGES_SVG = "#{PAGES}/main/cukes/badge.svg".freeze
  CAMO = 'https://camo.githubusercontent.com/readme.svg'.freeze
  IMG = %(<img src="#{CAMO}">).freeze
  JSON_OK = JSON.generate(schemaVersion: 1, label: 'cukes', message: '3/3', color: 'brightgreen')
  PR_BODY = "<!-- badges-start -->\nold\n<!-- badges-end -->".freeze

  def ok(body, type = 'image/svg+xml') = Reply.new('200', body, { 'content-type' => type })

  def bad_status = Reply.new('404', '', {})

  def svg(label)
    %(<svg height="20" role="img" aria-label="#{label}"><rect width="58" height="20" fill="#555"/></svg>)
  end

  def base(extra = {})
    { 'REPO' => REPO, 'BRANCH' => 'main', 'EVENT_NAME' => 'push', 'LABELS' => 'cukes=cucumber.json',
      'PREFIXES' => 'main', 'TRIES' => '1', 'GAP' => '0' }.merge(extra)
  end

  def routes(extra = {})
    { "repos/#{REPO}/pulls?state=open" => '', "repos/#{REPO}/branches" => "main\n",
      "repos/#{REPO}/readme" => %(<img src="#{CAMO}" alt="cukes">) }.merge(extra)
  end

  def served(extra = {})
    table = {
      BADGE => ok(JSON_OK),
      PAGES_SVG => ok(svg('cukes: 3/3')),
      SHIELD_BADGE => ok('cukes 3/3'),
      CAMO => ok('<svg/>')
    }.merge(CheckPages.page_table).merge(extra)
    by_plain = table.transform_keys { |url| unversioned(url) }
    Hash.new { |_, url| by_plain[unversioned(url)] }
  end

  def unversioned(url)
    url.sub(/[&?]v=\h*\z/, '')
  end

  def with_site(dirs)
    Dir.mktmpdir do |site|
      dirs.each { |dir| FileUtils.mkdir_p(File.join(site, dir)) }
      yield site
    end
  end

  def api_of(table)
    api = Object.new
    stub(api).call { |path, *| table.fetch(path) { raise Check::Error, "no route #{path}" } }
    api
  end

  def site_with(dirs, svgs: dirs)
    site = Object.new
    stub(site).folders { dirs }
    stub(site).svg? { |dir, _label| svgs.include?(dir) }
    site
  end

  def gone(extra = {}) = base({ 'BRANCH' => 'unit', 'PREFIXES' => 'gone' }.merge(extra))

  def run_with(env, api, http, dirs = ['main'], svgs: dirs)
    status = nil
    out, = capture_io { status = Check.run(env, api_of(api), http, site_with(dirs, svgs:)) }
    [status, out.lines.map(&:chomp)]
  end

  def check(env: {}, api: {}, http: {}, dirs: ['main'], svgs: dirs)
    run_with(base(env), routes(api), ->(url) { served(http)[url] }, dirs, svgs:)
  end

  def pull(html, body = PR_BODY)
    JSON.generate(body: body, body_html: html)
  end

  def stale_api
    { "repos/#{REPO}/pulls?state=open" => "7\n", "repos/#{REPO}/branches" => "main\nunit\n",
      "repos/#{REPO}/pulls/7" => pull(IMG) }
  end

  def pr_env
    { 'EVENT_NAME' => 'pull_request', 'BRANCH' => 'unit', 'PREFIXES' => '7' }
  end

  def pr_check(http:, svgs: ['7'])
    check(env: pr_env, api: pr_api, http: http, dirs: ['7'], svgs:)
  end

  def pr_served(extra = {})
    { PR_BADGE => ok(JSON_OK), "#{PAGES}/7/cukes/badge.svg" => ok(svg('cukes: 3/3')),
      SHIELD_PR_BADGE => ok('cukes 3/3') }.merge(CheckPages.pr_page_table).merge(extra)
  end

  def pr_api
    { "repos/#{REPO}/pulls?state=open" => "7\n", "repos/#{REPO}/branches" => "unit\n",
      "repos/#{REPO}/pulls/7" => pull(IMG) }
  end

  def main_run(env)
    stub(Site).new('_site') { site_with(['main']) }
    dont_allow(Net::HTTP).start
    status = nil
    _, err = capture_io { status = Check.main(env) }
    [status, err]
  end
end
