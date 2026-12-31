require_relative 'logo'
require_relative 'themes/badge'

module Draw
  class Error < StandardError; end

  THEMES = %w[matrix classic pro].freeze
  FILE_NAMES = %w[badge.svg matrix.svg classic.svg pro.svg].freeze
  LOGOS = { 'cukes' => 'cucumber', 'specs' => 'ruby', 'lint' => nil }.freeze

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

  def svgs(env)
    return unless drawn?(env)

    svgs = THEMES.to_h { |name| ["#{name}.svg", draw(env, name)] }
    svgs.merge('badge.svg' => svgs.fetch("#{theme(env)}.svg"))
  end

  def draw(env, name)
    Badge.svg(env.fetch('LABEL'), env.fetch('MESSAGE'), env.fetch('COLOR'), name)
  end

  def drawn?(env)
    label = env.fetch('LABEL')
    Badge::COLORS.include?(env.fetch('COLOR')) && LOGOS.key?(label) && env.fetch('LABEL_COLOR', '').empty? &&
      ours?(env.fetch('LOGO', ''), LOGOS[label]) &&
      ours?(env.fetch('LOGO_COLOR', ''), Logo.of(label).fetch(:logoColor, ''))
  end

  def ours?(given, ours)
    given.empty? || given == ours
  end
end
