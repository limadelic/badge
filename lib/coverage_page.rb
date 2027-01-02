require 'time'
require_relative 'coverage_report'
require_relative 'cukes_report/links'
require_relative 'coverage_page/files'
require_relative 'coverage_page/figures'
require_relative 'coverage_page/tree'

module CoveragePage
  module_function

  def build(path, repo, origin = nil)
    json = Report.read(path, CoverageReport::TOOL)
    files = Files.of(json, path, origin)
    tree = Tree.nodes(files)
    { 'kind' => 'coverage', 'repo' => repo, 'date' => date(json), 'count' => files.size, 'tree' => tree }
      .merge(totals(files), CukesReport::Links.fields(origin, tree))
  end

  def totals(files)
    { 'lines' => Figures.of(Figures.sum(files.map { |f| f['lines'] })),
      'branches' => Figures.branches(Figures.sum(files.map { |f| f['branches'] })) }
  end

  def date(json)
    stamp = json.dig('meta', 'timestamp')
    Time.parse(stamp).utc.iso8601 if stamp
  end
end
