require_relative 'report'

module Specs
  module_function

  def summary(path)
    summary = Report.dig(Report.read(path), path, 'summary')
    examples = Report.dig(summary, path, 'example_count')
    failures = Report.dig(summary, path, 'failure_count')
    pending = Report.dig(summary, path, 'pending_count')
    errors = Report.dig(summary, path, 'errors_outside_of_examples_count')
    passed = examples - failures - pending
    pass = passed == examples && errors.zero? && examples.positive?
    { 'message' => "#{passed}/#{examples}", 'color' => pass ? 'brightgreen' : 'red' }
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    Specs.summary(ARGV.fetch(0)).each { |key, value| puts "#{key}=#{value}" }
  rescue Report::Error => e
    warn "specs: #{e.message}"
    exit 1
  end
end
