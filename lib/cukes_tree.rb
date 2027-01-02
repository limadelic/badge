require_relative 'report_tree'
require_relative 'order'

module CukesTree
  module_function

  def build(records, lines)
    nodes = ReportTree.tree(records) do |rs|
      first = rs.first
      ReportTree.group('file', first['feature'], rs.map { |r| r['node'] }).merge(first['head'])
    end
    Order.new(lines) { |node| key(node) }.sort(nodes)
  end

  def folder(records)
    uri, path = records.filter_map { |r| [r['uri'], r['path']] if r['path'] }.first
    "#{path.delete_suffix(uri)}features/support" if uri&.start_with?('features/')
  end

  def key(node)
    node['type'] == 'file' ? File.basename(node['uri'], '.feature') : node['name']
  end
end
