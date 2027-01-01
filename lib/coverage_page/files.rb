require_relative '../coverage_report'
require_relative 'misses'

module CoveragePage
  module Files
    module_function

    def of(json, path)
      root = json.dig('meta', 'root')
      Report.dig(json, path, CoverageReport::TOOL, 'coverage').map { |file, body| entry(file, body, root) }
    end

    def entry(path, file, root)
      lines = CoverageReport.file_lines(file, path)
      name = shown(path, root)
      { 'parts' => name.split('/'), 'path' => name, 'lines' => pair(lines),
        'branches' => branch_pair(file), 'missed' => Misses.ranges(lines) }
    end

    def shown(path, root)
      return path unless path.start_with?('/')
      return path.delete_prefix("#{root}/") if root && path.start_with?("#{root}/")

      File.basename(path)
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
