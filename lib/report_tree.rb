module ReportTree
  module_function

  def tree(records, depth = 0, &)
    folder_nodes(records, depth, &) + file_nodes(records, depth, &)
  end

  def folder_nodes(records, depth, &block)
    records.select { |r| r['dirs'].size > depth }.group_by { |r| r['dirs'][depth] }.sort.map do |name, rs|
      group('folder', name, tree(rs, depth + 1) { |r| block.call(r) })
    end
  end

  def file_nodes(records, depth)
    records.select { |r| r['dirs'].size == depth }.group_by { |r| r['uri'] }.map { |_, rs| yield rs }
  end

  def group(type, name, children)
    {
      'type' => type,
      'name' => name,
      'count' => children.sum { |c| c.fetch('count', 1) },
      'seconds' => children.sum { |c| c['seconds'] }.round(6),
      'status' => rollup(children.map { |c| c['status'] }),
      'children' => children
    }
  end

  def rollup(statuses)
    return 'failed' if statuses.include?('failed')
    return 'pending' if statuses.include?('pending')

    'passed'
  end
end
