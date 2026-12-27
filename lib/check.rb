require 'json'
require 'net/http'
require 'open3'
require 'securerandom'
require 'uri'
require_relative 'body'
require_relative 'prefix'
require_relative 'site'

class Check
  class Error < StandardError; end

  CLOCK = -> { Process.clock_gettime(Process::CLOCK_MONOTONIC) }

  module Remote
    module_function

    def gh(path, *)
      out, err, status = Open3.capture3('gh', 'api', path, *)
      raise Error, "gh api #{path} failed: #{err.strip}" unless status.success?

      out
    rescue Errno::ENOENT
      raise Error, 'gh not found on PATH'
    end

    def get(url)
      uri = URI(url)
      opts = { use_ssl: uri.scheme == 'https', open_timeout: 10, read_timeout: 10, max_retries: 0 }
      Net::HTTP.start(uri.host, uri.port, **opts) { |http| http.request(Net::HTTP::Get.new(uri)) }
    rescue StandardError
      nil
    end

    def shield(url, version)
      params = { 'url' => url, 'cacheSeconds' => 60, 'v' => version }
      "https://img.shields.io/endpoint?#{URI.encode_www_form(params)}"
    end
  end

  class Probe
    class Miss < StandardError; end

    SVG = 'image/svg+xml'.freeze
    FAILED = /not found|inaccessible|invalid/
    LABEL = /aria-label="([^"]*)"/

    def initialize(http)
      @http = http
    end

    def badge(url, label)
      attempt(url) do
        json = badge_json(url, label)
        shield = @http.call(Remote.shield(url, SecureRandom.hex(4)))
        expect(ok?(shield), shield_status(shield))
        svg = shield.body.to_s
        expect(svg.include?(label), "shield svg lacks #{label}")
        expect(svg.include?(json['message']), "shield svg lacks #{json['message']}")
      end
    end

    def camo(url)
      attempt(url) do
        res = @http.call(url)
        expect(ok?(res), status(res))
        expect(res['content-type'].to_s.start_with?(SVG), "content-type #{res['content-type'] || 'missing'}")
        label_ok(res.body.to_s)
      end
    end

    private

    def label_ok(svg)
      label = svg[LABEL, 1].to_s
      expect(!FAILED.match?(label), "aria-label \"#{label}\"")
    end

    def badge_json(url, label)
      res = @http.call(url)
      expect(ok?(res), status(res))
      json = parse(res.body.to_s)
      expect(valid?(json, label), "not a #{label} badge json")
      expect(filled?(json), 'empty badge json')
      json
    end

    def parse(text)
      JSON.parse(text)
    rescue JSON::ParserError
      raise Miss, 'body is not JSON'
    end

    def valid?(json, label)
      json.is_a?(Hash) && json.values_at('schemaVersion', 'label') == [1, label]
    end

    def filled?(json)
      json.values_at('message', 'color').all?(/\S/)
    end

    def expect(cond, reason)
      raise Miss, reason unless cond
    end

    def attempt(url)
      yield
      nil
    rescue Miss => e
      "#{url}: #{e.message}"
    end

    def status(res)
      res ? "HTTP #{res.code}" : 'no response'
    end

    def ok?(res)
      res&.code == '200'
    end

    def shield_status(res)
      return status(res) unless res.nil? || res.code.to_i >= 500

      "shields.io does not answer (#{status(res)}); our badge.json is right"
    end
  end

  HTML = 'Accept: application/vnd.github.html+json'.freeze
  CAMO_SRC = %r{src="(https://camo\.githubusercontent\.com/[^"]+)"}

  def self.run(env, api, http, site, clock = CLOCK)
    bad = new(env, api, http, site, clock).failures
    bad.each { |item| puts item }
    bad.empty? ? 0 : 1
  rescue Error, Prefix::Error, JSON::ParserError, KeyError => e
    warn "check: #{e.message}"
    1
  end

  def initialize(env, api, http, site, clock)
    @env = env
    @api = api
    @probe = Probe.new(http)
    @site = site
    @clock = clock
    @started = clock.call
  end

  def failures
    store = store_dirs
    pulls = open_numbers
    branches = lines(@api.call("repos/#{repo}/branches", '--paginate', '--jq', '.[].name'))
    sources = camo_sources(store, pulls & prefixes)
    missing_images(sources) +
      unsettled(badge_checks(store, pulls, branches) + camo_checks(sources))
  end

  def prefixes
    @env.fetch('PREFIXES', '').split.tap { |names| raise Error, 'PREFIXES is missing or blank' if names.empty? }
  end

  def store_dirs
    dirs = @site.folders
    raise Error, 'store is empty' if dirs.empty?
    raise Error, 'store has no main prefix' if main_run? && !dirs.include?('main')

    dirs
  end

  def main_run?
    @env.fetch('BRANCH') == 'main' && !Prefix.pull_request?(@env)
  end

  def open_numbers
    lines(@api.call("repos/#{repo}/pulls?state=open", '--paginate', '--jq', '.[].number'))
  end

  def camo_sources(store, pulls)
    sources = pulls.filter_map do |number|
      pull = JSON.parse(@api.call("repos/#{repo}/pulls/#{number}", '-H', HTML))
      ["PR #{number} body", camo(pull['body_html'].to_s)] if pull['body'].to_s.include?(Body::START)
    end
    return sources unless store.include?('main')

    sources + [['README on main', camo(@api.call("repos/#{repo}/readme", '-H', HTML))]]
  end

  def missing_images(sources)
    sources.select { |_label, urls| urls.empty? }.map { |label, _urls| "#{label} has no badge image" }
  end

  def camo(html)
    html.scan(CAMO_SRC).flatten
  end

  def badge_checks(store, pulls, branches)
    live = prefixes - Prefix.stale(prefixes, pulls, branches)
    dirs = store.include?('main') ? (live + ['main']).uniq : live
    dirs.product(labels).map do |dir, label|
      url = "#{pages}#{dir}/#{label}/badge.json"
      -> { @probe.badge(url, label) }
    end
  end

  def camo_checks(sources)
    sources.flat_map { |_label, urls| urls }.map { |url| -> { @probe.camo(url) } }
  end

  def unsettled(checks)
    checks.filter_map { |check| settle(check) }
  end

  def settle(check)
    reason = check.call
    (tries - 1).times do
      break unless reason && @clock.call + gap - @started < 180

      Kernel.sleep gap
      reason = check.call
    end
    reason
  end

  def labels
    lines(@env.fetch('LABELS')).map { |line| line.split('=', 2).first }
  end

  def lines(text)
    text.lines.map(&:strip).reject(&:empty?)
  end

  def pages
    "https://#{repo.sub('/', '.github.io/')}/"
  end

  def repo
    @env.fetch('REPO')
  end

  def tries
    Integer(@env.fetch('TRIES', 24))
  end

  def gap
    Float(@env.fetch('GAP', 15))
  end
end

exit Check.run(ENV, Remote.method(:gh), Remote.method(:get), Site.new('_site')) if __FILE__ == $PROGRAM_NAME
