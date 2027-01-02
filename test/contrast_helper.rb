module Contrast
  module_function

  def rgb(hex) = hex.delete('#').scan(/\h\h/).map { |c| c.to_i(16) }

  def linear(channel) = channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055)**2.4

  def luminance(rgb) = rgb.map { |c| linear(c / 255.0) }.zip([0.2126, 0.7152, 0.0722]).sum { |c, w| c * w }

  def ratio(first, second)
    light, dark = [luminance(first), luminance(second)].sort.reverse
    (light + 0.05) / (dark + 0.05)
  end

  def blend(text, alpha, ground) = rgb(text).zip(rgb(ground)).map { |t, g| (alpha * t) + ((1 - alpha) * g) }

  def root(css) = css[/:root \{(.*?)\n\}/m, 1].scan(/^\s*(--[\w-]+): (.+?);$/).to_h

  def vars(*sheets) = sheets.map { |css| root(css) }.reduce({}, :merge)

  def resolve(value, vars) = value.gsub(/var\((--[\w-]+)\)/) { resolve(vars.fetch(Regexp.last_match(1)), vars) }
end
