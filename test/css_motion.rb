require_relative 'css_flashes'

class CssMotion
  KEYFRAMES = /@(?:-\w+-)?keyframes\s+([\w-]+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/
  WORDS = %w[
    infinite alternate alternate-reverse normal reverse none linear ease ease-in ease-out ease-in-out
    step-start step-end forwards backwards both running paused
  ].freeze
  HOLD = ['step-end', 'steps(1)', 'steps(1,end)'].freeze
  CANNOT = 'cannot judge'.freeze
  Row = Struct.new(:selector, :name, :duration, :repeats, :error, :flashes, keyword_init: true)
  Unjudged = Struct.new(:name)

  def initialize(css)
    sheet = css.gsub(%r{/\*.*?\*/}m, '')
    @keyframes = sheet.scan(KEYFRAMES).to_h { |name, body| [name, stops(body)] }
    @rules_text = sheet.gsub(KEYFRAMES, '')
  end

  def rows
    rules.flat_map do |selector, body|
      declarations(body).flat_map { |property, value| rows_for(selector, property, value) }
    end
  end

  private

  def rules
    @rules_text.scan(/([^{}]+)\{([^{}]*)\}/)
               .map { |selector, body| [selector.split(';').last.to_s.strip, body] }
               .reject { |selector, _| selector.empty? || selector.start_with?('@') }
  end

  def declarations(body)
    body.split(';').filter_map do |declaration|
      property, value = declaration.split(':', 2)
      [property.strip.downcase, value.strip.sub(/\s*!important\z/i, '')] if value
    end
  end

  def stops(text)
    text.scan(/([^{}]+)\{([^{}]*)\}/).flat_map do |selectors, body|
      selectors.split(',').map { |percent| [percent_of(percent.strip), declarations(body).to_h] }
    end
  end

  def percent_of(text)
    { 'from' => 0, 'to' => 100 }.fetch(text) { text.to_f }
  end

  def rows_for(selector, property, value)
    base = property.sub(/\A-\w+-/, '')
    if base.match?(/\Atransition(-|\z)/)
      transition_rows(selector, property, value)
    elsif base == 'animation'
      animation_rows(selector, value)
    elsif base.start_with?('animation-') && base != 'animation-delay'
      [Row.new(selector: selector, name: property, error: CANNOT)]
    else
      []
    end
  end

  def transition_rows(selector, property, value)
    return [] unless value.match?(/var\(|calc\(/)

    [Row.new(selector: selector, name: property, error: CANNOT)]
  end

  def animation_rows(selector, value)
    items = animation_parts(value).map { |part| spec(part) }
    rate = CssFlashes.rate(items.grep(CssFlashes::Animation))
    items.map { |item| spec_row(selector, item, rate) }
  end

  def animation_parts(value)
    value.scan(/(?:[^,(]|\([^)]*\))+/).map(&:strip).reject { |part| part.empty? || part == 'none' }
  end

  def spec(part)
    tokens = part.scan(/\w[\w-]*\([^)]*\)|\S+/)
    name = tokens.find { |token| keyframe_name?(token) }
    duration = tokens.find { |token| token.match?(/\A\d*\.?\d+(s|ms)\z/) }
    return Unjudged.new(name || part) if unjudgeable?(part, duration, name)

    CssFlashes::Animation.new(name, @keyframes[name], timing(tokens, duration))
  end

  def unjudgeable?(part, duration, name)
    part.match?(/var\(|calc\(/) || duration.nil? || @keyframes[name].nil?
  end

  def keyframe_name?(token)
    token !~ /\A[\d.]|[()]/ && !WORDS.include?(token)
  end

  def timing(tokens, duration)
    steps = tokens.find { |token| token.start_with?('steps(') }
    CssFlashes::Timing.new(
      duration: duration.to_f * (duration.end_with?('ms') ? 1 : 1000),
      count: repetitions(tokens),
      alternate: tokens.any? { |token| token.start_with?('alternate') },
      steps: steps ? steps[/\d+/].to_i : 1,
      hold: tokens.any? { |token| HOLD.include?(token.delete(' ')) }
    )
  end

  def repetitions(tokens)
    return Float::INFINITY if tokens.include?('infinite')

    (tokens.find { |token| token.match?(/\A\d+\z/) } || 1).to_i
  end

  def spec_row(selector, item, rate)
    if item.is_a?(Unjudged)
      Row.new(selector: selector, name: item.name, error: CANNOT, flashes: rate)
    else
      Row.new(selector: selector, name: item.name, duration: item.duration, repeats: item.timing.count, flashes: rate)
    end
  end
end
