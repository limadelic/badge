module CukesReport
  module Feature
    module_function

    def head(feature, uri)
      Scenario.present(
        'description' => description(feature),
        'keyword' => feature['keyword'],
        'tags' => Scenario.tag_names(feature),
        'uri' => uri,
        'background' => background(feature),
        'rules' => rules(feature)
      )
    end

    def rules(feature)
      feature['children'].to_a.filter_map { |c| c['rule'] }.map { |r| rule(r) }
    end

    def rule(node)
      Scenario.present(
        'keyword' => node['keyword'],
        'name' => node['name'],
        'line' => node.dig('location', 'line'),
        'description' => description(node),
        'tags' => Scenario.tag_names(node),
        'background' => background(node)
      )
    end

    def background(node)
      found = node['children'].to_a.filter_map { |c| c['background'] }.first
      found && Scenario.present(found.slice('keyword', 'name'))
    end

    def description(feature)
      text = feature['description'].to_s.strip
      text unless text.empty?
    end
  end
end
