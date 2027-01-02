require 'json'
require_relative 'ground'
require_relative 'icon'
require_relative 'parts'
require_relative '../repo_name'

module Page
  DIR = __dir__.freeze
  DEFAULT = 'matrix'.freeze
  NAMES = %w[matrix classic].freeze
  SCRIPTS = %w[matrix/rain.js matrix/app.js classic/app.js switch.js].freeze
  CUKE_THEMES = %w[matrix classic vice].freeze
  CUKE_KINDS = %w[cukes coverage].freeze
  MOTION_THEMES = %w[matrix].freeze

  HEAD = <<~JS.freeze
    (() => {
      const names = ['matrix', 'classic'];
      const fromUrl = new URLSearchParams(location.search).get('theme');
      let saved = null;
      try { saved = localStorage.getItem('theme'); } catch {}
      const name = [fromUrl, saved].find((value) => names.includes(value)) || 'matrix';
      document.documentElement.dataset.theme = name;
      for (const style of document.querySelectorAll('style[data-theme]')) {
        style.media = style.dataset.theme === name ? 'all' : 'not all';
      }
    })();
  JS

  module_function

  def build(report, kind)
    CUKE_KINDS.include?(kind) ? cukes(report, kind: kind) : specs(report, kind)
  end

  def specs(report, kind)
    <<~HTML
      <!doctype html>
      <html lang="en">
      <head>
      <meta charset="utf-8">#{Ground::TAG}
      <meta name="viewport" content="width=device-width, initial-scale=1">
      #{Icon::TAG}
      <title>#{RepoName.title(report, kind)}</title>
      #{styles}
      <style>#{asset('switch.css')}</style>
      <script>#{HEAD}</script>
      </head>
      <body>
      <main id="report"></main>
      <script>window.REPORT = #{data(report)};</script>
      #{scripts}
      </body>
      </html>
    HTML
  end

  def cukes(report, themes = CUKE_THEMES, read = method(:asset), kind: 'cukes')
    <<~HTML
      <!doctype html>
      <html lang="en">
      <head>
      <meta charset="utf-8">#{Ground::TAG}
      <meta name="viewport" content="width=device-width, initial-scale=1">
      #{Icon::TAG}
      <title>#{RepoName.title(report, kind)}</title>
      #{cuke_styles(themes, read, kind)}
      </head>
      <body>
      <header class="bar"><div class="lead">#{RepoName.link(report)}<input type="search" aria-label="#{kind == 'coverage' ? 'Search files' : 'Search scenarios'}" placeholder="Search"></div>#{cuke_nav(themes)}</header>
      <main id="report" data-first="#{themes.first}"></main>
      <noscript><p class="result">#{noscript(report, kind)}</p></noscript>
      <script>window.REPORT = #{data(report)};</script>
      #{cuke_scripts(themes, read, kind)}
      <script>#{read.call('stage/shared/cukes_switch.js')}</script>
      </body>
      </html>
    HTML
  end

  def cuke_nav(themes)
    return '' unless themes.size > 1

    buttons = themes.map { |name| %(<button type="button" data-theme="#{name}" aria-pressed="false">#{name}</button>) }
    %(<nav class="switch" aria-label="Theme">#{buttons.join}</nav>)
  end

  def result(report)
    failed, passed = report.values_at('failed', 'passed')
    return "#{passed} passed" unless failed.to_i.positive?

    "#{failed} failed, #{passed} passed"
  end

  def noscript(report, kind)
    return "#{report.dig('lines', 'percent')} of lines covered" if kind == 'coverage'

    result(report)
  end

  def cuke_styles(themes, read, kind)
    Parts.cuke('styles', themes, read, kind).map do |part|
      css = read.call("stage/#{part['file']}")
                .gsub(/url\(([\w.-]+\.webp)\)/) { |m| "url(#{webp(File.join(File.dirname(part['file']), m[4..-2]))})" }
      bar = File.basename(part['file']) == 'bar.css' ? ' data-part="bar"' : ''
      %(<style data-theme="#{part['themes'].join(' ')}" data-kind="cukes" media="not all"#{bar}>#{css}</style>)
    end.join("\n")
  end

  def cuke_scripts(themes, read, kind)
    Parts.cuke('scripts', themes, read, kind).map do |part|
      "<script>#{read.call("stage/#{part['file']}")}</script>"
    end.join("\n")
  end

  def styles
    NAMES.map do |name|
      media = name == DEFAULT ? 'all' : 'not all'
      %(<style data-theme="#{name}" media="#{media}">#{asset("#{name}/style.css")}</style>)
    end.join("\n")
  end

  def scripts
    SCRIPTS.map { |name| "<script>#{asset(name)}</script>" }.join("\n")
  end

  def webp(name) = "data:image/webp;base64,#{[File.binread(File.join(DIR, 'stage', name))].pack('m0')}"

  def asset(name) = File.read(File.join(DIR, name), encoding: 'UTF-8')

  def data(report) = JSON.generate(report).gsub('<') { '\x3C' }
end
