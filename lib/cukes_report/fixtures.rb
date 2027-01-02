require_relative 'fixture_choice'

module CukesReport
  module Fixtures
    module_function

    def of(origin, uri, tags, attached = {})
      root = root_of(origin, uri)
      candidates = origin.tracked.select { |p| p.start_with?("#{root}features/") && !p.end_with?('.rb', '.feature') }
      tags.filter_map do |tag|
        path = attached.key?(tag) ? shape(attached[tag]) : named(candidates, uri, tag)
        [tag, path] if path
      end.to_h
    end

    def named(candidates, uri, tag)
      kind, name = parse(tag)
      FixtureChoice.best(candidates, uri, kind, name) if kind
    end

    def shape(paths)
      paths.one? ? paths.first : paths
    end

    def tracked(origin, paths)
      paths.uniq.select { |p| origin.tracked.any? { |f| f == p || f.start_with?("#{p}/") } }.sort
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
  end
end
