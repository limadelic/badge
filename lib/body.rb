require 'erb'
require 'open3'
require 'tempfile'
require 'uri'
require_relative 'prefix'
require_relative 'heading'
require_relative 'spacing'
require_relative 'strip'

module Body
  class Error < StandardError; end

  START = '<!-- badges-start -->'.freeze
  STOP = '<!-- badges-end -->'.freeze
  BLOCK = /#{START}.*?#{STOP}\r?\n?/m
  MARKER = /^(?:#{START}|#{STOP})[ \t]*(?:\n|\z)/

  module_function

  def run(env, api = method(:gh))
    case env.fetch('TARGET')
    when 'pr' then pr(env, api)
    when 'readme' then readme(env)
    when 'strip' then strip_pr(env, api)
    else raise Error, "target must be pr, readme or strip: #{env.fetch('TARGET')}"
    end
  end

  def strip_pr(env, api)
    path = "repos/#{env.fetch('REPO')}/pulls/#{env.fetch('PR_NUMBER')}"
    updated = strip_pr_body(api.call(path, '--jq', '.body // ""').chomp)
    patch(api, path, updated) if updated
  end

  def strip_pr_body(body)
    updated = strip(body)
    updated unless updated == Spacing.join(body)
  end

  def pr(env, api)
    number = Prefix.pr_number(env, api)
    return unless number

    path = "repos/#{env.fetch('REPO')}/pulls/#{number}"
    updated = pr_body(env, number, api.call(path, '--jq', '.body // ""').chomp)
    patch(api, path, updated) if updated
  end

  def pr_body(env, number, body)
    return if env.fetch('ONLY_MISSING') == 'true' && body.match?(BLOCK)

    markup = block(env, "#{number}/")
    updated = place(body, markup) || Spacing.join(markup, strip(body))
    updated unless updated == body
  end

  def readme(env, path = 'README.md')
    return unless env.fetch('BRANCH') == 'main'

    File.write(path, readme_text(File.read(path), env))
  end

  def readme_text(text, env)
    markup = block(env, 'main/')
    place(text, markup) || insert(strip(text), markup)
  end

  def block(env, prefix)
    lines = badges(env).map do |label, link|
      "[![#{label}](#{shield(env, prefix, label)})](#{url(env, prefix, label, link)})"
    end
    "#{START}\n\n#{lines.join("\n")}\n\n#{STOP}\n"
  end

  def shield(env, prefix, label)
    params = { 'url' => url(env, prefix, label, 'badge.json'), 'cacheSeconds' => 60, 'v' => env.fetch('RUN_ID', '') }
    "https://img.shields.io/endpoint?#{URI.encode_www_form(params.reject { |_, value| value.to_s.empty? })}"
  end

  def url(env, prefix, label, file)
    dir = prefix.split('/', -1).map { |part| ERB::Util.url_encode(part) }.join('/')
    "#{pages_root(env)}#{dir}#{ERB::Util.url_encode(label)}/#{ERB::Util.url_encode(file)}"
  end

  def badges(env)
    list = env.fetch('BADGES').lines.map(&:strip).reject(&:empty?).map { |line| badge(line) }
    raise Error, 'badges must not be empty' if list.empty?

    list
  end

  def badge(line)
    label, link = line.split('=', 2)
    pair = [label, link || 'badge.json']
    raise Error, "bad badge: #{line}" if pair.any? { |part| part.empty? || part.include?('/') }

    pair
  end

  def place(text, markup)
    before, found, after = text.partition(BLOCK)
    return if found.empty?

    Spacing.join(strip(before), markup, strip(after))
  end

  def strip(text)
    Strip.call(text, BLOCK, MARKER)
  end

  def insert(text, markup)
    index = Heading.index(text)
    raise Error, 'README.md has no # heading' unless index

    lines = text.lines
    Spacing.join(lines.take(index + 1).join, markup, lines.drop(index + 1).join)
  end

  def patch(api, path, body)
    Tempfile.create('body') do |file|
      file.write(body)
      file.flush
      api.call(path, '-X', 'PATCH', '-F', "body=@#{file.path}")
    end
  end

  def pages_root(env)
    "https://#{env.fetch('REPO').sub('/', '.github.io/')}/"
  end

  def gh(*args)
    out, err, status = Open3.capture3('gh', 'api', *args)
    raise Error, "gh api #{args.first} failed: #{err.strip}" unless status.success?

    out
  rescue Errno::ENOENT
    raise Error, 'gh not found on PATH'
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    Body.run(ENV)
  rescue Body::Error, Prefix::Error, Errno::ENOENT => e
    warn "body: #{e.message}"
    exit 1
  end
end
