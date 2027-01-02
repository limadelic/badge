require_relative 'themes_vice_test'
require_relative 'contrast_helper'

module ViceLook
  LOOK = File.read(File.join(ThemesViceTest::STAGE, 'vice', 'look.css'), encoding: 'UTF-8')
  CUKES = File.read(File.join(ThemesViceTest::STAGE, 'matrix', 'cukes.css'), encoding: 'UTF-8')
  VICE = File.read(File.join(ThemesViceTest::STAGE, 'vice', 'vice.css'), encoding: 'UTF-8')
  CALM = File.read(File.join(ThemesViceTest::STAGE, 'shared', 'calm.css'), encoding: 'UTF-8')
  BAR = File.read(File.join(ThemesViceTest::STAGE, 'vice', 'bar.css'), encoding: 'UTF-8')
  SHARED_BAR = File.read(File.join(ThemesViceTest::STAGE, 'shared', 'bar.css'), encoding: 'UTF-8')
  SHEETS = Contrast.vars(VICE, CALM)
  RESOLVED = SHEETS.transform_values { |value| Contrast.resolve(value, SHEETS) }
  LIGHT = '0 0 14px var(--cyan-glow)'.freeze
  FAILED_LIGHT = '0 0 14px var(--fail-glow)'.freeze
  FIXED = /#\h{6}\b|rgba\(\d/
  SOLID = /\A(var\(--[\w-]+\)|#\h{6}|transparent|none)\z/

  def rules(css = LOOK) = css.scan(/([^{}]+)\{([^{}]*)\}/).map { |sel, body| [sel.strip, body] }

  def listed(sel) = sel.split(',').map(&:strip)

  def props(selector)
    rules.select { |sel, _| listed(sel).include?(selector) }
         .flat_map { |_, body| body.scan(/([\w-]+)\s*:\s*([^;]+);/) }
         .to_h { |prop, value| [prop, value.strip] }
  end

  SYNTAX = File.read(File.join(ThemesViceTest::STAGE, 'matrix', 'syntax.css'), encoding: 'UTF-8')

  def vars = RESOLVED

  def chips
    rules(SYNTAX.sub(/:root \{.*?\n\}/m, '')).select { |_, body| body.match?(/background:/) && body.match?(/\scolor:/) }
  end

  def chip_contrast(body, chip)
    ground = Contrast.resolve(body[/background:\s*([^;]+);/, 1].strip, vars)
    text = props(chip)['color'] || body[/\scolor:\s*([^;]+);/, 1].strip
    contrast(Contrast.resolve(text, vars), ground)
  end

  def chip_contrasts
    chips.flat_map { |sel, body| listed(sel).map { |chip| chip_contrast(body, chip) } }
  end

  def contrast(text, ground) = Contrast.ratio(Contrast.rgb(text), Contrast.rgb(ground))

  def veil = vars['--veil']

  def channels(value) = value[/\((.*)\)/, 1].split(',').map(&:to_f)

  def blend(alpha, top, bottom) = (alpha * top) + ((1 - alpha) * bottom)

  def hex_of(rgb) = "##{rgb.map { |c| c.round.to_s(16).rjust(2, '0') }.join.upcase}"

  def over(value, ground)
    red, green, blue, alpha = channels(value)
    base = ground.delete('#').scan(/\h\h/).map { |c| c.to_i(16) }
    hex_of([red, green, blue].zip(base).map { |c, b| blend(alpha, c, b) })
  end
end
