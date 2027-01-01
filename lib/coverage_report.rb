require_relative 'report'

module CoverageReport
  TOOL = 'simplecov'.freeze

  module_function

  def summary(path)
    json = Report.read(path, TOOL)
    covered, total = counts(json, path)
    check(covered, total, path)
    raise Report::Error, no_files(path) if json['coverage'] == {}
    raise Report::Error, no_lines(path) if total.zero?

    tenths = covered * 1000 / total
    { 'message' => message(covered, total, tenths), 'color' => tenths >= 900 ? 'brightgreen' : 'red' }
  end

  def counts(json, path)
    return totals(json, path) if json['total']

    coverage = Report.dig(json, path, TOOL, 'coverage')
    raise Report::Error, "no coverage object in #{path}. #{Report.give(TOOL)}" unless coverage.is_a?(Hash)

    hits = coverage.values.flat_map { |file| file_lines(file, path) }.grep(Integer)
    [hits.count(&:positive?), hits.size]
  end

  def totals(json, path)
    [Report.dig(json, path, TOOL, 'total', 'lines', 'covered'), Report.dig(json, path, TOOL, 'total', 'lines', 'total')]
  end

  def no_files(path)
    "simplecov looked at no files in #{path}. Check the paths simplecov covers."
  end

  def no_lines(path)
    "no lines of code in #{path}. Check the paths simplecov covers."
  end

  def check(covered, total, path)
    return if [covered, total].all?(Integer) && covered.between?(0, total)

    raise Report::Error, "bad counts in #{path}. #{Report.give(TOOL)}"
  end

  def file_lines(file, path)
    lines = file['lines'] if file.is_a?(Hash)
    raise Report::Error, "missing lines in #{path}. #{Report.give(TOOL)}" unless lines.is_a?(Array)

    lines
  end

  def message(covered, total, tenths)
    return '100%' if covered == total

    format('%<whole>d.%<tenth>d%%', whole: tenths / 10, tenth: tenths % 10)
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    path = ARGV.first || raise(Report::Error, 'no file given')
    CoverageReport.summary(path).each { |key, value| puts "#{key}=#{value}" }
  rescue Report::Error => e
    warn "coverage: #{e.message}"
    exit 1
  end
end
