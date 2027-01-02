module CukesReport
  module FixtureChoice
    module_function

    def best(candidates, uri, kind, name)
      fseg = uri.delete_prefix('features/').delete_suffix('.feature').split('/')
      all = eligible(candidates, kind, fseg, name)
      result(ties(pool(all, fseg, kind, name), fseg, kind), candidates, kind, all)
    end

    def eligible(candidates, kind, fseg, name)
      all = named(candidates, name)
      kind_dir?(candidates, kind) ? all : proof(all, kind, fseg)
    end

    def pool(all, fseg, kind, name)
      near = [fseg, fseg[0...-1]].reject(&:empty?).map { |dir| beside(all, dir, name) }.find(&:any?)
      near || kin_or_all(all, kind)
    end

    def kin_or_all(all, kind)
      kin = all.select { |fixture, _| kind_folder?(fixture, kind) && rel(fixture, kind).any? }
      kin.any? ? kin : all
    end

    def result(chosen, candidates, kind, all)
      shared = tail(chosen, candidates, kind)
      return single(chosen) if shared.size < 2

      group(all, shared)
    end

    def tail(chosen, candidates, kind)
      stems = chosen.map { |w| stem(w) }
      return [] if stems.empty?

      shares(stems, kind_rels(candidates, kind)).max_by(&:size).to_a
    end

    def kind_rels(candidates, kind)
      candidates.select { |p| kind_folder?(p, kind) }.map { |p| rel(p, kind) }
    end

    def shares(stems, rels)
      rels.map { |r| stems.reduce(r) { |acc, s| shared_tail(acc, s) } }
    end

    def rel(path, kind)
      segs = stem(path)
      segs.drop(segs.index(kind) + 2)
    end

    def group(all, shared)
      paths = all.map(&:first).select { |f| stem(f).last(shared.size) == shared }.sort
      paths.one? ? paths.first : paths
    end

    def ties(hits, fseg, kind)
      top = hits.map { |_, before| score(before, fseg, kind) }.max.to_i
      return [] unless top.positive?

      hits.select { |_, before| score(before, fseg, kind) == top }.map(&:first)
    end

    def named(candidates, name)
      candidates.flat_map { |path| spots(path.split('/'), name.split('/')) }.uniq
    end

    def proof(all, kind, fseg)
      return all unless all.map { |path, _| top(path) }.uniq.size > 1

      all.select { |path, _| path.split('/').include?(kind) || top(path) == fseg.first }
    end

    def top(path)
      path.split('/').drop_while { |seg| seg != 'fixtures' }[1]
    end

    def kind_dir?(candidates, kind)
      candidates.any? { |path| kind_folder?(path, kind) }
    end

    def kind_folder?(fixture, kind)
      fixture.match?(%r{(\A|/)fixtures/#{Regexp.escape(kind)}/})
    end

    def single(winners)
      winners.find { |w| winners.all? { |p| p == w || p.start_with?("#{w}/") } }
    end

    def beside(hits, dir, name)
      last = name.split('/').last
      near = hits.select do |fixture, before|
        before.last(dir.size) == dir && base(fixture).delete_suffix('.md') == last
      end
      exact = near.select { |fixture, _| base(fixture) == last }
      exact.any? ? exact : near
    end

    def base(fixture)
      fixture.split('/').last
    end

    def stem(path)
      path.sub(%r{\.[^./]*\z}, '').split('/')
    end

    def shared_tail(left, right)
      left.reverse.zip(right.reverse).take_while { |x, y| x == y }.map(&:first).reverse
    end

    def score(before, fseg, kind)
      fseg.uniq.count { |x| before.include?(x) } + (before.include?(kind) ? 1 : 0)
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
