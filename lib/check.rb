require 'json'
require 'open3'
require 'securerandom'
require 'uri'
require_relative 'body'
require_relative 'fetch'
require_relative 'prefix'
require_relative 'site'
require_relative 'svg'
require_relative 'tries'

class Check
  class Error < StandardError; end

  module Remote
    module_function

    def gh(path, *)
      out, err, status = Open3.capture3('gh', 'api', path, *)
      raise Error, "gh api #{path} failed: #{err.strip}" unless status.success?

      out
    rescue Errno::ENOENT
      raise Error, 'gh not found on PATH'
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
        svg_type(res)
        label_ok(res.body.to_s)
      end
    end

    def picture(folder, label)
      json = nil
      reason = attempt("#{folder}badge.json") { json = badge_json("#{folder}badge.json", label) }
      reason || attempt("#{folder}badge.svg") { svg_fits(folder, label, json) }
    end

    private

    def svg_fits(folder, label, json)
      res = @http.call("#{folder}badge.svg?v=#{SecureRandom.hex(4)}")
      expect(ok?(res), status(res))
      svg_type(res)
      svg_says(res.body.to_s, label, json['message'])
    end

    def svg_says(svg, label, message)
      said = Svg.aria(svg)
      expect(said == "#{label}: #{message}", "aria-label \"#{said}\", not \"#{label}: #{message}\"")
    end

    def svg_type(res)
      expect(res['content-type'].to_s.start_with?(SVG), "content-type #{res['content-type'] || 'missing'}")
    end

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

  def self.run(env, api, http, site, clock = Tries::CLOCK)
    bad = new(env, api, http, site, clock).failures
    bad.each { |item| puts item }
    bad.empty? ? 0 : 1
  rescue Error, Prefix::Error, JSON::ParserError, KeyError => e
    warn "check: #{e.message}"
    1
  end

  def self.main(env)
    run(env, Remote.method(:gh), Fetch.method(:get), Site.new('_site'))
  end

  def initialize(env, api, http, site, clock)
    @env = env
    @api = api
    @probe = Probe.new(http)
    @site = site
    @tries = Tries.new(env, clock)
  end

  def failures
    store = store_dirs
    pulls = open_numbers
    sources = camo_sources(store, pulls & prefixes)
    live = live_prefixes(pulls)
    missing_images(sources) + missing_svgs(live) +
      unsettled(badge_checks(store, live) + camo_checks(sources))
  end

  def live_prefixes(pulls)
    branches = lines(@api.call("repos/#{repo}/branches", '--paginate', '--jq', '.[].name'))
    prefixes - Prefix.stale(prefixes, pulls, branches)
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

    sources + [['README on main', camo(readme)]]
  end

  def readme = @api.call("repos/#{repo}/readme", '-H', HTML)

  def main_labels = main_run? ? labels : readme.then { |html| labels.select { |l| html.include?(%(alt="#{l}")) } }

  def missing_images(sources)
    sources.select { |_label, urls| urls.empty? }.map { |label, _urls| "#{label} has no badge image" }
  end

  def camo(html)
    html.scan(CAMO_SRC).flatten
  end

  def missing_svgs(live)
    missing = live.product(labels).reject { |dir, label| @site.svg?(dir, label) }
    missing.map { |dir, label| "#{dir}/#{label} has no badge.svg" }
  end

  def badge_checks(store, live)
    targets = live.product(labels)
    targets += ['main'].product(main_labels) if store.include?('main')
    targets.uniq.map do |dir, label|
      folder = "#{pages}#{dir}/#{label}/"
      if @site.svg?(dir, label)
        -> { @probe.picture(folder, label) }
      else
        -> { @probe.badge("#{folder}badge.json", label) }
      end
    end
  end

  def camo_checks(sources)
    sources.flat_map { |_label, urls| urls }.map { |url| -> { @probe.camo(url) } }
  end

  def unsettled(checks)
    checks.filter_map { |check| @tries.settle { check.call } }
  end

  def labels
    Site.labels(@env.fetch('LABELS'))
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
end

exit Check.main(ENV) if __FILE__ == $PROGRAM_NAME
