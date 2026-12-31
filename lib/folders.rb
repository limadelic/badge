require 'json'
require_relative 'folders/cukes'
require_relative 'folders/specs'

module Folders
  ASSETS = File.join(__dir__, 'folders').freeze
  MARK = /<script>\s*window\.CUCUMBER_MESSAGES/
  SPECS_MARK = /<div id="rspec-header">/
  BODY_END = '</body>'.freeze
  HEAD = /<head\b[^>]*>/
  VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">'.freeze
  VIEWPORT_MARK = /<meta name="viewport"/

  module_function

  def add(dir)
    Dir.glob(File.join(dir, '**', '*.html')).each do |page|
      cukes(page)
      specs(page)
    end
  end

  def cukes(page)
    tree(page, MARK, 'cukes.js') { |html| Cukes.folders(html) }
  end

  def specs(page)
    tree(page, SPECS_MARK, 'specs.js') { |html| spec_folders(html, File.dirname(page)) }
  end

  def spec_folders(html, dir)
    Dir.glob(File.join(dir, '*.json')).filter_map do |json|
      Specs.folders(html, File.read(json, encoding: 'UTF-8'))
    end.first
  end

  def tree(page, mark, part)
    html = File.read(page, encoding: 'UTF-8')
    return unless html.valid_encoding?

    close = html.rindex(BODY_END)
    return unless html.match?(mark) && close

    folders = yield html
    File.write(page, viewport(html.insert(close, block(folders, part)))) if folders
  end

  def viewport(html)
    return html if html.match?(VIEWPORT_MARK)

    html.sub(HEAD) { |head| "#{head}\n#{VIEWPORT}" }
  end

  def block(folders, part)
    "<style>#{asset('tree.css')}</style>\n" \
      "<script>window.FOLDERS = #{data(folders)};</script>\n" \
      "<script>#{asset('tree.js')}#{asset(part)}</script>\n"
  end

  def asset(name)
    File.read(File.join(ASSETS, name))
  end

  def data(folders)
    JSON.generate(folders).gsub('<') { '\x3C' }
  end
end
