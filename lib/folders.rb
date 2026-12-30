module Folders
  ASSETS = File.join(__dir__, 'folders').freeze
  MARK = /<script>\s*window\.CUCUMBER_MESSAGES/
  BODY_END = '</body>'.freeze

  module_function

  def add(dir)
    Dir.glob(File.join(dir, '**', '*.html')).each { |page| cukes(page) }
  end

  def cukes(page)
    html = File.read(page)
    close = html.rindex(BODY_END)
    return unless html.match?(MARK) && close

    File.write(page, html.insert(close, block))
  end

  def block
    "<style>#{File.read(File.join(ASSETS, 'cukes.css'))}</style>\n" \
      "<script>#{File.read(File.join(ASSETS, 'cukes.js'))}</script>\n"
  end
end
