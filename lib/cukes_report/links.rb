require_relative 'fixtures'

module CukesReport
  module Links
    module_function

    def fields(origin, tree)
      return {} unless origin

      files = Fixtures.files(origin, fixture_paths(tree))
      { 'source' => origin.source, 'sha' => origin.sha }.merge(files.empty? ? {} : { 'files' => files })
    end

    def fixture_paths(nodes)
      nodes.flat_map { |n| [*n.fetch('fixtures', {}).values.flatten, *fixture_paths(n.fetch('children', []))] }
    end

    def failure(results, index)
      text = Scenario.error(results)
      { 'error' => text, 'places' => places(text, index) }.compact
    end

    def places(text, index)
      origin = index[:origin]
      return unless origin && text

      found = text.scan(%r{[\w./-]+:\d+}).filter_map do |place|
        path, _, line = place.rpartition(':')
        file = origin.place(path)
        [place, "#{file}#L#{line}"] if file
      end.to_h
      found unless found.empty?
    end

    def step(gherkin, test, index)
      { 'line' => gherkin.dig('location', 'line'), 'def' => definition(test, index) }.compact
    end

    def definition(test, index)
      ids = test.to_h.fetch('stepDefinitionIds', [])
      origin = index[:origin]
      return unless origin && ids.size == 1

      ref = index[:definitions].dig(ids.first, 'sourceReference').to_h
      path = origin.place(ref['uri'].to_s)
      "#{path}#L#{ref.dig('location', 'line')}" if path
    end
  end
end
