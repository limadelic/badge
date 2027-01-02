require 'json'
require 'fileutils'
require 'uri'
require_relative 'fetch'
require_relative 'repo_name'
require_relative 'index_page'
require_relative 'inputs'
require_relative 'lint_page'
require_relative 'logo'
require_relative 'origin'
require_relative 'prefix'
require_relative 'coverage_page/site'
require_relative 'svg'
require_relative 'themed'
require_relative 'tree'

module Make
  class Error < StandardError; end

  OPTIONAL = { 'LABEL_COLOR' => :labelColor, 'LOGO_COLOR' => :logoColor }.freeze
  STATIC = 'https://img.shields.io/static/v1?'.freeze

  module_function

  def run(env, site: "badge-#{env.fetch('LABEL')}/site")
    Inputs.check(env)
    svg = badge_svg(env)
    path = "#{Prefix.compute(env)}#{env.fetch('LABEL')}/"
    dir = File.join(site, path)
    FileUtils.mkdir_p(dir)
    write_badge(dir, env, svg)
    copy(env, dir)
    theme(env, dir)
    check_link(env, dir)
    { 'dir' => dir, 'path' => path, 'link' => href(env, path) }
  end

  def copy(env, dir)
    files(env).each { |file| Tree.copy(file, dir) }
    CoveragePage::Site.drop(dir)
  end

  def theme(env, dir)
    pages = Themed.add(dir, repo(env), Origin.of(env))
    LintPage.add(dir, env.fetch('REPO', '')) if env.fetch('LABEL') == 'lint'
    name = link(env)
    IndexPage.write(dir, name) if env.fetch('LABEL') != 'lint' && pages.include?(File.join(dir, name))
    write_coverage(env, dir)
  end

  def write_coverage(env, dir) = CoveragePage::Site.write(coverage(env), dir, files(env), repo(env), Origin.of(env))

  def coverage(env) = CoveragePage::Site.json_of(plain_files(env))

  def check_link(env, dir)
    name = link(env)
    return if url?(name)
    return if inside?(dir, name) && File.file?(File.join(dir, name))

    raise Error, "LINK must be a file in the label dir: #{name}"
  end

  def inside?(dir, name)
    File.expand_path(name, dir).start_with?("#{File.expand_path(dir)}/")
  end

  def url?(name)
    name.match?(%r{\Ahttps?://})
  end

  def href(env, path)
    name = link(env)
    url?(name) ? name : "#{path}#{name}"
  end

  def endpoint(env)
    json = { schemaVersion: 1, label: env.fetch('LABEL'), message: env.fetch('MESSAGE'), color: env.fetch('COLOR') }
    json.merge!(logo(env))
    OPTIONAL.each do |name, key|
      value = env.fetch(name, '')
      json[key] = value unless value.empty?
    end
    json
  end

  def logo(env)
    given = env.fetch('LOGO', '')
    given.empty? ? Logo.of(env.fetch('LABEL')) : { namedLogo: given }
  end

  def write_badge(dir, env, svg)
    File.write(File.join(dir, 'badge.json'), JSON.generate(endpoint(env)))
    File.write(File.join(dir, 'badge.svg'), svg)
  end

  def badge_svg(env)
    json = endpoint(env)
    res = Fetch.get("#{STATIC}#{URI.encode_www_form(shields_params(json))}")
    raise Error, 'shields.io gave no answer' unless res
    raise Error, "shields.io gave HTTP #{res.code}" unless res.code == '200'

    svg = res.body.to_s
    raise Error, "shields.io svg lacks #{json[:label]} or #{json[:message]}" unless svg_ok?(svg, json)

    svg
  end

  def svg_ok?(svg, json)
    svg.start_with?('<svg') && Svg.aria(svg) == "#{json[:label]}: #{json[:message]}"
  end

  def shields_params(json)
    json.except(:schemaVersion).to_h { |key, value| shields_pair(key, value) }
  end

  def shields_pair(key, value)
    case key
    when :namedLogo then [:logo, value]
    when :logoSvg then [:logo, "data:image/svg+xml;base64,#{[value].pack('m0')}"]
    else [key, value]
    end
  end

  def link(env)
    given = env.fetch('LINK', '')
    return CoveragePage::Site.name(files(env)) if CoveragePage::Site.link?(coverage(env), given)
    return given unless given.empty?

    first = plain_files(env).first
    first ? File.basename(first) : 'badge.json'
  end

  def repo(env)
    RepoName.of(env.fetch('REPO', ''))
  end

  def files(env)
    env.fetch('FILES', '').split
  end

  def plain_files(env)
    files(env).select { |file| File.file?(file) }
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    Make.run(ENV).each { |key, value| puts "#{key}=#{value}" }
  rescue Make::Error, Prefix::Error, Errno::ENOENT => e
    warn "make: #{e.message}"
    exit 1
  end
end
