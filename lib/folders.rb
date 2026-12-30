require 'json'
require_relative 'folders/cukes'

module Folders
  ASSETS = File.join(__dir__, 'folders').freeze
  MARK = /<script>\s*window\.CUCUMBER_MESSAGES/
  BODY_END = '</body>'.freeze

  module_function

  def add(dir)
    Dir.glob(File.join(dir, '**', '*.html')).each { |page| cukes(page) }
  end

  def cukes(page)
    html = File.read(page, encoding: 'UTF-8')
    return unless html.valid_encoding?

    close = html.rindex(BODY_END)
    return unless html.match?(MARK) && close

    folders = Cukes.folders(html)
    File.write(page, html.insert(close, block(folders))) if folders
  end

  def block(folders)
    "<style>#{File.read(File.join(ASSETS, 'cukes.css'))}</style>\n" \
      "<script>window.FOLDERS = #{data(folders)};</script>\n" \
      "<script>#{File.read(File.join(ASSETS, 'cukes.js'))}</script>\n"
  end

  def data(folders)
    JSON.generate(folders).gsub('<') { '\x3C' }
  end
end
