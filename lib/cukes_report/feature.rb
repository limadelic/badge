require_relative 'fixtures'

module CukesReport
  module Feature
    module_function

    def head(feature, uri, origin = nil, attached = {})
      Scenario.present(
        'description' => Scenario.description(feature),
        'keyword' => feature['keyword'],
        'tags' => Scenario.tag_names(feature),
        'uri' => uri,
        'background' => background(feature),
        'rules' => rules(feature)
      ).merge(links(feature, uri, origin, attached))
    end

    def links(feature, uri, origin, attached)
      return {} unless origin

      path = origin.place(uri)
      fixtures = Fixtures.of(origin, uri, tags(feature), attached)
      Scenario.present(
        'path' => path,
        'line' => feature.dig('location', 'line'),
        'fixtures' => (fixtures unless fixtures.empty?)
      )
    end

    def tags(feature)
      nodes(feature).flat_map do |n|
        Scenario.tag_names(n) + n.fetch('examples', []).flat_map { |e| Scenario.tag_names(e) }
      end
    end

    def nodes(feature)
      [feature, *feature.fetch('children', []).flat_map { |child| block_nodes(child) }]
    end

    def block_nodes(child)
      rule = child['rule']
      return [child['scenario']].compact unless rule

      [rule, *rule.fetch('children', []).filter_map { |c| c['scenario'] }]
    end

    def rules(feature)
      feature['children'].to_a.filter_map { |c| c['rule'] }.map { |r| rule(r) }
    end

    def rule(node)
      Scenario.present(
        'keyword' => node['keyword'],
        'name' => node['name'],
        'line' => node.dig('location', 'line'),
        'description' => Scenario.description(node),
        'tags' => Scenario.tag_names(node),
        'background' => background(node)
      )
    end

    def background(node)
      found = node['children'].to_a.filter_map { |c| c['background'] }.first
      found && Scenario.present(found.slice('keyword', 'name'))
    end
  end
end
