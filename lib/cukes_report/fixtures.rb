module CukesReport
  module Fixtures
    module_function

    def of(origin, uri, tags)
      candidates = origin.tracked.select { |p| p.start_with?('features/') && !p.end_with?('.rb', '.feature') }
      tags.filter_map do |tag|
        kind, name = parse(tag)
        path = best(candidates, uri, kind, name) if kind
        [tag, path] if path
      end.to_h
    end

    def files(origin, paths)
      found = paths.uniq.flat_map { |p| origin.tracked.select { |f| f == p || f.start_with?("#{p}/") } }.uniq
      texts = origin.contents(found)
      found.to_h { |f| [f, texts.fetch(f, {})] }
    end

    def parse(tag)
      kind, name = tag.delete_prefix('@').split(':', 2)
      [kind, name] unless kind.to_s.empty? || name.to_s.empty?
    end

    def best(candidates, uri, kind, name)
      scores = scores(candidates, uri, kind, name)
      top = scores.values.max
      return unless top.to_i.positive?

      winners = scores.select { |_, points| points == top }.keys
      winners.find { |w| winners.all? { |p| p == w || p.start_with?("#{w}/") } }
    end

    def scores(candidates, uri, kind, name)
      fseg = uri.delete_prefix('features/').delete_suffix('.feature').split('/').uniq
      candidates.flat_map { |path| spots(path.split('/'), name.split('/')) }.to_h do |fixture, before|
        [fixture, fseg.count { |x| before.include?(x) } + (before.include?(kind) ? 1 : 0)]
      end
    end

    def spots(segs, parts)
      (0..(segs.size - parts.size)).filter_map do |i|
        next unless match?(segs[i, parts.size], parts)

        [segs[0, i + parts.size].join('/'), segs[0, i]]
      end
    end

    def match?(window, parts)
      window[0...-1] == parts[0...-1] && (window.last == parts.last || window.last.sub(/\.[^.]*\z/, '') == parts.last)
    end
  end
end
