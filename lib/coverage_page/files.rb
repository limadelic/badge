require_relative '../coverage_report'
require_relative 'misses'

module CoveragePage
  module Files
    module_function

    def of(json, path, origin)
      root = json.dig('meta', 'root')
      Report.dig(json, path, CoverageReport::TOOL, 'coverage').map { |file, body| entry(file, body, root, origin) }
    end

    def entry(path, file, root, origin)
      lines = CoverageReport.file_lines(file, path)
      name = shown(path, root, origin)
      { 'parts' => name.split('/'), 'path' => name, 'lines' => pair(lines),
        'branches' => branch_pair(file), 'missed' => Misses.ranges(lines) }
    end

    def shown(path, root, origin)
      return path unless path.start_with?('/')

      tracked_end(path, origin) || below(path, root) || File.basename(path)
    end

    def below(path, root)
      path.delete_prefix("#{root}/") if root && path.start_with?("#{root}/")
    end

    def tracked_end(path, origin)
      return unless origin

      parts = path.split('/')
      (1...parts.size).lazy.map { |i| parts[i..].join('/') }.find { |rel| origin.tracked?(rel) }
    end

    def pair(lines)
      hits = lines.grep(Integer)
      [hits.count(&:positive?), hits.size]
    end

    def branch_pair(file)
      pair(file.fetch('branches', []).map { |branch| branch['coverage'] })
    end
  end
end
