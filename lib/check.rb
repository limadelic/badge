require 'json'
require 'securerandom'
require_relative 'badge_rule'
require_relative 'body'
require_relative 'fetch'
require_relative 'check_probe'
require_relative 'check_remote'
require_relative 'live_pages'
require_relative 'missing'
require_relative 'prefix'
require_relative 'site'
require_relative 'svg'
require_relative 'targets'
require_relative 'tries'

class Check
  class Error < StandardError; end

  HTML = 'Accept: application/vnd.github.html+json'.freeze
  CAMO_SRC = %r{src="(https://camo\.githubusercontent\.com/[^"]+)"}

  def self.run(env, api, http, site, clock = Tries::CLOCK)
    check = new(env, api, http, site, clock)
    check.failures
    check.found? ? 1 : 0
  rescue Error, Prefix::Error, Body::Error, JSON::ParserError, KeyError => e
    warn "check: #{e.message}"
    1
  end

  def self.main(env)
    $stdout.sync = true
    run(env, Remote.method(:gh), Fetch.method(:get), Site.new('_site'))
  end

  def initialize(env, api, http, site, clock)
    @env = env
    @api = api
    @probe = Probe.new(http)
    @live = LivePages.new(env, @probe, clock, method(:report))
    @site = site
    @tries = Tries.new(env, clock)
    @found = 0
  end

  def targets = Targets.new(@site, @probe, pages)

  def failures
    store = store_dirs
    pulls = open_numbers
    sources = camo_sources(store, pulls & prefixes)
    live = live_prefixes(pulls)
    missing(sources, live)
    badge_faults(store, live)
    @live.gone_faults(pulls, pages, -> { open_now })
    camo_faults(sources)
    @live.page_faults(live, pages, method(:own_closed?))
  end

  def missing(sources, live) = Missing.new(@site).all(sources, live, labels).each { |line| report(line) }

  def report(line)
    @found += 1
    puts line
  end

  def found? = @found.positive?

  def own_closed?(dir)
    Prefix.pull_request?(@env) && dir == prefixes.first && !open_now.include?(dir)
  end

  def badge_faults(store, live)
    targets.badges(badge_targets(store, live)).each do |dir, label, check|
      reason = @tries.settle { check.call }
      next unless reason && !own_closed?(dir)

      report("The page of #{LivePages.who(dir)} (#{label}) is not on the site: #{reason}")
    end
  end

  def camo_faults(sources)
    targets.camos(sources).each do |check|
      reason = @tries.settle { check.call }
      report(reason) if reason
    end
  end

  def open_now = @open_now ||= open_numbers

  def live_prefixes(pulls)
    branches = lines(@api.call("repos/#{repo}/branches", '--paginate', '--jq', '.[].name'))
    prefixes - Prefix.stale(prefixes, pulls, branches)
  end

  def prefixes
    names = @env.fetch('PREFIXES') { raise Error, 'PREFIXES is missing or blank' }.split
    raise Error, 'This run made no badge, the site still shows the old one' if names.empty?

    names
  end

  def store_dirs
    dirs = @site.folders
    raise Error, 'store is empty' if dirs.empty?
    raise Error, 'store has no main prefix' if main_run? && !dirs.include?('main')

    dirs
  end

  def main_run? = @env.fetch('BRANCH') == 'main' && !Prefix.pull_request?(@env)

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

  def camo(html) = html.scan(CAMO_SRC).flatten

  def badge_targets(store, live)
    targets = live.product(labels)
    targets += ['main'].product(main_labels) if store.include?('main')
    targets
  end

  def labels = Site.labels(@env.fetch('LABELS'))

  def lines(text) = text.lines.map(&:strip).reject(&:empty?)

  def pages
    "https://#{repo.sub('/', '.github.io/')}/"
  end

  def repo = @env.fetch('REPO')
end

exit Check.main(ENV) if __FILE__ == $PROGRAM_NAME
