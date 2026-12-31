require 'prism'
require_relative 'scan'
require_relative 'lines'

module SpecsReport
  class Index
    SETUPS = Scan::SETUPS
    TYPES = [
      [/\AKEYWORD_/, 'key'], [/COMMENT|EMBDOC/, 'comment'], [/INTEGER|FLOAT|RATIONAL|IMAGINARY/, 'number'],
      [/REGEXP/, 'regexp'], [/SYMBOL_BEGIN|LABEL/, 'symbol'], [/IVAR|CVAR|GLOBAL|REFERENCE/, 'ivar'],
      [/STRING|HEREDOC|CHARACTER|PERCENT/, 'string'], [/\ACONSTANT\z/, 'const'],
      [/IDENTIFIER|METHOD_NAME|FID/, 'name']
    ].freeze

    def initialize(source)
      @source = source.dup.force_encoding('UTF-8')
      root, tokens = Prism.parse_lex(@source).value
      @scan = Scan.new.run(root)
      @lines = Lines.split(segments(tokens))
    end

    def example(line)
      node = @scan.examples[line]
      return if node.nil? || shared?(line)

      block(node.location.start_line, node.location.end_line).merge('groups' => groups(line))
    end

    private

    def block(from, to)
      { 'line' => from, 'lines' => Lines.dedent(span(from, to)) }
    end

    def groups(line)
      @scan.groups.select { |node| covers?(node, line) }.map { |node| group(node) }
    end

    def group(node)
      first = node.location.start_line
      { 'line' => first, 'lines' => Lines.dedent(span(first, first)), 'setup' => setups(node) }
    end

    def setups(node)
      body = node.block.body
      return [] unless body&.type == :statements_node

      body.body.select { |n| setup?(n) }.map { |n| block(n.location.start_line, n.location.end_line) }
    end

    def setup?(node)
      node.type == :def_node || (node.type == :call_node && SETUPS.include?(node.name.to_s))
    end

    def shared?(line)
      @scan.shared.any? { |node| covers?(node, line) }
    end

    def covers?(node, line)
      line.between?(node.location.start_line, node.location.end_line)
    end

    def span(from, to)
      @lines[(from - 1)..(to - 1)] || []
    end

    def segments(tokens)
      out = []
      cursor = 0
      tokens.map(&:first).sort_by { |t| t.location.start_offset }.each do |token|
        cursor = add(out, token, cursor)
      end
      out << gap(cursor, @source.bytesize) if cursor < @source.bytesize
      out
    end

    def add(out, token, cursor)
      from = token.location.start_offset
      to = token.location.end_offset
      return cursor if to <= from || from < cursor

      out << gap(cursor, from) if from > cursor
      out << [token_kind(token, text(from, to)), text(from, to)]
      to
    end

    def gap(from, to)
      [type_kind('', text(from, to)), text(from, to)]
    end

    def text(from, to)
      @source.byteslice(from, to - from)
    end

    def token_kind(token, text)
      offset = token.location.start_offset
      type = token.type.to_s
      return 'insert' if type.match?(/\AEMB(EXPR|VAR)/)

      @scan.kinds[offset] || literal_kind(type, text, offset) || type_kind(type, text)
    end

    def literal_kind(type, text, offset)
      return if text.match?(/\A\s*\z/)
      return 'title' if string_like?(type) && inside?(@scan.titles, offset)

      literal_at(type, offset)&.[](2)
    end

    def literal_at(type, offset)
      @scan.literals.find { |from, to, _, plain| from <= offset && offset < to && (plain || string_like?(type)) }
    end

    def inside?(ranges, offset)
      ranges.any? { |from, to| from <= offset && offset < to }
    end

    def string_like?(type)
      type.match?(/STRING|HEREDOC|CHARACTER|PERCENT|REGEXP/)
    end

    def type_kind(type, text)
      hit = TYPES.find { |pattern, _| type.match?(pattern) }
      return hit.last if hit

      text.match?(/\A\s*\z/) ? 'space' : 'mark'
    end
  end
end
