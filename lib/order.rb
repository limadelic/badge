class Order
  def self.read(origin, folder)
    return [] unless origin && folder

    text = origin.blobs(["#{folder}/order.txt"]).values.first
    text.to_s.dup.force_encoding(Encoding::UTF_8).lines(chomp: true).map(&:strip).reject(&:empty?)
  end

  def initialize(lines, &key)
    @lines = lines.map(&:strip).reject(&:empty?)
    @key = key || ->(node) { node['name'] }
  end

  def sort(tree)
    return tree if @lines.empty?

    known = paths(tree)
    @lines.each { |line| warn "order: no match for #{line}" unless known.include?(line) }
    level(tree, nil)
  end

  private

  def paths(nodes, parent = nil)
    nodes.flat_map do |node|
      path = path(node, parent)
      [path, *paths(children(node), path)]
    end
  end

  def level(nodes, parent)
    nodes.each_with_index.sort_by { |node, i| [*rank(path(node, parent)), i] }.map do |node, _|
      branch(node, parent)
    end
  end

  def branch(node, parent)
    kids = children(node)
    return node if kids.empty?

    node.merge('children' => level(kids, path(node, parent)))
  end

  def rank(path)
    index = @lines.index { |line| line == path || line.start_with?("#{path}/") }
    index ? [0, index] : [1, 0]
  end

  def path(node, parent)
    [parent, @key.call(node)].compact.join('/')
  end

  def children(node)
    node['type'] == 'folder' ? node['children'] : []
  end
end
