require_relative 'report'

module Coverage
  module_function

  def summary(path)
    covered, total = counts(Report.read(path))
    raise Report::Error, "no lines in #{path}" if total.zero?

    tenths = covered * 1000 / total
    { 'message' => message(covered, total, tenths), 'color' => tenths >= 900 ? 'brightgreen' : 'red' }
  end

  def counts(json)
    lines = json.dig('total', 'lines')
    return [lines['covered'], lines['total']] if lines

    hits = json.fetch('coverage', {}).values.flat_map { |file| file.fetch('lines', []) }.grep(Integer)
    [hits.count(&:positive?), hits.size]
  end

  def message(covered, total, tenths)
    return '100%' if covered == total

    format('%<whole>d.%<tenth>d%%', whole: tenths / 10, tenth: tenths % 10)
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    Coverage.summary(ARGV.fetch(0)).each { |key, value| puts "#{key}=#{value}" }
  rescue Report::Error => e
    warn "coverage: #{e.message}"
    exit 1
  end
end
