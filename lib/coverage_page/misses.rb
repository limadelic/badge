module CoveragePage
  module Misses
    module_function

    def ranges(lines)
      lines.each_with_index.slice_before { |hits, _| covered?(hits) }.filter_map { |chunk| span(chunk) }
    end

    def covered?(hits)
      hits.is_a?(Integer) && hits.positive?
    end

    def missed?(hits)
      hits.is_a?(Integer) && hits.zero?
    end

    def span(chunk)
      misses = chunk.select { |hits, _| missed?(hits) }.map { |_, line| line + 1 }
      [misses.first, misses.last] if misses.any?
    end
  end
end
