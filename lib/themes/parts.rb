require 'json'

module Parts
  module_function

  def cuke(list, themes, read, kind)
    JSON.parse(read.call('stage/shared/parts.json'))[list].filter_map do |part|
      next unless part['themes'].intersect?(themes) && [nil, 'cukes', kind].include?(part['kind'])

      part.merge('themes' => part['themes'] & themes)
    end
  end
end
