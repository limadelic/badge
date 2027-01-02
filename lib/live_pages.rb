require_relative 'body'
require_relative 'tries'

class LivePages
  def self.who(dir) = dir.match?(/\A\d+\z/) ? "PR #{dir}" : dir

  def initialize(env, probe, clock, report)
    @env = env
    @probe = probe
    @clock = clock
    @report = report
  end

  def gone_checks(pulls, root)
    restored.filter_map do |pair|
      number = pair.split('/').first
      [pair, -> { @probe.present("#{root}#{pair}/badge.json") }] if pulls.include?(number)
    end
  end

  def page_checks(live, root)
    live.product(links).map do |dir, (label, file)|
      url = "#{root}#{dir}/#{label}/#{file}"
      [dir, label, url, -> { @probe.present(url) }]
    end
  end

  def gone_faults(pulls, root, still_open)
    gone_checks(pulls, root).each do |pair, check|
      dir, label = pair.split('/')
      reason = settle(pair, check)
      next unless reason && still_open.call.include?(dir)

      @report.call("The page of #{LivePages.who(dir)} (#{label}) was on the site and is gone: #{reason}")
    end
  end

  def page_faults(live, root, skip)
    page_checks(live, root).each do |dir, label, url, check|
      reason = settle(url, check)
      next unless reason && !skip.call(dir)

      @report.call("The page of #{LivePages.who(dir)} (#{label}) is not on the site: #{reason}")
    end
  end

  private

  def settle(name, check)
    reason = tries.settle { check.call }
    puts "#{name} was gone and came back after #{tries.back.round} s" if tries.back
    reason
  end

  def tries = @tries ||= Tries.new(@env, @clock)

  def restored = @env.fetch('RESTORED', '').split

  def links
    lines = @env.fetch('LABELS').lines.map(&:strip).reject(&:empty?)
    lines.map { |line| Body.badge(line) }
  end
end
