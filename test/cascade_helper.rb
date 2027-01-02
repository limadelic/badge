require 'json'

module Cascade
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  RULE = /([^{}]+)\{([^{}]*)\}/
  MEDIA = /@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/m
  TOKEN = />|(?:[^\s>(]|\([^)]*\))+/
  SIMPLE = /\A(?:\*|[a-z]+)?(?:\.[\w-]+|\[\w+="[^"]*"\])*\z/

  ROWS = JSON.parse(File.read(File.join(STAGE, 'shared', 'parts.json')))['styles']
  VICE = ROWS.select { |row| [nil, 'cukes'].include?(row['kind']) && row['themes'].include?('vice') }
  SHEETS = VICE.map { |row| File.read(File.join(STAGE, row['file']), encoding: 'UTF-8') }

  ENTRIES = SHEETS.flat_map do |css|
    css.gsub(MEDIA, '').scan(RULE).flat_map do |prelude, body|
      props = body.scan(/([\w-]+)\s*:\s*([^;]+);/).map { |name, value| [name, value.strip] }
      prelude.scan(/(?:[^,(]|\([^)]*\))+/).map(&:strip).reject(&:empty?).map { |sel| [sel, props] }
    end
  end

  module_function

  def node(tag, classes, attrs: {}, parent: nil) = { tag:, classes:, attrs:, parent: }

  def winner(prop, element)
    hits = ENTRIES.each_with_index.filter_map do |(sel, props), order|
      value = declared(prop, props)
      [specificity(sel), order, value] if value && matches?(sel, element)
    end
    hits.max_by { |spec, order, _| [spec, order] }&.last
  end

  def declared(prop, props) = props.reverse.find { |name, _| name == prop }&.last

  def matches?(sel, element)
    tokens = sel.scan(TOKEN)
    return false if tokens.intersect?(%w[+ ~])

    match_at(tokens, element)
  end

  def match_at(tokens, element)
    return false unless element && compound?(tokens.last, element)

    rest = tokens[0...-1]
    return true if rest.empty?
    return match_at(rest[0...-1], element[:parent]) if rest.last == '>'

    up = element[:parent]
    until up.nil?
      return true if match_at(rest, up)

      up = up[:parent]
    end
    false
  end

  def compound?(text, element)
    bare = text.gsub(/:not\([^)]*\)/, '')
    bare.match?(SIMPLE) && named?(bare, element) && !excluded?(text, element)
  end

  def excluded?(text, element)
    names = text.scan(/:not\(([^)]*)\)/).flatten.join(',').scan(/[\w-]+/)
    names.any? { |name| element[:classes].include?(name) }
  end

  def named?(bare, element)
    tag = bare[/\A[a-z]+/]
    bare.scan(/\.([\w-]+)/).flatten.all? { |name| element[:classes].include?(name) } &&
      (tag.nil? || tag == element[:tag]) &&
      bare.scan(/\[(\w+)="([^"]*)"\]/).all? { |key, value| element[:attrs][key] == value }
  end

  def specificity(sel)
    bare = sel.gsub(/:not\([^)]*\)/, ':not')
    [sel.scan(/#[\w-]+/).size, bare.scan(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/).size, bare.scan(/(?:\A|[\s>])[a-z]+/).size]
  end
end
