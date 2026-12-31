require 'cgi'
require_relative 'badge/icons'
require_relative 'badge/type'

module Badge
  H = 24
  PAD = 8
  ICON = 14
  ICON_Y = 5
  GAP = 6
  WORD_X = PAD + ICON + GAP
  GREEN = %w[brightgreen green success].freeze
  RED = %w[red critical].freeze
  COLORS = (GREEN + RED).freeze
  Layout = Struct.new(:word_x, :word_w, :value_x, :value_w, :total, :y) do
    def word = [word_x, y, word_w]
    def value = [value_x, y, value_w]
  end

  module_function

  def svg(label, message, color, theme)
    raise ArgumentError, "no color #{color}" unless COLORS.include?(color)

    pass = GREEN.include?(color)
    case theme
    when 'matrix' then matrix(label, message, pass)
    when 'classic' then classic(label, message, pass)
    when 'pro' then pro(label, message, pass)
    else raise ArgumentError, "no theme #{theme}"
    end
  end

  def matrix(label, message, pass)
    color = pass ? '#00FF66' : '#FF5C5C'
    g = layout(label, message, 12, 0.7, Type::MONO)
    document(label, message, g.total, Type::MATRIX_CSS, [
      %(<rect width="#{g.total}" height="#{H}" fill="#050805"/>),
      %(<rect x="0.5" y="0.5" width="#{g.total - 1}" height="23" fill="none" stroke="#{color}"/>),
      icon(label, color, '#050805'),
      text('word', label, color, g.word),
      text('value', message, color, g.value)
    ].join("\n"))
  end

  def classic(label, message, pass)
    block = pass ? '#2F6B3C' : '#A8201A'
    g = layout(label, message, 13, 0.69, Type::SERIF)
    total = g.total + PAD
    document(label, message, total, Type::CLASSIC_CSS, [
      *frame(total, g.value_x, block),
      icon(label, Type::INK, '#FFFFFF'),
      text('word', label, Type::INK, g.word),
      text('value', message, '#FFFFFF', [g.value_x + PAD, g.y, g.value_w])
    ].join("\n"))
  end

  def pro(label, message, pass)
    ground = pass ? '#1A7F37' : '#C5221F'
    g = layout(label, message, 12, 0.72, Type::SANS)
    document(label, message, g.total, Type::PRO_CSS, [
      %(<rect width="#{g.total}" height="#{H}" rx="4" fill="#{ground}"/>),
      icon(label, '#FFFFFF', ground),
      text('word', label, '#FFFFFF', g.word),
      text('value', message, '#FFFFFF', g.value)
    ].join("\n"))
  end

  def frame(total, block_x, block)
    clip = %(clip-path="url(#edge)")
    [
      %(<defs><clipPath id="edge"><rect width="#{total}" height="#{H}" rx="2.5"/></clipPath></defs>),
      %(<rect width="#{total}" height="#{H}" fill="#FFFFFF" #{clip}/>),
      %(<rect x="#{block_x}" width="#{(total - block_x).round(2)}" height="#{H}" fill="#{block}" #{clip}/>),
      %(<rect x="0.5" y="0.5" width="#{total - 1}" height="23" rx="2" fill="none" stroke="#{Type::INK}"/>)
    ]
  end

  def layout(label, message, size, cap, table)
    word_x = Icons::BY_LABEL.key?(label) ? WORD_X : PAD
    word_w = measure(label, size, table)
    value_x = (word_x + word_w + GAP).round(2)
    value_w = measure(message, size, table)
    Layout.new(word_x, word_w, value_x, value_w, (value_x + value_w + PAD).round(2), baseline(size, cap))
  end

  def measure(str, size, table)
    (str.each_char.sum { |c| table[c] } * size).round(2)
  end

  def baseline(size, cap)
    ((H / 2.0) + ((cap * size) / 2)).round(2)
  end

  def icon(label, ink, ground)
    return '' unless Icons::BY_LABEL.key?(label)

    view, body = Icons::BY_LABEL[label]
    inner = format(body, ink: ink, ground: ground)
    %(<svg x="#{PAD}" y="#{ICON_Y}" width="#{ICON}" height="#{ICON}" viewBox="#{view}">#{inner}</svg>)
  end

  def text(cls, str, fill, box)
    x, y, len = box
    attrs = %(class="#{cls}" x="#{x}" y="#{y}" textLength="#{len}" lengthAdjust="spacingAndGlyphs")
    %(<text #{attrs} fill="#{fill}">#{CGI.escapeHTML(str)}</text>)
  end

  def document(label, message, total, css, body)
    name = CGI.escapeHTML("#{label}: #{message}")
    head = %(<svg xmlns="http://www.w3.org/2000/svg" width="#{total}" height="#{H}" viewBox="0 0 #{total} #{H}")
    [
      %(#{head} role="img" aria-label="#{name}">),
      %(<title>#{name}</title>),
      %(<style>#{css}</style>),
      body,
      '</svg>'
    ].join("\n")
  end
end
