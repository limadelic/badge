require 'json'
require_relative '../coverage_page'
require_relative '../themes/page'

module CoveragePage
  module Site
    module_function

    def json_of(files)
      files.find { |file| json?(file) }
    end

    def json?(file)
      File.file?(file) && coverage?(file)
    end

    def coverage?(file)
      json = JSON.parse(File.read(file))
      json.is_a?(Hash) && json['coverage'].is_a?(Hash) && mark?(json['meta'])
    rescue JSON::ParserError
      false
    end

    def mark?(meta)
      meta.is_a?(Hash) && meta.key?('simplecov_version')
    end

    def drop(dir)
      Dir.glob(File.join(dir, '**', '*')).each { |file| File.delete(file) if json?(file) }
    end

    def name(files)
      files.any? { |file| File.basename(file) == 'index.html' } ? 'coverage.html' : 'index.html'
    end

    def link?(json, given)
      json && ['', File.basename(json)].include?(given)
    end

    def write(json, dir, files, repo, origin)
      return unless json

      report = CoveragePage.build(json, repo, origin)
      File.write(File.join(dir, name(files)), Page.build(report, report['kind']))
    end
  end
end
