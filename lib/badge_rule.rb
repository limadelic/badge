module BadgeRule
  HEIGHT = /<svg [^>]*height="(\d+)"/
  LABEL = /<rect (?:x="\d+" )?width="\d+" height="\d+" fill="(#[0-9a-fA-F]+)"/
  HEX = /\A#?(\h{3}|\h{6})\z/

  module_function

  def fault(svg, label_colour = nil)
    height = svg[HEIGHT, 1]
    return "height #{height}, not 20" unless height == '20'

    want = wanted(label_colour)
    return if want.nil?

    colour = svg[LABEL, 1]
    "label side #{colour || 'missing'}, not #{want}" unless colour && same?(colour, want)
  end

  def wanted(label_colour)
    return '#555' if label_colour.to_s.empty?

    label_colour.to_s if HEX.match?(label_colour.to_s)
  end

  def same?(colour, want) = long(colour) == long(want)

  def long(colour)
    hex = colour.delete('#').downcase
    hex = hex.chars.map { |c| c * 2 }.join if hex.length == 3
    "##{hex}"
  end
end
