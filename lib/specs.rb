require_relative 'report'

module Specs
  TOOL = 'rspec'.freeze

  module_function

  def summary(path)
    summary = Report.dig(Report.read(path, TOOL), path, TOOL, 'summary')
    examples = Report.dig(summary, path, TOOL, 'example_count')
    failures = Report.dig(summary, path, TOOL, 'failure_count')
    pending = Report.dig(summary, path, TOOL, 'pending_count')
    errors = Report.dig(summary, path, TOOL, 'errors_outside_of_examples_count')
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
