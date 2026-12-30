module Folders
  module Dirs
    module_function

    def of(uri)
      uri.split('/')[0...-1]
    end

    def start(lists, name)
      return [] if lists.empty?

      common = lists.reduce { |a, b| shared(a, b) }
      at = common.index(name)
      return common.take(at + 1) if at

      lists.all? { |dirs| dirs.length == common.length } ? common[0...-1] : common
    end

    def shared(left, right)
      left.zip(right).take_while { |x, y| x == y }.map(&:first)
    end
  end
end
