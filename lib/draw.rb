require_relative 'themes/badge'

module Draw
  class Error < StandardError; end

  THEMES = %w[matrix classic pro].freeze
  FILE_NAMES = %w[badge.svg matrix.svg classic.svg pro.svg].freeze
  LOGOS = { 'cukes' => { namedLogo: 'cucumber' }, 'specs' => { namedLogo: 'ruby' } }.freeze

  module_function

  def theme(env)
    given = env.fetch('THEME', '')
    given.empty? ? 'matrix' : given
  end

  def check(env)
    raise Error, "THEME must be matrix, classic or pro, not #{theme(env)}" unless THEMES.include?(theme(env))

    named = env.fetch('FILES', '').split.map { |file| File.basename(file) } & FILE_NAMES
    raise Error, "FILES has #{named.join(', ')}, a name make writes" if named.any?
  end

  def svgs(env, logo)
    return unless drawn?(env, logo)

    svgs = THEMES.to_h { |name| ["#{name}.svg", draw(env, name)] }
    svgs.merge('badge.svg' => svgs.fetch("#{theme(env)}.svg"))
  end

  def draw(env, name)
    Badge.svg(env.fetch('LABEL'), env.fetch('MESSAGE'), env.fetch('COLOR'), name)
  end

  def drawn?(env, logo)
    Badge::COLORS.include?(env.fetch('COLOR')) && env.fetch('LABEL_COLOR', '').empty? &&
      logo.slice(:namedLogo, :logoSvg) == LOGOS.fetch(env.fetch('LABEL'), {})
  end
end
