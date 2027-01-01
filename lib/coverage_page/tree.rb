require_relative 'figures'

module CoveragePage
  module Tree
    module_function

    def nodes(files, depth = 0)
      here, deeper = files.partition { |f| f['parts'].size == depth + 1 }
      (here.map { |f| leaf(f) } + folders(deeper, depth)).sort_by { |node| order(node) }
    end

    def order(node)
      [Figures.ratio(node['lines']), node['name']]
    end

    def folders(files, depth)
      files.group_by { |f| f['parts'][depth] }.map { |name, group| folder(name, group, depth) }
    end

    def leaf(file)
      { 'type' => 'file', 'name' => file['parts'].last, 'path' => file['path'],
        'lines' => Figures.of(file['lines']), 'branches' => Figures.branches(file['branches']),
        'missed' => file['missed'] }
    end

    def folder(name, files, depth)
      { 'type' => 'folder', 'name' => name, 'path' => files.first['parts'].take(depth + 1).join('/'),
        'lines' => Figures.of(Figures.sum(files.map { |f| f['lines'] })),
        'branches' => Figures.branches(Figures.sum(files.map { |f| f['branches'] })),
        'children' => nodes(files, depth + 1) }
    end
  end
end
