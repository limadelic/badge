require 'cgi'

module Svg
  ARIA = /aria-label="([^"]*)"/

  module_function

  def aria(svg)
    CGI.unescapeHTML(svg[ARIA, 1].to_s)
  end
end
