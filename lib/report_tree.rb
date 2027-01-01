module ReportTree
  module_function

  def tree(records, depth = 0, &)
    folder_nodes(records, depth, &) + file_nodes(records, depth, &)
  end

  def folder_nodes(records, depth, &block)
    records.select { |r| r['dirs'].size > depth }.group_by { |r| r['dirs'][depth] }.sort.map do |name, rs|
      group('folder', name, tree(rs, depth + 1) { |r| block.call(r) }, folder_path(rs.first, depth))
    end
  end

  def folder_path(record, depth)
    path = record['path']
    return unless path

    parts = path.split('/')
    parts.take(parts.size - record['dirs'].size + depth).join('/')
  end

  def file_nodes(records, depth)
    records.select { |r| r['dirs'].size == depth }.group_by { |r| r['uri'] }.map { |_, rs| yield rs }
  end

  def group(type, name, children, path = nil)
    node = {
      'type' => type,
      'name' => name,
      'count' => children.sum { |c| c.fetch('count', 1) },
      'seconds' => children.sum { |c| c['seconds'] }.round(6),
      'status' => rollup(children.map { |c| c['status'] }),
      'children' => children
    }
    path ? node.merge('path' => path) : node
  end

  def rollup(statuses)
    return 'failed' if statuses.include?('failed')
    return 'pending' if statuses.include?('pending')

    'passed'
  end
end
