require_relative 'report'

module Lint
  TOOL = 'rubocop'.freeze

  module_function

  def summary(path)
    summary = Report.dig(Report.read(path, TOOL), path, TOOL, 'summary')
    offenses = Report.dig(summary, path, TOOL, 'offense_count')
    files = Report.dig(summary, path, TOOL, 'inspected_file_count')
    raise Report::Error, "rubocop looked at no files in #{path}. Check the paths rubocop inspects." if files.zero?

    { 'message' => offenses.to_s, 'color' => offenses.zero? ? 'brightgreen' : 'red' }
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    Lint.summary(ARGV.fetch(0)).each { |key, value| puts "#{key}=#{value}" }
  rescue Report::Error => e
    warn "lint: #{e.message}"
    exit 1
  end
end
