require 'erb'
require 'json'
require_relative 'themes/icon'

module IndexPage
  module_function

  def write(dir, name)
    path = File.join(dir, 'index.html')
    File.write(path, build(name)) unless File.exist?(path)
  end

  def build(name)
    path = name.split('/', -1).map { |part| ERB::Util.url_encode(part) }.join('/')
    target = JSON.generate(path)
    <<~HTML
      <!doctype html>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      #{Icon::TAG}
      <script>location.replace(#{target} + location.search + location.hash);</script>
      <a href="#{path}">#{ERB::Util.html_escape(name)}</a>
    HTML
  end
end
