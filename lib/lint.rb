require_relative 'report'

module Lint
  module_function

  def summary(path)
    summary = Report.dig(Report.read(path), path, 'summary')
    offenses = Report.dig(summary, path, 'offense_count')
    files = Report.dig(summary, path, 'inspected_file_count')
    raise Report::Error, "no files inspected in #{path}" if files.zero?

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
