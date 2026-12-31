module SpecsReport
  module Dedent
    module_function

    def call(lines)
      cut = lines.map { |line| indent(line) }.compact.min || 0
      lines.map { |line| drop(line, cut) }
    end

    def indent(line)
      text = line.map(&:last).join
      text[/\A[ \t]*/].bytesize unless text.match?(/\A\s*\z/)
    end

    def drop(line, count)
      line.each_with_object([]) do |(kind, text), out|
        cut = [count, text.bytesize].min
        count -= cut
        out << [kind, text.byteslice(cut, text.bytesize)] if cut < text.bytesize
      end
    end
  end
end
