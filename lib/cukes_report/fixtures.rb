module CukesReport
  module Fixtures
    module_function

    def of(origin, uri, tags)
      root = root_of(origin, uri)
      candidates = origin.tracked.select { |p| p.start_with?("#{root}features/") && !p.end_with?('.rb', '.feature') }
      tags.filter_map do |tag|
        kind, name = parse(tag)
        path = best(candidates, uri, kind, name) if kind
        [tag, path] if path
      end.to_h
    end

    def root_of(origin, uri)
      tail = uri.split(%r{(?:\A|/)features/}, 2).last
      origin.place(uri).to_s.delete_suffix("features/#{tail}")
    end

    def files(origin, paths)
      wanted = paths.to_set
      found = origin.tracked.select { |f| inside?(f, wanted) }
      texts = origin.contents(found)
      found.to_h { |f| [f, texts.fetch(f, {})] }
    end

    def inside?(file, wanted)
      parts = file.split('/')
      (1..parts.size).any? { |i| wanted.include?(parts[0, i].join('/')) }
    end

    def parse(tag)
      kind, name = tag.delete_prefix('@').split(':', 2)
      [kind, name] unless kind.to_s.empty? || name.to_s.empty?
    end

    def best(candidates, uri, kind, name)
      fseg = uri.delete_prefix('features/').delete_suffix('.feature').split('/')
      hits = candidates.flat_map { |path| spots(path.split('/'), name.split('/')) }.uniq
      near = [fseg, fseg[0...-1]].reject(&:empty?).map { |dir| beside(hits, dir, name) }.find(&:any?)
      pick(near || hits, fseg.uniq, kind)
    end

    def beside(hits, dir, name)
      last = name.split('/').last
      near = hits.select do |fixture, before|
        before.last(dir.size) == dir && fixture.split('/').last.delete_suffix('.md') == last
      end
      exact = near.select { |fixture, _| fixture.split('/').last == last }
      exact.any? ? exact : near
    end

    def pick(hits, fseg, kind)
      scores = hits.to_h { |fixture, before| [fixture, score(before, fseg, kind)] }
      top = scores.values.max
      return unless top.to_i.positive?

      winners = scores.select { |_, points| points == top }.keys
      winners.find { |w| winners.all? { |p| p == w || p.start_with?("#{w}/") } }
    end

    def score(before, fseg, kind)
      fseg.count { |x| before.include?(x) } + (before.include?(kind) ? 1 : 0)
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
