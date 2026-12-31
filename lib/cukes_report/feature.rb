module CukesReport
  module Feature
    module_function

    def head(feature, uri)
      background = feature['children'].to_a.filter_map { |c| c['background'] }.first
      Scenario.present(
        'description' => description(feature),
        'keyword' => feature['keyword'],
        'tags' => Scenario.tag_names(feature),
        'uri' => uri,
        'background' => background && Scenario.present(background.slice('keyword', 'name'))
      )
    end

    def description(feature)
      text = feature['description'].to_s.strip
      text unless text.empty?
    end
  end
end
