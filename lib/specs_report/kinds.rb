module SpecsReport
  module Kinds
    TYPES = [
      [/\AKEYWORD_/, 'key'], [/COMMENT|EMBDOC/, 'comment'], [/INTEGER|FLOAT|RATIONAL|IMAGINARY/, 'number'],
      [/REGEXP/, 'regexp'], [/SYMBOL_BEGIN|LABEL/, 'symbol'], [/IVAR|CVAR|GLOBAL|REFERENCE/, 'ivar'],
      [/STRING|HEREDOC|CHARACTER|PERCENT/, 'string'], [/\ACONSTANT\z/, 'const'],
      [/IDENTIFIER|METHOD_NAME|FID/, 'name']
    ].freeze

    module_function

    def type_kind(type, text)
      hit = TYPES.find { |pattern, _| type.match?(pattern) }
      return hit.last if hit

      text.match?(/\A\s*\z/) ? 'space' : 'mark'
    end
  end
end
