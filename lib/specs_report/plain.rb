require_relative 'scan'
require_relative 'lines'

module SpecsReport
  class Plain
    EXAMPLE = /\A\s*(?:#{Scan::EXAMPLES.join('|')}|it_\w+)(?:\s|\(|\{|\z)/

    def initialize(source)
      @lines = source.lines.map { |text| [['plain', text.chomp]] }
    end

    def example(line)
      return unless raw(line).match?(EXAMPLE)

      last = finish(line)
      { 'line' => line, 'lines' => Lines.dedent(@lines[(line - 1)..(last - 1)]), 'groups' => [] }
    end

    private

    def raw(line)
      @lines[line - 1]&.map(&:last).to_a.join.to_s
    end

    def finish(line)
      text = raw(line)
      return line unless text.match?(/\bdo(?:\s*\|[^|]*\|)?\s*\z/)

      close = /\A#{Regexp.escape(text[/\A */])}end\b/
      ((line + 1)..@lines.size).find { |n| raw(n).match?(close) } || line
    end
  end
end
