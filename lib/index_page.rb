require 'erb'
require 'json'

module IndexPage
  module_function

  def write(dir, name)
    path = File.join(dir, 'index.html')
    File.write(path, build(name)) unless File.exist?(path)
  end

  def build(name)
    href = ERB::Util.html_escape(name)
    target = JSON.generate(name).gsub('<') { '\u003c' }
    <<~HTML
      <!doctype html>
      <meta charset="utf-8">
      <script>location.replace(#{target} + location.search);</script>
      <a href="#{href}">#{href}</a>
    HTML
  end
end
