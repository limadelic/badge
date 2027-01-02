class Targets
  def initialize(site, probe, pages)
    @site = site
    @probe = probe
    @pages = pages
  end

  def badges(targets)
    targets.uniq.map { |dir, label| [dir, label, check(dir, label)] }
  end

  def camos(sources)
    sources.flat_map { |label, urls| urls.map { |url| [label[Check::PR_BODY, 1], -> { @probe.camo(url) }] } }
  end

  private

  def check(dir, label)
    folder = "#{@pages}#{dir}/#{label}/"
    return -> { @probe.picture(folder, label) } if @site.svg?(dir, label)

    -> { @probe.badge("#{folder}badge.json", label) }
  end
end
