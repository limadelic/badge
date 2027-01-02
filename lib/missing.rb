class Missing
  def initialize(site)
    @site = site
  end

  def all(sources, live, labels) = images(sources) + svgs(live, labels)

  def images(sources)
    empty = sources.select { |_label, urls| urls.empty? }
    empty.map { |label, _urls| [label[Check::PR_BODY, 1], "#{label} has no badge image"] }
  end

  def svgs(live, labels)
    missing = live.product(labels).reject { |dir, label| @site.svg?(dir, label) }
    missing.map { |dir, label| [dir, "#{dir}/#{label} has no badge.svg"] }
  end
end
